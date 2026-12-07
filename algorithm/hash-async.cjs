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
 * Bytes handed to the worker in one message.
 *
 * Each chunk is copied before it is transferred, so this also bounds the
 * memory a hash needs on top of the stored file.
 */
const CHUNK_SIZE = 8 * 1024 * 1024

/**
 * Idle worker thread, created on first use and reused afterwards.
 *
 * @type {Worker|null}
 */
let worker = null

/**
 * Jobs waiting for an answer, keyed by request id.
 *
 * Each job keeps the content it is hashing and how much has been sent.
 *
 * @type {Map<number, {resolve: Function, reject: Function, content: Buffer|Uint8Array, offset: number}>}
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

    worker.on('message', ({ id, ack, hash, size, error }) => {
        const job = pending.get(id)
        if (!job) {
            return
        }
        if (error) {
            pending.delete(id)
            job.reject(new Error(error))
            if (pending.size === 0) {
                stop()
            }
            return
        }
        if (ack) {
            sendNext(id)
            return
        }
        pending.delete(id)
        job.resolve({ hash, size })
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
 * Send the next chunk of a pending job, or ask the worker to finalize.
 *
 * Only one chunk is in flight per job: the worker acknowledges it before the
 * next one is sent, which keeps the queue and the memory bounded. The bytes
 * are copied into a fresh buffer because the transfer would otherwise detach
 * the stored file.
 *
 * @param {number} id - Request id
 */
const sendNext = (id) => {
    const job = pending.get(id)
    if (!job) {
        return
    }
    const target = worker
    if (!target) {
        pending.delete(id)
        job.reject(new Error('hashing worker stopped before the job finished'))
        return
    }

    try {
        const { content } = job
        if (job.offset >= content.byteLength) {
            target.postMessage({ id, end: true })
            return
        }
        const end = Math.min(job.offset + CHUNK_SIZE, content.byteLength)
        const chunk = new Uint8Array(content.subarray(job.offset, end))
        job.offset = end
        target.postMessage({ id, chunk }, [chunk.buffer])
    } catch (error) {
        pending.delete(id)
        job.reject(error)
        if (pending.size === 0) {
            stop()
        }
    }
}

/**
 * Compute the BLAKE3 digest and size of a buffer off the main thread.
 *
 * The content is streamed to the worker in {@link CHUNK_SIZE} pieces, so the
 * worker only ever holds one chunk and the WASM hasher copies one chunk at a
 * time instead of the whole file.
 *
 * @param {Buffer|Uint8Array} content - File content to hash
 * @returns {Promise<{hash: string, size: number}>} Digest and byte length
 */
const hashAsync = (content) => {
    return new Promise((resolve, reject) => {
        const id = nextId
        nextId += 1
        pending.set(id, { resolve, reject, content, offset: 0 })

        if (worker === null) {
            start()
        }
        sendNext(id)
    })
}

module.exports = hashAsync
