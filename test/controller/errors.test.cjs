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

/*
 * The limit is read while app.cjs loads, so set it before the require below.
 * The original value is restored after this suite.
 */
const originalMaxUploadMiB = process.env.MAX_UPLOAD_MIB
process.env.MAX_UPLOAD_MIB = '1'

const app = require('../../app.cjs')
const postUpload = require('./helpers.cjs')

afterAll(() => {
    if (originalMaxUploadMiB === undefined) {
        delete process.env.MAX_UPLOAD_MIB
    } else {
        process.env.MAX_UPLOAD_MIB = originalMaxUploadMiB
    }
})

/**
 * Send a raw request body to `POST /api/upload`.
 *
 * @param {string} body - Raw request body
 * @param {string} contentType - Content-Type header
 * @returns {Promise<{status: number, json: object|null}>} Status and parsed JSON, if any
 */
const postRaw = (body, contentType) => {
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
                        'Content-Type': contentType,
                        'Content-Length': Buffer.byteLength(body),
                    },
                },
                (res) => {
                    res.on('data', (chunk) => chunks.push(chunk))
                    res.on('end', () => {
                        server.close()
                        const text = Buffer.concat(chunks).toString()
                        let json = null
                        try {
                            json = JSON.parse(text)
                        } catch {
                            // Response was not JSON; leave json as null.
                        }
                        resolve({ status: res.statusCode, json })
                    })
                },
            )
            req.on('error', (error) => {
                server.close()
                reject(error)
            })
            req.end(body)
        })
    })
}

describe('controller/error', () => {
    it('answers an oversized upload with a JSON 413', async () => {
        const content = Buffer.alloc(2 * 1024 * 1024, 0x61)

        const { status, body } = await postUpload(
            { file_name: 'big.bin', uploader: 'error-eve' },
            content,
            'big.bin',
        )

        expect(status).toBe(413)
        expect(body).toEqual({ error: 'File exceeds the maximum allowed size' })
    })

    it('answers a malformed multipart body with a JSON 400', async () => {
        const response = await postRaw('not multipart', 'multipart/form-data; boundary=nope')

        expect(response.status).toBe(400)
        expect(response.json).toEqual({ error: 'Malformed multipart body' })
    })

    it('answers a multipart body without a boundary with a JSON 400', async () => {
        const response = await postRaw('', 'multipart/form-data')

        expect(response.status).toBe(400)
        expect(response.json).toEqual({ error: 'Malformed multipart body' })
    })

    it('answers malformed JSON with a JSON 400', async () => {
        const response = await postRaw('{', 'application/json')

        expect(response.status).toBe(400)
        expect(response.json).toEqual({ error: 'Malformed JSON body' })
    })

    it('loads the app when MAX_UPLOAD_MIB is negative', () => {
        const saved = process.env.MAX_UPLOAD_MIB
        process.env.MAX_UPLOAD_MIB = '-1'
        try {
            jest.isolateModules(() => {
                expect(() => require('../../app.cjs')).not.toThrow()
            })
        } finally {
            process.env.MAX_UPLOAD_MIB = saved
        }
    })
})
