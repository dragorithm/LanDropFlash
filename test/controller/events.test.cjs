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
 * Open an event stream and collect whatever the server writes to it.
 *
 * @param {number} port - Port the app is listening on
 * @returns {Promise<{status: number, headers: object, messages: string[], close: () => void}>}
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
                    status: res.statusCode,
                    headers: res.headers,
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

describe('controller/events', () => {
    describe('GET /api/events', () => {
        it('opens a text/event-stream response', async () => {
            const server = app.listen(0)
            const { port } = server.address()
            const stream = await openStream(port)

            expect(stream.status).toBe(200)
            expect(stream.headers['content-type']).toMatch(/text\/event-stream/)
            expect(stream.headers['cache-control']).toBe('no-cache')

            stream.close()
            server.close()
        })

        it('tells connected clients when a file is uploaded', async () => {
            const postUpload = require('./helpers.cjs')
            const server = app.listen(0)
            const { port } = server.address()
            const stream = await openStream(port)

            await waitFor(stream.messages, 'retry:')

            await postUpload({ file_name: 'stream.txt', uploader: 'alice' }, Buffer.from('x'), 'stream.txt')

            const text = await waitFor(stream.messages, 'event: files')
            expect(text).toContain('event: files')

            stream.close()
            server.close()
        })
    })
})
