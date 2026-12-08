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

const { spawn } = require('node:child_process')

/**
 * Largest cover image kept in memory.
 */
const MAX_OUTPUT = 16 * 1024 * 1024

/**
 * How long ffmpeg may take before it is killed.
 */
const TIMEOUT_MS = 20000

/**
 * Extract the first attached cover image from a media buffer.
 *
 * The bytes are fed through stdin and ffmpeg writes one JPEG frame to stdout,
 * so the stored buffer needs no temporary file. A missing ffmpeg, a file with
 * no cover stream, a timeout or an oversized image all yield `null`.
 *
 * @param {Buffer} content - Raw media content
 * @returns {Promise<Buffer|null>} JPEG bytes, or `null`
 */
const extractCover = (content) => {
    return new Promise((resolve) => {
        let child
        try {
            child = spawn(process.env.FFMPEG_PATH || 'ffmpeg', [
                '-v', 'error',
                '-i', 'pipe:0',
                '-map', '0:v:0',
                '-frames:v', '1',
                '-c:v', 'mjpeg',
                '-f', 'image2pipe',
                'pipe:1',
            ], {
                stdio: ['pipe', 'pipe', 'ignore'],
                timeout: TIMEOUT_MS,
                killSignal: 'SIGKILL',
            })
        } catch {
            resolve(null)
            return
        }

        const chunks = []
        let size = 0
        let done = false

        /**
         * Settle the promise once and stop the child if it is still running.
         *
         * @param {Buffer|null} value - Extracted image or fallback
         */
        const finish = (value) => {
            if (done) {
                return
            }
            done = true
            child.kill()
            resolve(value)
        }

        child.on('error', () => finish(null))
        child.stdout.on('data', (chunk) => {
            size += chunk.length
            if (size > MAX_OUTPUT) {
                finish(null)
                return
            }
            chunks.push(chunk)
        })
        child.on('close', (code) => {
            if (done) {
                return
            }
            if (code !== 0 || chunks.length === 0) {
                finish(null)
                return
            }
            finish(Buffer.concat(chunks))
        })

        // ffmpeg can exit after reading the metadata; EPIPE is expected.
        child.stdin.on('error', () => {})
        child.stdin.end(content)
    })
}

module.exports = extractCover
