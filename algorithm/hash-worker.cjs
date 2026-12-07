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
const { Hasher } = require('blake3-wasm-rs')

/**
 * Number of bytes in the digest sent back to the main thread.
 */
const DIGEST_LENGTH = 32

/**
 * Streaming hashers for the jobs in progress, keyed by request id.
 *
 * @type {Map<number, {hasher: Hasher, size: number}>}
 */
const jobs = new Map()

/**
 * Remove a job from the map and return it.
 *
 * @param {number} id - Request id
 * @returns {{hasher: Hasher, size: number}|undefined} The removed job, if any
 */
const take = (id) => {
    const job = jobs.get(id)
    if (job) {
        jobs.delete(id)
    }
    return job
}

/**
 * Hash one chunk for the main thread, or finish a stream.
 *
 * BLAKE3 in WebAssembly is CPU bound, so it runs here instead of on the
 * event loop; otherwise a large upload would stall every other request. One
 * chunk is acknowledged at a time so the sender can wait before sending the
 * next, which keeps the memory bounded.
 */
parentPort.on('message', ({ id, chunk, end }) => {
    if (end) {
        const job = take(id) || { hasher: new Hasher(), size: 0 }
        try {
            const hash = Buffer.from(job.hasher.finalizeXof(DIGEST_LENGTH)).toString('hex')
            parentPort.postMessage({ id, hash, size: job.size })
        } catch (error) {
            parentPort.postMessage({ id, error: error.message })
        } finally {
            job.hasher.free()
        }
        return
    }

    let job = jobs.get(id)
    try {
        if (!job) {
            job = { hasher: new Hasher(), size: 0 }
            jobs.set(id, job)
        }
        job.hasher.update(chunk)
        job.size += chunk.byteLength
        parentPort.postMessage({ id, ack: true })
    } catch (error) {
        take(id)
        if (job) {
            job.hasher.free()
        }
        parentPort.postMessage({ id, error: error.message })
    }
})
