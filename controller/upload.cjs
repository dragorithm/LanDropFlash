const logger = require('../logger.cjs')
const { addFile } = require('../logic/upload.cjs')

/**
 * Handle `POST /api/upload`.
 *
 * Expects `file_name` and `uploader` in the request body
 * (URL-encoded or multipart/form-data). Validates required fields,
 * enforces the maximum file size from `MAX_UPLOAD_MIB`, and stores
 * the record via the logic layer.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const upload = (req, res) => {
    const { file_name: fileName, uploader } = req.body

    if (!fileName || !uploader) {
        logger.warn('upload rejected: missing required fields', { fileName, uploader })
        res.status(400).json({ error: 'Missing required fields: file_name and uploader are required' })
        return
    }

    const maxBytes = (parseInt(process.env.MAX_UPLOAD_MIB, 10) || 3096) * 1024 * 1024
    const fileSize = req.file ? req.file.size : 0
    if (fileSize > maxBytes) {
        logger.warn('upload rejected: file too large', { fileName, size: fileSize })
        res.status(413).json({ error: 'File exceeds the maximum allowed size' })
        return
    }

    const errors = []
    const ok = addFile(fileName, uploader, errors)
    if (!ok) {
        res.status(400).json({ error: errors.join('; ') })
        return
    }

    logger.info('file uploaded', { fileName, uploader })
    res.status(201).json({ message: 'File uploaded successfully' })
}

module.exports = upload
