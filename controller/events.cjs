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

/**
 * Handle `GET /api/events`.
 *
 * Opens a Server-Sent Events stream and keeps it open. The server pushes a
 * `files` event whenever the stored file list changes; clients then reload
 * `GET /api/files`. Nothing about the files is carried on the stream.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 */
const stream = (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        // Ask nginx and friends not to buffer an event stream.
        'X-Accel-Buffering': 'no',
    })

    // Register before the headers reach the client: the browser fires
    // `onopen` as soon as it sees them, and a broadcast in between would
    // miss this stream.
    events.subscribe(res)
    res.flushHeaders()

    // Tells EventSource how long to wait before reconnecting.
    res.write('retry: 3000\n\n')

    logger.info('event stream opened', { open: events.size() })
}

module.exports = stream
