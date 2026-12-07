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

/**
 * Work out the status and client-facing message for a failed request.
 *
 * Multer and busboy failures are marked by `app.cjs`; body-parser failures
 * carry a `type`. Everything else falls back to its HTTP status, if it has
 * one, so an unexpected failure becomes a generic 500.
 *
 * @param {Error & {code?: string, type?: string, status?: number, statusCode?: number,
 *   expose?: boolean, isUploadError?: boolean}} error - Failure to describe
 * @returns {{status: number, message: string}} Status and message for the client
 */
const describe = (error) => {
    if (error.isUploadError) {
        if (error.name === 'MulterError' && error.code === 'LIMIT_FILE_SIZE') {
            return { status: 413, message: 'File exceeds the maximum allowed size' }
        }
        if (error.name === 'MulterError') {
            return { status: 400, message: error.message || 'Malformed upload' }
        }
        return { status: 400, message: 'Malformed multipart body' }
    }

    if (error.type === 'entity.too.large') {
        return { status: 413, message: 'Request body is too large' }
    }
    if (error.type === 'entity.parse.failed') {
        return { status: 400, message: 'Malformed JSON body' }
    }

    const status = Number.isInteger(error.status)
        ? error.status
        : Number.isInteger(error.statusCode) ? error.statusCode : 500
    if (status >= 400 && status < 500) {
        return { status, message: error.expose ? error.message : 'Request rejected' }
    }
    return { status: 500, message: 'Internal server error' }
}

/**
 * Answer a request that failed after reaching the application.
 *
 * API clients get JSON so they never have to parse Express's default HTML
 * error page; other callers get plain text. Server faults are logged with
 * their stack, client faults only with the reason.
 *
 * @param {Error} error - Error passed on by Express
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express continuation
 */
const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        next(error)
        return
    }

    const { status, message } = describe(error)
    const context = { method: req.method, path: req.path, status, reason: error.message }
    if (status >= 500) {
        logger.error('request failed', { ...context, stack: error.stack })
    } else {
        logger.warn('request rejected', context)
    }

    if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.status(status).json({ error: message })
        return
    }
    res.status(status).type('text/plain').send(message)
}

module.exports = errorHandler
