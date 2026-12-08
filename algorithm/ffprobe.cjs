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
const config = require('../config.cjs')
const FileType = require('../structure/file-type.cjs')

/**
 * Deepest amount of ffprobe JSON kept in memory.
 */
const MAX_OUTPUT = 1024 * 1024

/**
 * How long ffprobe may take before it is killed.
 */
const TIMEOUT_MS = 20000

/**
 * Decide the content kind from ffprobe's stream list.
 *
 * A real video stream is multimedia. An audio file whose only video stream
 * is attached cover art is AudioImage; audio with no image is Audio. A file
 * with neither audio nor video is not classified here.
 *
 * @param {Array<object>} streams - Parsed `streams` array from ffprobe
 * @returns {'Audio'|'AudioImage'|'Multimedia'|null} Content kind, or `null` when neither exists
 */
const classifyStreams = (streams) => {
    if (!Array.isArray(streams)) {
        return null
    }
    const audio = streams.some((stream) => stream.codec_type === 'audio')
    const realVideo = streams.some((stream) => {
        return stream.codec_type === 'video' && !(stream.disposition && stream.disposition.attached_pic)
    })
    const video = streams.some((stream) => stream.codec_type === 'video')

    if (realVideo) {
        return FileType.multimedia
    }
    if (audio && video) {
        return FileType.audioImage
    }
    if (audio) {
        return FileType.audio
    }
    if (video) {
        return FileType.multimedia
    }
    return null
}

/**
 * Read the stream list of a media file with ffprobe and classify it.
 *
 * The bytes are fed through stdin, so the stored buffer needs no temporary
 * file. A missing ffprobe, a format it cannot read or a timeout all yield
 * `null`, leaving the caller free to keep its previous guess.
 *
 * @param {Buffer} content - Raw file content
 * @returns {Promise<'Audio'|'AudioImage'|'Multimedia'|null>} Classified kind, or `null`
 */
const classify = (content) => {
    return new Promise((resolve) => {
        let child
        try {
            child = spawn(
                config.ffprobePath,
                ['-v', 'error', '-show_entries', 'stream=codec_type:stream_disposition=attached_pic', '-of', 'json', '-i', 'pipe:0'],
                {
                    stdio: ['pipe', 'pipe', 'ignore'],
                    timeout: TIMEOUT_MS,
                    killSignal: 'SIGKILL',
                },
            )
        } catch {
            resolve(null)
            return
        }

        let output = ''
        let done = false

        /**
         * Settle the promise once and stop the child if it is still running.
         *
         * @param {'Audio'|'Multimedia'|null} value - Classification or fallback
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
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (chunk) => {
            output += chunk
            if (output.length > MAX_OUTPUT) {
                finish(null)
            }
        })
        child.on('close', (code) => {
            if (done) {
                return
            }
            if (code !== 0) {
                finish(null)
                return
            }
            try {
                const { streams } = JSON.parse(output)
                finish(classifyStreams(streams))
            } catch {
                finish(null)
            }
        })

        // ffprobe can exit before the whole buffer is written; EPIPE is expected.
        child.stdin.on('error', () => {})
        child.stdin.end(content)
    })
}

module.exports = Object.freeze({ classify, classifyStreams })
