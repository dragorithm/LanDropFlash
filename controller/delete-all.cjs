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
const deleteAll = require('../logic/delete-all.cjs')

/**
 * Handle `DELETE /api/delete/all`.
 *
 * Removes every stored file and tells connected clients that the list
 * changed. Responds with no body, even when the store was already empty.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const removeAll = (req, res) => {
    const count = deleteAll()
    logger.info('all files deleted', { count })

    // Announce only a real change; an empty store has nothing to redraw.
    if (count > 0) {
        events.broadcast()
    }
    res.status(204).end()
}

module.exports = removeAll
