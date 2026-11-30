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
const hash = require('../algorithm/blake3.cjs')

/**
 * Compute the digest and size of a stored file and save them.
 *
 * The caller decides when to run this: the upload controller defers it until
 * after the response, so the client is not kept waiting.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Buffer} content - Content that was stored
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} `true` if the details were stored, `false` otherwise
 */
const fillDetails = (fileName, uploader, content, errors) => {
    const details = { hash: hash(content), size: content.length }
    return store.updateDetails(fileName, uploader, details, content, errors)
}

/**
 * Add a file record.
 *
 * Delegates to the in-memory data store. The digest and size are filled in
 * separately by {@link fillDetails}.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @param {Buffer} [content] - Raw file content
 * @returns {boolean} `true` if the record was added, `false` otherwise
 */
const addFile = (fileName, uploader, errors, content) => {
    return store.add(fileName, uploader, errors, content)
}

/**
 * Remove a file record.
 *
 * Delegates to the in-memory data store.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} `true` if the record was removed, `false` otherwise
 */
const removeFile = (fileName, uploader, errors) => {
    return store.remove(fileName, uploader, errors)
}

const upload = { addFile, fillDetails, removeFile }
Object.freeze(upload)
module.exports = upload
