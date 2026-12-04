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
const getFile = require('../logic/download.cjs')

/**
 * Parse a single `bytes` range from a Range header.
 *
 * Only one range is supported; an unrecognised header falls back to a full
 * response, while a syntactically valid but unsatisfiable range is rejected.
 *
 * @param {string|undefined} header - Value of the Range request header
 * @param {number} length - Total size of the stored file
 * @returns {{start: number, end: number}|'invalid'|null} Range, or null for no range
 */
const parseRange = (header, length) => {
    if (!header) {
        return null
    }
    const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
    if (!match) {
        return null
    }

    const [, startText, endText] = match
    if (startText === '' && endText === '') {
        return null
    }

    let start
    let end
    if (startText === '') {
        const suffix = Number(endText)
        if (!Number.isInteger(suffix) || suffix <= 0) {
            return 'invalid'
        }
        start = Math.max(0, length - suffix)
        end = length - 1
    } else {
        start = Number(startText)
        end = endText === '' ? length - 1 : Number(endText)
    }

    if (!Number.isInteger(start) || !Number.isInteger(end)) {
        return null
    }
    if (length === 0 || start < 0 || start >= length || end < start) {
        return 'invalid'
    }
    return { start, end: Math.min(end, length - 1) }
}

/**
 * Handle `GET /api/download/:uploader/:name`.
 *
 * Retrieves the stored file record and sends it as a downloadable response.
 * A single byte range is served with 206 so media elements can seek.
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

    const content = record.content || Buffer.alloc(0)
    logger.info('file downloaded', { uploader, name, size: content.length })
    res.attachment(name)
    res.set('Accept-Ranges', 'bytes')

    const range = parseRange(req.headers.range, content.length)
    if (range === 'invalid') {
        res.status(416).set('Content-Range', `bytes */${content.length}`).end()
        return
    }
    if (range) {
        res.status(206)
        res.set('Content-Range', `bytes ${range.start}-${range.end}/${content.length}`)
        res.send(content.subarray(range.start, range.end + 1))
        return
    }
    res.send(content)
}

module.exports = download
