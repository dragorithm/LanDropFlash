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
const logger = require('../logger.cjs')
const events = require('../events.cjs')
const { addFile, fillDetails } = require('../logic/upload.cjs')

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

    if (!req.file) {
        logger.warn('upload rejected: no file attached')
        res.status(400).json({ error: 'A file must be attached' })
        return
    }

    const errors = []
    const content = req.file.buffer
    const ok = addFile(fileName, uploader, errors, content)
    if (!ok) {
        res.status(400).json({ error: errors.join('; ') })
        return
    }

    logger.info('file uploaded', { fileName, uploader })
    events.broadcast()
    res.status(201).json({ message: 'File uploaded successfully' })

    // Compute the digest and size after the response, then tell the clients
    // again so a listing open elsewhere picks up the new details.
    setImmediate(async () => {
        const detailErrors = []
        try {
            if (await fillDetails(fileName, uploader, content, detailErrors)) {
                events.broadcast()
            } else {
                logger.warn('file changed before hashing finished', { fileName, uploader })
            }
        } catch (error) {
            logger.error('hashing failed', { fileName, uploader, reason: error.message })
        }
    })
}

module.exports = upload
