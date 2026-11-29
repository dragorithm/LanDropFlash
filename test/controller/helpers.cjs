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
 * Build a multipart/form-data request body and its boundary.
 *
 * @param {object} fields - Key-value string fields
 * @param {Buffer} [fileContent] - Optional file buffer
 * @param {string} [fileName] - File name when fileContent is provided
 * @returns {{ body: Buffer, contentType: string }}
 */
function buildMultipart(fields, fileContent, fileName) {
    const boundary = '----TestBoundary' + Date.now()
    const parts = []

    for (const [key, value] of Object.entries(fields)) {
        parts.push(Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
        ))
    }

    if (fileContent) {
        parts.push(Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName || 'file'}"\r\nContent-Type: application/octet-stream\r\n\r\n`
        ))
        parts.push(fileContent)
        parts.push(Buffer.from('\r\n'))
    }

    parts.push(Buffer.from(`--${boundary}--\r\n`))
    return {
        body: Buffer.concat(parts),
        contentType: `multipart/form-data; boundary=${boundary}`,
    }
}

/**
 * Perform a POST /api/upload request using multipart/form-data.
 *
 * @param {object} fields - e.g. { file_name: 'x.txt', uploader: 'alice' }
 * @param {Buffer} [fileContent] - Optional file buffer
 * @param {string} [fileName] - File name for the file part
 * @returns {Promise<{status: number, body: object}>}
 */
function postUpload(fields, fileContent, fileName) {
    return new Promise((resolve, reject) => {
        const { body, contentType } = buildMultipart(fields, fileContent, fileName)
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
                        'Content-Type': contentType,
                        'Content-Length': body.length,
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