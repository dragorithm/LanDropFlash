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
const getCover = require('../logic/cover.cjs')

/**
 * Handle `GET /api/cover/:uploader/:name`.
 *
 * Returns the attached cover art of an AudioImage as a JPEG. A file with no
 * cover, or one whose type is not AudioImage, answers 404.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const cover = async (req, res) => {
    const { uploader, name } = req.params
    const errors = []
    const image = await getCover(name, uploader, errors)

    if (!image) {
        logger.warn('cover rejected: no cover art', { uploader, name })
        res.status(404).json({ error: errors.join('; ') || 'Cover art not found' })
        return
    }

    logger.info('cover art downloaded', { uploader, name, size: image.length })
    res.status(200).type('image/jpeg').send(image)
}

module.exports = cover
