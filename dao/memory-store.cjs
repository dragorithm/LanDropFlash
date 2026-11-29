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
const memoryStore = {}

/** @type {Map<string, Set<string>>} */
const filesByUploader = new Map()

/**
 * Add a file record to the in-memory store.
 *
 * If the combination of `fileName` and `uploader` already exists,
 * it is silently overwritten.
 *
 * @param {string} fileName  - Name of the file
 * @param {string} uploader  - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} Always returns `true`
 */
const add = (fileName, uploader, errors) => {
    const key = fileName + '|' + uploader
    memoryStore[key] = { fileName, uploader }
    if (!filesByUploader.has(uploader)) {
        filesByUploader.set(uploader, new Set())
    }
    filesByUploader.get(uploader).add(fileName)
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
    const key = fileName + '|' + uploader
    if (!memoryStore[key]) {
        errors.push('file not found for the given name and uploader')
        return false
    }
    delete memoryStore[key]
    const names = filesByUploader.get(uploader)
    if (names) {
        names.delete(fileName)
        if (names.size === 0) {
            filesByUploader.delete(uploader)
        }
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
    for (const [uploader, names] of filesByUploader) {
        result[uploader] = [...names]
    }
    return result
}

memoryStore.add = add
memoryStore.remove = remove
memoryStore.listFiles = listFiles

module.exports = memoryStore