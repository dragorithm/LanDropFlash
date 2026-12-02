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

const { parentPort } = require('node:worker_threads')
const hash = require('./blake3.cjs')

/**
 * Hash one file for the main thread.
 *
 * BLAKE3 in pure JavaScript is CPU bound, so it runs here instead of on the
 * event loop; otherwise a large upload would stall every other request.
 */
parentPort.on('message', ({ id, bytes }) => {
    try {
        const content = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        parentPort.postMessage({ id, hash: hash(content), size: content.byteLength })
    } catch (error) {
        parentPort.postMessage({ id, error: error.message })
    }
})
