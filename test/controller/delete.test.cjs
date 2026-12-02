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
const postUpload = require('./helpers.cjs')

/**
 * Perform a request against a fresh instance of the app.
 *
 * @param {string} method - HTTP method
 * @param {string} path - Request path
 * @returns {Promise<{status: number, body: string}>}
 */
function request(method, path) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                { hostname: '127.0.0.1', port, path, method },
                (res) => {
                    res.on('data', (c) => chunks.push(c))
                    res.on('end', () => {
                        server.close()
                        resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString() })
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

describe('controller/delete', () => {
    describe('DELETE /api/delete/:uploader/:name', () => {
        it('removes the file and returns 204 without a body', async () => {
            await postUpload({ file_name: 'gone.txt', uploader: 'carol' }, Buffer.from('x'), 'gone.txt')

            const deleted = await request('DELETE', '/api/delete/carol/gone.txt')
            expect(deleted.status).toBe(204)
            expect(deleted.body).toBe('')

            const listed = await request('GET', '/api/files')
            expect(JSON.parse(listed.body).carol).toBeUndefined()

            const download = await request('GET', '/api/download/carol/gone.txt')
            expect(download.status).toBe(404)
        })

        it('returns 404 when the file does not exist', async () => {
            const { status, body } = await request('DELETE', '/api/delete/nobody/missing.txt')
            expect(status).toBe(404)
            expect(JSON.parse(body).error).toMatch(/file not found/)
        })

        it('decodes path parameters before deleting', async () => {
            await postUpload({ file_name: 'sp ace.txt', uploader: 'zhang san' }, Buffer.from('x'), 'sp ace.txt')

            const encoded = '/api/delete/' +
                encodeURIComponent('zhang san') + '/' +
                encodeURIComponent('sp ace.txt')
            const deleted = await request('DELETE', encoded)
            expect(deleted.status).toBe(204)
        })
    })
})
