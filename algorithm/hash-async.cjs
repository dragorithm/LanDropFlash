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

const { Worker } = require('node:worker_threads')
const path = require('node:path')

/**
 * Idle worker thread, created on first use and reused afterwards.
 *
 * @type {Worker|null}
 */
let worker = null

/**
 * Jobs waiting for an answer, keyed by request id.
 *
 * @type {Map<number, {resolve: Function, reject: Function}>}
 */
const pending = new Map()

let nextId = 1

/**
 * Start the worker and wire its messages back to the pending jobs.
 *
 * The worker is unref'd and stopped once its queue drains: a lingering
 * thread would keep a handle open and stop short-lived processes exiting.
 *
 * @returns {Worker} The started worker
 */
const start = () => {
    worker = new Worker(path.join(__dirname, 'hash-worker.cjs'))
    worker.unref()

    worker.on('message', ({ id, hash, size, error }) => {
        const job = pending.get(id)
        if (!job) {
            return
        }
        pending.delete(id)
        if (error) {
            job.reject(new Error(error))
        } else {
            job.resolve({ hash, size })
        }
        if (pending.size === 0) {
            stop()
        }
    })

    worker.on('error', (error) => {
        for (const job of pending.values()) {
            job.reject(error)
        }
        pending.clear()
        stop()
    })

    return worker
}

/**
 * Stop the idle worker.
 *
 * The pool is a single thread that is replaced on demand: leaving it running
 * would keep a handle open and stop tools such as Jest from exiting.
 */
const stop = () => {
    if (!worker) {
        return
    }
    const finished = worker
    worker = null
    finished.terminate()
}

/**
 * Compute the BLAKE3 digest and size of a buffer off the main thread.
 *
 * The bytes are copied before being sent, because the store keeps the
 * original buffer for downloads and it must not be transferred away.
 *
 * @param {Buffer|Uint8Array} content - File content to hash
 * @returns {Promise<{hash: string, size: number}>} Digest and byte length
 */
const hashAsync = (content) => {
    return new Promise((resolve, reject) => {
        const id = nextId
        nextId += 1
        pending.set(id, { resolve, reject })

        const target = worker || start()
        const bytes = new Uint8Array(content)
        target.postMessage({ id, bytes }, [bytes.buffer])
    })
}

module.exports = hashAsync
