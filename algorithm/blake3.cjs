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

const { Hasher, hashXof } = require('blake3-wasm-rs')

/**
 * Largest digest BLAKE3-wasm-rs will produce in one call. The BLAKE3 spec
 * allows more, but this implementation rejects anything larger.
 */
const MAX_LENGTH = 65536

/**
 * Output encoders, keyed by the `encoding` option.
 *
 * @type {Object<string, (bytes: Uint8Array) => string|Buffer>}
 */
const encoders = {
    hex: (bytes) => Buffer.from(bytes).toString('hex'),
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
        return Buffer.from(value, 'utf8')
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
 * @property {number} [length=32] - Digest length in bytes, from 1 to 65536
 * @property {Buffer|Uint8Array} [key] - Exactly 32 bytes; selects MAC mode and
 *   cannot be combined with `context`
 * @property {string} [context] - Context string for key-derivation mode;
 *   cannot be combined with `key`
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

    if (!Number.isInteger(length) || length < 1 || length > MAX_LENGTH) {
        throw new TypeError(`length must be an integer from 1 to ${MAX_LENGTH}`)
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
    if (context !== undefined && typeof context !== 'string') {
        throw new TypeError('context must be a string')
    }

    const encode = encoders[encoding]
    if (!encode) {
        throw new TypeError(`encoding must be one of ${Object.keys(encoders).join(', ')}`)
    }

    const bytes = toBytes(input, 'input')

    // The keyed and derive-key modes need a streaming hasher; the plain mode
    // can go through the one-shot helper, which avoids a manual free().
    if (key === undefined && context === undefined) {
        return encode(hashXof(bytes, length))
    }

    const hasher = key !== undefined ? Hasher.newKeyed(key) : Hasher.newDeriveKey(context)
    try {
        hasher.update(bytes)
        return encode(hasher.finalizeXof(length))
    } finally {
        hasher.free()
    }
}

module.exports = hash
