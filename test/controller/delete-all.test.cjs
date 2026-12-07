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
 * Perform a request against the given port.
 *
 * @param {number} port - Port the app is listening on
 * @param {string} method - HTTP method
 * @param {string} path - Request path
 * @returns {Promise<{status: number, body: string}>}
 */
function request(port, method, path) {
    return new Promise((resolve, reject) => {
        const chunks = []
        const req = http.request(
            { hostname: '127.0.0.1', port, path, method },
            (res) => {
                res.on('data', (c) => chunks.push(c))
                res.on('end', () => {
                    resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString() })
                })
            },
        )
        req.on('error', reject)
        req.end()
    })
}

describe('controller/delete-all', () => {
    describe('DELETE /api/delete/all', () => {
        it('removes every file and returns 204 without a body', async () => {
            await postUpload(
                { file_name: 'bulk-one.txt', uploader: 'bulk-carol' },
                Buffer.from('one'),
                'bulk-one.txt'
            )
            await postUpload(
                { file_name: 'bulk-two.txt', uploader: 'bulk-dave' },
                Buffer.from('two'),
                'bulk-two.txt'
            )

            const server = app.listen(0)
            const { port } = server.address()
            const deleted = await request(port, 'DELETE', '/api/delete/all')

            expect(deleted.status).toBe(204)
            expect(deleted.body).toBe('')

            const listed = await request(port, 'GET', '/api/files')
            expect(JSON.parse(listed.body)).toEqual({})
            server.close()
        })

        it('returns 204 when the store is already empty', async () => {
            const server = app.listen(0)
            const { port } = server.address()
            const deleted = await request(port, 'DELETE', '/api/delete/all')

            expect(deleted.status).toBe(204)
            expect(deleted.body).toBe('')
            server.close()
        })
    })
})
