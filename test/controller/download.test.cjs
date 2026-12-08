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
 * @param {object} [headers] - Extra request headers
 * @returns {Promise<{status: number, body: Buffer, headers: object, type: string, disposition: string}>}
 */
function getDownload(uploader, name, headers = {}) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                {
                    hostname: '127.0.0.1',
                    port,
                    path: `/api/download/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`,
                    method: 'GET',
                    headers,
                },
                (res) => {
                    res.on('data', (c) => chunks.push(c))
                    res.on('end', () => {
                        server.close()
                        resolve({
                            status: res.statusCode,
                            body: Buffer.concat(chunks),
                            headers: res.headers,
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
            const postUpload = require('./helpers.cjs')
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

        it('serves a single byte range with 206 and Content-Range', async () => {
            const store = require('../../dao/memory-store.cjs')
            store.add('range.txt', 'alice', [], Buffer.from('0123456789'))

            const response = await getDownload('alice', 'range.txt', { Range: 'bytes=2-5' })
            expect(response.status).toBe(206)
            expect(response.body.toString()).toBe('2345')
            expect(response.headers['content-range']).toBe('bytes 2-5/10')
            expect(response.headers['accept-ranges']).toBe('bytes')
        })

        it('serves a suffix range', async () => {
            const store = require('../../dao/memory-store.cjs')
            store.add('suffix.txt', 'alice', [], Buffer.from('0123456789'))

            const response = await getDownload('alice', 'suffix.txt', { Range: 'bytes=-3' })
            expect(response.status).toBe(206)
            expect(response.body.toString()).toBe('789')
            expect(response.headers['content-range']).toBe('bytes 7-9/10')
        })

        it('rejects an unsatisfiable range with 416', async () => {
            const store = require('../../dao/memory-store.cjs')
            store.add('short.txt', 'alice', [], Buffer.from('0123456789'))

            const response = await getDownload('alice', 'short.txt', { Range: 'bytes=20-30' })
            expect(response.status).toBe(416)
            expect(response.body).toHaveLength(0)
            expect(response.headers['content-range']).toBe('bytes */10')
        })

        it('advertises range support on a full response', async () => {
            const store = require('../../dao/memory-store.cjs')
            store.add('full.txt', 'alice', [], Buffer.from('0123456789'))

            const response = await getDownload('alice', 'full.txt')
            expect(response.status).toBe(200)
            expect(response.headers['accept-ranges']).toBe('bytes')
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
