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
 * Perform a POST /api/upload request.
 *
 * @param {string} body - URL-encoded body string or empty for none
 * @param {object} [opts] - Additional options
 * @param {string} [opts.contentType] - Override Content-Type
 * @returns {Promise<{status: number, body: object}>}
 */
function postUpload(body, opts = {}) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                {
                    hostname: '127.0.0.1',
                    port,
                    path: '/api/upload',
                    method: 'POST',
                    headers: {
                        'Content-Type': opts.contentType || 'application/x-www-form-urlencoded',
                        'Content-Length': Buffer.byteLength(body),
                    },
                },
                (res) => {
                    res.on('data', (c) => chunks.push(c))
                    res.on('end', () => {
                        server.close()
                        const json = chunks.length
                            ? JSON.parse(Buffer.concat(chunks).toString())
                            : null
                        resolve({ status: res.statusCode, body: json })
                    })
                },
            )
            req.on('error', (err) => {
                server.close()
                reject(err)
            })
            req.write(body)
            req.end()
        })
    })
}

module.exports = { postUpload }