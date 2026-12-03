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

/**
 * Registry of open Server-Sent Events streams.
 *
 * This is a shared utility, like `logger.cjs`: any layer may import it.
 * The store keeps no file data — an event only says that the file list has
 * changed, and clients fetch `GET /api/files` themselves. That keeps a
 * single source of truth for the data.
 *
 * @type {Set<import('express').Response>}
 */
const clients = new Set()

/**
 * How often an idle stream is kept alive, in milliseconds.
 *
 * A comment line keeps proxies and load balancers from dropping a
 * connection that has not carried an event for a while.
 */
const HEARTBEAT_MS = 25000

/**
 * Register a response as an open event stream.
 *
 * The stream is removed automatically once the client disconnects.
 *
 * @param {import('express').Response} res - Response kept open by the controller
 */
const subscribe = (res) => {
    clients.add(res)
    res.on('close', () => clients.delete(res))
}

/**
 * Write one complete SSE frame to every registered stream.
 *
 * A stream can vanish between the registry check and the write; dropping it
 * here keeps one dead client from stopping the notification for the rest.
 *
 * @param {string} frame - Complete SSE frame, including the blank line
 */
const send = (frame) => {
    for (const res of clients) {
        if (res.writableEnded || res.destroyed) {
            clients.delete(res)
            continue
        }
        try {
            res.write(frame)
        } catch {
            clients.delete(res)
        }
    }
}

/**
 * Tell every connected client that the file list may have changed.
 *
 * No payload is sent: the event is a bare notification, so clients reload
 * through `GET /api/files` and render one consistent snapshot.
 */
const broadcast = () => {
    send('event: files\ndata: {}\n\n')
}

/**
 * Number of streams currently open. Used by the tests.
 *
 * @returns {number}
 */
const size = () => clients.size

const heartbeat = setInterval(() => {
    send(': ping\n\n')
}, HEARTBEAT_MS)

// Do not keep the process alive just for the heartbeat.
heartbeat.unref()

const events = { subscribe, broadcast, size }

Object.freeze(events)

module.exports = events
