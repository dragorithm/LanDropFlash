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
const removeFile = require('../logic/delete.cjs')

/**
 * Handle `DELETE /api/delete/:uploader/:name`.
 *
 * Removes one stored file and tells every connected client that the list
 * changed. Responds with no body on success.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const remove = (req, res) => {
    const { uploader, name } = req.params

    if (!uploader || !name) {
        logger.warn('delete rejected: missing path parameters', { uploader, name })
        res.status(400).json({ error: 'Missing path parameters: uploader and name are required' })
        return
    }

    const errors = []
    if (!removeFile(name, uploader, errors)) {
        logger.warn('delete rejected: file not found', { uploader, name })
        res.status(404).json({ error: errors.join('; ') })
        return
    }

    logger.info('file deleted', { uploader, name })
    events.broadcast()
    res.status(204).end()
}

module.exports = remove
