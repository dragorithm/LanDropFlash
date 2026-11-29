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
 * Perform a GET /api/download/:uploader/:name request.
 *
 * @param {string} uploader
 * @param {string} name
 * @returns {Promise<{status: number, body: Buffer, type: string, disposition: string}>}
 */
function getDownload(uploader, name) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                { hostname: '127.0.0.1', port, path: `/api/download/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`, method: 'GET' },
                (res) => {
                    res.on('data', (c) => chunks.push(c))
                    res.on('end', () => {
                        server.close()
                        resolve({
                            status: res.statusCode,
                            body: Buffer.concat(chunks),
                            type: res.headers['content-type'] || '',
                            disposition: res.headers['content-disposition'] || '',
                        })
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

describe('controller/download', () => {
    describe('GET /api/download/:uploader/:name', () => {
        it('returns 404 when the file does not exist', async () => {
            const { status } = await getDownload('alice', 'nonexistent.txt')
            expect(status).toBe(404)
        })

        it('returns 404 when the uploader does not exist', async () => {
            const { status } = await getDownload('ghost', 'any.txt')
            expect(status).toBe(404)
        })

        it('downloads a stored file with correct content type and disposition', async () => {
            // Upload a file with content first
            const { postUpload } = require('./helpers.cjs')
            // We need multer to set req.file, so use a direct store add for this test
            const store = require('../../dao/memory-store.cjs')
            const content = Buffer.from('hello world')
            store.add('hello.txt', 'alice', [], content)

            const { status, body, type, disposition } = await getDownload('alice', 'hello.txt')
            expect(status).toBe(200)
            expect(body.toString()).toBe('hello world')
            expect(type).toMatch(/text\/plain/)
            expect(disposition).toMatch(/attachment/)
            expect(disposition).toMatch(/hello\.txt/)
        })

        it('downloads a PNG file with correct image/png content type', async () => {
            const store = require('../../dao/memory-store.cjs')
            const content = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
            store.add('image.png', 'bob', [], content)

            const { status, type } = await getDownload('bob', 'image.png')
            expect(status).toBe(200)
            expect(type).toMatch(/image\/png/)
        })

        it('returns application/octet-stream for unknown extensions', async () => {
            const store = require('../../dao/memory-store.cjs')
            store.add('data.bin', 'bob', [], Buffer.from([0, 1, 2]))

            const { status, type } = await getDownload('bob', 'data.bin')
            expect(status).toBe(200)
            expect(type).toMatch(/application\/octet-stream/)
        })
    })
})