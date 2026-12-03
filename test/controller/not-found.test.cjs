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
 * Perform a GET request against a fresh instance of the app.
 *
 * @param {string} path - Request path
 * @returns {Promise<{status: number, headers: object, body: string}>}
 */
function get(path) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                { hostname: '127.0.0.1', port, path, method: 'GET' },
                (res) => {
                    res.on('data', (chunk) => chunks.push(chunk))
                    res.on('end', () => {
                        server.close()
                        resolve({
                            status: res.statusCode,
                            headers: res.headers,
                            body: Buffer.concat(chunks).toString(),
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

describe('controller/not-found', () => {
    it('returns the styled page for an unknown page path', async () => {
        const response = await get('/nope')

        expect(response.status).toBe(404)
        expect(response.headers['content-type']).toMatch(/text\/html/)
        expect(response.body).toContain('Page not found')
    })

    it('returns JSON for an unknown API path', async () => {
        const response = await get('/api/nope')

        expect(response.status).toBe(404)
        expect(response.headers['content-type']).toMatch(/application\/json/)
        expect(JSON.parse(response.body)).toEqual({ error: 'Not found' })
    })

    it('returns JSON for the bare API root', async () => {
        const response = await get('/api')

        expect(response.status).toBe(404)
        expect(JSON.parse(response.body)).toEqual({ error: 'Not found' })
    })
})
