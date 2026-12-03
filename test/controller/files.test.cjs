/**
 * Copyright (C) 2026  dragorithm <205645484+dragorithm@users.noreply.github.com>
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

const http = require('node:http')
const app = require('../../app.cjs')

/**
 * Perform a GET /api/files request.
 *
 * @returns {Promise<{status: number, headers: object, body: object}>}
 */
function getFiles() {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                { hostname: '127.0.0.1', port, path: '/api/files', method: 'GET' },
                (res) => {
                    res.on('data', (c) => chunks.push(c))
                    res.on('end', () => {
                        server.close()
                        const json = chunks.length
                            ? JSON.parse(Buffer.concat(chunks).toString())
                            : {}
                        resolve({ status: res.statusCode, headers: res.headers, body: json })
                    })
                },
            )
            req.on('error', (err) => {
                server.close()
                reject(err)
            })
            req.end()
        })
    })
}

describe('controller/files', () => {
    describe('GET /api/files', () => {
        it('returns 200 with an empty object when no files are stored', async () => {
            const { status, body } = await getFiles()
            expect(status).toBe(200)
            expect(body).toEqual({})
        })

        it('tags the list with a version that grows after an upload', async () => {
            const postUpload = require('./helpers.cjs')
            const before = await getFiles()
            await postUpload({ file_name: 'version.txt', uploader: 'version-user' }, Buffer.from('v'), 'version.txt')
            const after = await getFiles()

            const beforeVersion = Number(before.headers['x-files-version'])
            const afterVersion = Number(after.headers['x-files-version'])
            expect(Number.isInteger(beforeVersion)).toBe(true)
            expect(afterVersion).toBeGreaterThan(beforeVersion)
        })

        it('returns file summaries grouped by uploader after uploads', async () => {
            const postUpload = require('./helpers.cjs')
            const content = Buffer.from('dummy')
            await postUpload({ file_name: 'a.txt', uploader: 'alice' }, content, 'a.txt')
            await postUpload({ file_name: 'b.txt', uploader: 'alice' }, content, 'b.txt')
            await postUpload({ file_name: 'c.txt', uploader: 'bob' }, content, 'c.txt')

            const { status, body } = await getFiles()
            expect(status).toBe(200)
            expect(body.alice.map((file) => file.name)).toEqual(['a.txt', 'b.txt'])
            expect(body.alice[0].date).toEqual(expect.any(Number))
            expect(body.bob.map((file) => file.name)).toEqual(['c.txt'])
        })

        it('publishes the digest and size once hashing finishes', async () => {
            const postUpload = require('./helpers.cjs')
            const content = Buffer.from('dummy')
            await postUpload({ file_name: 'hashed.txt', uploader: 'carol' }, content, 'hashed.txt')

            let entry
            for (let attempt = 0; attempt < 100; attempt += 1) {
                const { body } = await getFiles()
                entry = (body.carol || []).find((file) => file.name === 'hashed.txt')
                if (entry && entry.hash) {
                    break
                }
                await new Promise((resolve) => setTimeout(resolve, 10))
            }

            expect(entry.hash).toMatch(/^[0-9a-f]{64}$/)
            expect(entry.size).toBe(content.length)
            expect(entry.type).toBe('Text')
        })
    })
})
