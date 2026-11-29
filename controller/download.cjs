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
const { getFile } = require('../logic/download.cjs')

/**
 * Handle `GET /api/download/:uploader/:name`.
 *
 * Retrieves the stored file record and sends it as a downloadable response.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const download = (req, res) => {
    const { uploader, name } = req.params

    if (!uploader || !name) {
        logger.warn('download rejected: missing path parameters', { uploader, name })
        res.status(400).json({ error: 'Missing path parameters: uploader and name are required' })
        return
    }

    const errors = []
    const record = getFile(name, uploader, errors)
    if (!record) {
        logger.warn('download rejected: file not found', { uploader, name })
        res.status(404).json({ error: errors.join('; ') })
        return
    }

    logger.info('file downloaded', { uploader, name, size: record.content ? record.content.length : 0 })
    res.attachment(name)
    res.send(record.content)
}

module.exports = download