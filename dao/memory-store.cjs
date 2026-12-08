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

const File = require('../structure/file.cjs')

/**
 * Uploader name to a map of file name to {@link File}.
 *
 * @type {Map<string, Map<string, File>>}
 */
const records = new Map()

/**
 * Look up a stored file without reporting anything.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @returns {File|undefined}
 */
const find = (fileName, uploader) => {
    const userFiles = records.get(uploader)
    return userFiles ? userFiles.get(fileName) : undefined
}

/**
 * Add a file record to the in-memory store.
 *
 * If the combination of `fileName` and `uploader` already exists,
 * it is silently overwritten.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @param {Buffer} [content] - Raw file content (optional, used by download)
 * @returns {boolean} Always returns `true`
 */
const add = (fileName, uploader, errors, content) => {
    if (!records.has(uploader)) {
        records.set(uploader, new Map())
    }
    records.get(uploader).set(fileName, new File(content))
    return true
}

/**
 * Fill in the digest and size of a stored file.
 *
 * The upload path computes these after the response has been sent, so the
 * content is passed back in: if the file was overwritten in the meantime,
 * the late result belongs to a record that no longer exists and is dropped.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {{type: string, hash: string, size: number}} details - Kind, digest
 *   and size to store
 * @param {Buffer} [content] - Content the details describe
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} `true` if the details were stored, `false` otherwise
 */
const updateDetails = (fileName, uploader, details, content, errors) => {
    const file = find(fileName, uploader)
    if (!file) {
        errors.push('file not found for the given name and uploader')
        return false
    }
    if (file.buffer !== content) {
        return false
    }
    file.type = details.type
    file.hash = details.hash
    file.size = details.size
    return true
}

/**
 * Remove a file record from the in-memory store.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} `true` if the record existed and was removed, `false` otherwise
 */
const remove = (fileName, uploader, errors) => {
    const userFiles = records.get(uploader)
    if (!userFiles || !userFiles.has(fileName)) {
        errors.push('file not found for the given name and uploader')
        return false
    }
    userFiles.delete(fileName)
    if (userFiles.size === 0) {
        records.delete(uploader)
    }
    return true
}

/**
 * Summarise one stored file for the API, leaving out details not yet known.
 *
 * @param {string} name - File name
 * @param {File} file - Stored record
 * @returns {{name: string, date: number, type: string, hash?: string, size?: number}}
 */
const summarise = (name, file) => {
    const summary = { name, date: file.date, type: file.type }
    if (file.hash !== undefined) {
        summary.hash = file.hash
    }
    if (file.size !== undefined) {
        summary.size = file.size
    }
    return summary
}

/**
 * Return all files grouped by uploader.
 *
 * @returns {Object<string, Array<{name: string, date: number, type: string, hash?: string, size?: number}>>}
 *   A map from uploader name to an array of file summaries
 */
const list = () => {
    /** @type {Object<string, Array<object>>} */
    const result = {}
    for (const [uploader, userFiles] of records) {
        result[uploader] = [...userFiles].map(([name, file]) => summarise(name, file))
    }
    return result
}

/**
 * Retrieve a file record together with its content.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {{fileName: string, uploader: string, content: Buffer, type: string,
 *   cover: Buffer|null|undefined}|null} The record, or `null` if not found
 */
const get = (fileName, uploader, errors) => {
    const file = find(fileName, uploader)
    if (!file) {
        errors.push('file not found for the given name and uploader')
        return null
    }
    return { fileName, uploader, content: file.buffer, type: file.type, cover: file.cover }
}

/**
 * Cache extracted cover art on a record.
 *
 * The content check makes a late extraction harmless if the file was replaced
 * while ffmpeg was running.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Buffer} content - Content the cover belongs to
 * @param {Buffer|null} cover - Extracted JPEG bytes, or `null` on failure
 * @returns {boolean} `true` if the cover was stored
 */
const updateCover = (fileName, uploader, content, cover) => {
    const file = find(fileName, uploader)
    if (!file || file.buffer !== content) {
        return false
    }
    file.cover = cover
    return true
}

/**
 * Remove every stored file record.
 *
 * @returns {number} How many files were removed
 */
const removeAll = () => {
    let count = 0
    for (const userFiles of records.values()) {
        count += userFiles.size
    }
    records.clear()
    return count
}

const memoryStore = { add, updateDetails, updateCover, remove, removeAll, list, get }

Object.freeze(memoryStore)

module.exports = memoryStore
