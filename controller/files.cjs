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
const { listFiles, version } = require('../logic/files.cjs')

/**
 * Handle `GET /api/files`.
 *
 * Returns the list of uploaded files grouped by uploader. The response is
 * tagged with the store version so a client can discard a snapshot that
 * arrives after a newer one.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const files = (req, res) => {
    const grouped = listFiles()
    const count = Object.values(grouped).reduce((sum, arr) => sum + arr.length, 0)
    logger.debug('file list retrieved', { count })
    res.set('X-Files-Version', String(version()))
    res.status(200).json(grouped)
}

module.exports = files
