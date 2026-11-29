const logger = require('../logger.cjs')
const { listFiles } = require('../logic/files.cjs')

/**
 * Handle `GET /api/files`.
 *
 * Returns the list of uploaded files grouped by uploader.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const files = (req, res) => {
    const grouped = listFiles()
    const count = Object.values(grouped).reduce((sum, arr) => sum + arr.length, 0)
    logger.info('file list retrieved', { count })
    res.status(200).json(grouped)
}

module.exports = files
