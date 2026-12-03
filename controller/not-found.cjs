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

const path = require('node:path')

/**
 * Answer a request that matched no route.
 *
 * API clients get JSON so they can parse the failure; browsers get the
 * static page, which keeps the look of the rest of the site.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const notFound = (req, res) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' })
        return
    }
    res.status(404).sendFile(path.join(__dirname, '..', 'web', '404.html'))
}

module.exports = notFound
