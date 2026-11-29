const store = require('../dao/memory-store.cjs')

/**
 * List all files grouped by uploader.
 *
 * Delegates to the in-memory data store.
 *
 * @returns {Object<string, string[]>} A map from uploader name to an array of file names
 */
const listFiles = () => {
    return store.listFiles()
}

module.exports = { listFiles }
