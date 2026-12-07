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

const { createRequire } = require('node:module')
const path = require('node:path')
const store = require('../dao/memory-store.cjs')
const logger = require('../logger.cjs')
const FileType = require('../structure/file-type.cjs')
const hashAsync = require('../algorithm/hash-async.cjs')
const { probeMedia } = require('../algorithm/ffprobe.cjs')
const { isText } = require('istextorbinary')

/*
 * `mime-types` ships with Express. Resolving it through Express avoids adding
 * a direct dependency for one lookup, while still using the same table the
 * download endpoint uses for `Content-Type`.
 */
const requireFromExpress = createRequire(require.resolve('express'))
const { lookup } = requireFromExpress('mime-types')

/**
 * Report whether a file name maps to an image media type.
 *
 * @param {string} fileName - Name of the file
 * @returns {boolean}
 */
const isImage = (fileName) => {
    const mime = lookup(fileName)
    return Boolean(mime) && mime.startsWith('image/')
}

/**
 * Report whether a file name maps to an audio or video media type.
 *
 * @param {string} fileName - Name of the file
 * @returns {boolean}
 */
const isMedia = (fileName) => {
    const mime = lookup(fileName)
    return Boolean(mime) && (mime.startsWith('audio/') || mime.startsWith('video/'))
}

/**
 * Work out the content kind of a file from its name and bytes.
 *
 * An SVG whose bytes are text is TextImage: it can be read as text and
 * rendered as a picture. Other image media types stay Image, a text file
 * with any other suffix stays Text, and everything else is File.
 *
 * @param {string} fileName - Name of the file
 * @param {Buffer} content - Raw file content
 * @returns {'File'|'Text'|'Image'|'TextImage'} Content kind
 */
const detectType = (fileName, content) => {
    const svg = path.extname(fileName).toLowerCase() === '.svg'

    if (isImage(fileName)) {
        return svg && isText(fileName, content) ? FileType.textImage : FileType.image
    }

    if (!isText(fileName, content)) {
        return FileType.file
    }

    return svg ? FileType.textImage : FileType.text
}

/**
 * Compute the digest and size of a stored file and save them.
 *
 * The digest is computed on a worker thread, so a large upload does not
 * block the event loop. The caller decides when to start it.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Buffer} content - Content that was stored
 * @param {Array<string>} errors - Collects error messages on failure
 * @returns {Promise<boolean>} `true` if the details were stored, `false` otherwise
 */
const fillDetails = async (fileName, uploader, content, errors) => {
    let type = detectType(fileName, content)
    if (type === FileType.file && isMedia(fileName)) {
        type = (await probeMedia(content)) || type
    }
    const details = { type, ...(await hashAsync(content)) }
    const stored = store.updateDetails(fileName, uploader, details, content, errors)
    if (stored) {
        logger.info('file hashed', {
            fileName,
            uploader,
            type: details.type,
            hash: details.hash,
            size: details.size,
        })
    }
    return stored
}

/**
 * Add a file record.
 *
 * Delegates to the in-memory data store. The digest and size are filled in
 * separately by {@link fillDetails}.
 *
 * @param {string} fileName - Name of the file
 * @param {string} uploader - Identifier of the uploader
 * @param {Array<string>} errors - Collects error messages on failure
 * @param {Buffer} [content] - Raw file content
 * @returns {boolean} `true` if the record was added, `false` otherwise
 */
const addFile = (fileName, uploader, errors, content) => {
    return store.add(fileName, uploader, errors, content)
}

const upload = { addFile, fillDetails, detectType }
Object.freeze(upload)
module.exports = upload
