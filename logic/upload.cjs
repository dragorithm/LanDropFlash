const store = require('../dao/memory-store.cjs')

/**
 * Add a file record.
 *
 * Delegates to the in-memory data store.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {boolean} `true` if the record was added, `false` otherwise
 */
const addFile = (fileName, uploader, errors) => {
    return store.add(fileName, uploader, errors)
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

module.exports = { addFile, removeFile }