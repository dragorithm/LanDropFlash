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

/**
 * Open an event stream and collect whatever the server writes to it.
 *
 * @param {number} port - Port the app is listening on
 * @returns {Promise<{messages: string[], close: () => void}>}
 */
function openStream(port) {
    return new Promise((resolve, reject) => {
        const messages = []
        const req = http.request(
            { hostname: '127.0.0.1', port, path: '/api/events', method: 'GET' },
            (res) => {
                res.setEncoding('utf8')
                res.on('data', (chunk) => messages.push(chunk))
                resolve({
                    messages,
                    close: () => {
                        req.destroy()
                        res.destroy()
                    },
                })
            },
        )
        req.on('error', reject)
        req.end()
    })
}

/**
 * Wait until the collected messages contain `needle`.
 *
 * @param {string[]} messages - Chunks received so far
 * @param {string} needle - Substring to wait for
 * @param {number} [timeoutMs] - How long to wait before failing
 * @returns {Promise<string>} Everything received so far
 */
function waitFor(messages, needle, timeoutMs = 2000) {
    return new Promise((resolve, reject) => {
        const deadline = Date.now() + timeoutMs
        const poll = () => {
            const text = messages.join('')
            if (text.includes(needle)) {
                resolve(text)
                return
            }
            if (Date.now() > deadline) {
                reject(new Error(`timed out waiting for ${JSON.stringify(needle)}; got ${JSON.stringify(text)}`))
                return
            }
            setTimeout(poll, 20)
        }
        poll()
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

        it('announces the change on the event stream', async () => {
            await postUpload(
                { file_name: 'bulk-live.txt', uploader: 'bulk-erin' },
                Buffer.from('x'),
                'bulk-live.txt'
            )

            const server = app.listen(0)
            const { port } = server.address()
            const stream = await openStream(port)
            await waitFor(stream.messages, 'retry:')

            const deleted = await request(port, 'DELETE', '/api/delete/all')
            expect(deleted.status).toBe(204)

            const text = await waitFor(stream.messages, 'event: files')
            expect(text).toContain('event: files')

            stream.close()
            server.close()
        })
    })
})
