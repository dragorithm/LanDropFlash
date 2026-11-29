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

/** @type {Map<string, Map<string, Buffer>>} */
const records = new Map()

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
    records.get(uploader).set(fileName, content)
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
 * Return all files grouped by uploader.
 *
 * @returns {Object<string, string[]>} A map from uploader name to an array of file names
 */
const listFiles = () => {
    /** @type {Object<string, string[]>} */
    const result = {}
    for (const [uploader, userFiles] of records) {
        result[uploader] = [...userFiles.keys()]
    }
    return result
}

/**
 * Retrieve a file record together with its content.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {{fileName: string, uploader: string, content: Buffer}|null} The record, or `null` if not found
 */
const get = (fileName, uploader, errors) => {
    const userFiles = records.get(uploader)
    if (!userFiles || !userFiles.has(fileName)) {
        errors.push('file not found for the given name and uploader')
        return null
    }
    return { fileName, uploader, content: userFiles.get(fileName) }
}

const memoryStore = { add, remove, listFiles, get }

Object.freeze(memoryStore)

module.exports = memoryStore
