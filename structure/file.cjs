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

const FileType = require('./file-type.cjs')

/**
 * One stored file.
 *
 * `type` starts as `File` and may be corrected to `Text` once detection runs;
 * `hash` and `size` start out unknown. All three are filled in after the
 * response has been sent, so a file can be listed before they are final.
 *
 * @constructor
 * @param {Buffer} [buffer] - Raw file content
 */
function File(buffer) {
    /**
     * Raw file content, kept so downloads can be served from memory.
     *
     * @type {Buffer|undefined}
     */
    this.buffer = buffer

    /**
     * Upload time as a Unix timestamp in milliseconds. A number sorts and
     * compares without parsing, unlike a formatted date string.
     *
     * @type {number}
     */
    this.date = Date.now()

    /**
     * Content kind. Starts as `File` and becomes one of `Text`, `Image`,
     * `TextImage`, `Audio`, `AudioImage` or `Multimedia` once detection knows.
     *
     * @type {'File'|'Text'|'Image'|'TextImage'|'Audio'|'AudioImage'|'Multimedia'}
     */
    this.type = FileType.file

    /**
     * BLAKE3 digest of `buffer` in lowercase hex, or `undefined` until the
     * asynchronous hashing finishes.
     *
     * @type {string|undefined}
     */
    this.hash = undefined

    /**
     * Size of `buffer` in bytes, filled in together with {@link File#hash}.
     *
     * @type {number|undefined}
     */
    this.size = undefined

    /**
     * Extracted cover art, cached after the first request. `undefined` means
     * extraction has not been attempted, `null` means it failed, and a Buffer
     * holds the JPEG bytes.
     *
     * @type {Buffer|null|undefined}
     */
    this.cover = undefined
}

module.exports = File
