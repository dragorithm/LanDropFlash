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

const store = require('../dao/memory-store.cjs')
const FileType = require('../structure/file-type.cjs')
const extractCover = require('../algorithm/cover.cjs')

/**
 * Read the cover art of a stored AudioImage file.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {Promise<Buffer|null>} JPEG bytes, or `null` when there is no cover
 */
const getCover = async (fileName, uploader, errors) => {
    const record = store.get(fileName, uploader, errors)
    if (!record) {
        return null
    }
    if (record.type !== FileType.audioImage) {
        errors.push('file has no cover art')
        return null
    }

    if (record.cover !== undefined) {
        if (record.cover === null) {
            errors.push('cover art could not be extracted')
        }
        return record.cover
    }

    const cover = await extractCover(record.content)
    store.updateCover(fileName, uploader, record.content, cover || null)
    if (!cover) {
        errors.push('cover art could not be extracted')
        return null
    }
    return cover
}

module.exports = getCover
