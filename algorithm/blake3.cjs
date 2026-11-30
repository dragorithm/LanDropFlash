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

const { blake3 } = require('@noble/hashes/blake3.js')
const { bytesToHex, utf8ToBytes } = require('@noble/hashes/utils.js')

/**
 * Output encoders, keyed by the `encoding` option.
 *
 * @type {Object<string, (bytes: Uint8Array) => string|Buffer>}
 */
const encoders = {
    hex: (bytes) => bytesToHex(bytes),
    base64: (bytes) => Buffer.from(bytes).toString('base64'),
    buffer: (bytes) => Buffer.from(bytes),
}

/**
 * Convert an accepted value to bytes.
 *
 * Strings are encoded as UTF-8 so that hashing a string never depends on
 * the platform's default encoding.
 *
 * @param {string|Buffer|Uint8Array} value - Value to convert
 * @param {string} name - Option name, used in the error message
 * @returns {Uint8Array}
 */
const toBytes = (value, name) => {
    if (typeof value === 'string') {
        return utf8ToBytes(value)
    }
    if (value instanceof Uint8Array) {
        return value
    }
    throw new TypeError(`${name} must be a string, a Buffer or a Uint8Array`)
}

/**
 * Options accepted by {@link hash}.
 *
 * A typedef is used instead of a constructor because it only names the shape
 * for editors and readers: it costs nothing at run time, and callers can keep
 * passing a plain object literal.
 *
 * @typedef {object} Blake3Options
 * @property {number} [length=32] - Digest length in bytes; any positive
 *   integer, because BLAKE3 is an extendable-output function
 * @property {Buffer|Uint8Array} [key] - Exactly 32 bytes; selects MAC mode and
 *   cannot be combined with `context`
 * @property {string|Buffer|Uint8Array} [context] - Context bytes for
 *   key-derivation mode; a string is encoded as UTF-8
 * @property {'hex'|'base64'|'buffer'} [encoding='hex'] - Output format
 */

/**
 * Hash data with BLAKE3.
 *
 * BLAKE3 gives the same digest for every implementation and every thread
 * count, so parallelism is not an option here: it would only change how fast
 * the work is done, never the result. What does change the result is exposed
 * in {@link Blake3Options} — the digest length (extendable output), the MAC
 * key and the KDF context.
 *
 * @param {string|Buffer|Uint8Array} input - Data to hash
 * @param {Blake3Options} [options] - Digest length, MAC key, KDF context and
 *   output encoding; see {@link Blake3Options}
 * @returns {string|Buffer} Digest in the requested encoding
 * @throws {TypeError} On an unsupported input, key length or option value
 */
const hash = (input, options = {}) => {
    const { length = 32, key, context, encoding = 'hex' } = options

    if (!Number.isInteger(length) || length < 1) {
        throw new TypeError('length must be a positive integer')
    }
    if (key !== undefined) {
        if (!(key instanceof Uint8Array)) {
            throw new TypeError('key must be a Buffer or a Uint8Array')
        }
        if (key.length !== 32) {
            throw new TypeError('key must be exactly 32 bytes')
        }
    }
    if (key !== undefined && context !== undefined) {
        throw new TypeError('key and context cannot be used together')
    }

    const encode = encoders[encoding]
    if (!encode) {
        throw new TypeError(`encoding must be one of ${Object.keys(encoders).join(', ')}`)
    }

    const config = { dkLen: length }
    if (key !== undefined) {
        config.key = key
    }
    if (context !== undefined) {
        config.context = toBytes(context, 'context')
    }

    return encode(blake3(toBytes(input, 'input'), config))
}

module.exports = hash
