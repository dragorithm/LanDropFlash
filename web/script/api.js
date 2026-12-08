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
 * Read the error message from a failed response.
 *
 * The API answers failures with `{ error: string }`, so fall back to a
 * generic message when the body cannot be parsed.
 *
 * @param {Response} response - Failed fetch response
 * @returns {Promise<string>}
 */
const errorMessage = async (response) => {
    try {
        const body = await response.json()
        if (body && body.error) {
            return body.error
        }
    } catch {
        // Response body was not JSON; fall through to the generic message.
    }
    return `request failed with status ${response.status}`
}

/**
 * List every uploaded file, grouped by uploader.
 *
 * @returns {Promise<Object<string, Array<object>>>}
 */
const fetchFiles = async () => {
    const response = await fetch('/api/files')
    if (!response.ok) {
        throw new Error(await errorMessage(response))
    }
    return response.json()
}

/**
 * Upload one file on behalf of an uploader.
 *
 * Sends `multipart/form-data` with the fields the API expects: `file`,
 * `file_name` and `uploader`. `fetch` cannot report upload progress, so this
 * uses XMLHttpRequest, which exposes bytes sent through `upload.onprogress`.
 *
 * @param {File} file - File chosen by the user
 * @param {string} uploader - Uploader name
 * @param {(percent: number) => void} [onProgress] - Called with 0 to 100
 * @returns {Promise<void>}
 */
const uploadFile = (file, uploader, onProgress) => {
    return new Promise((resolve, reject) => {
        const body = new FormData()
        body.append('file', file)
        body.append('file_name', file.name)
        body.append('uploader', uploader)

        const request = new XMLHttpRequest()
        request.open('POST', '/api/upload')

        request.upload.onprogress = (event) => {
            if (event.lengthComputable && onProgress) {
                onProgress(Math.round((event.loaded / event.total) * 100))
            }
        }

        request.onload = () => {
            if (request.status >= 200 && request.status < 300) {
                resolve()
                return
            }
            let message = `request failed with status ${request.status}`
            try {
                const body = JSON.parse(request.responseText)
                if (body && body.error) {
                    message = body.error
                }
            } catch {
                // Response body was not JSON; keep the generic message.
            }
            reject(new Error(message))
        }

        request.onerror = () => reject(new Error('upload failed: network error'))
        request.onabort = () => reject(new Error('upload aborted'))
        request.send(body)
    })
}

/**
 * Delete every stored file.
 *
 * @returns {Promise<void>}
 */
const deleteAllFiles = async () => {
    const response = await fetch('/api/delete/all', { method: 'DELETE' })
    if (!response.ok) {
        throw new Error(await errorMessage(response))
    }
}

/**
 * Build the download URL for one file.
 *
 * Both path parameters are encoded separately because uploader names and
 * file names may contain slashes or other reserved characters.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {string} Encoded download URL
 */
const downloadUrl = (uploader, name) => {
    return `/api/download/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`
}

/**
 * Build the cover-art URL for an AudioImage file.
 *
 * Both path parameters are encoded separately, for the same reason as in
 * {@link downloadUrl}.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {string} Encoded cover-art URL
 */
const coverUrl = (uploader, name) => {
    return `/api/cover/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`
}

/**
 * Read a stored file as text, for the preview dialog.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {Promise<string>} File contents decoded as UTF-8
 */
const fetchText = async (uploader, name) => {
    const response = await fetch(downloadUrl(uploader, name))
    if (!response.ok) {
        throw new Error(await errorMessage(response))
    }
    return response.text()
}

/**
 * Delete one stored file.
 *
 * Both path parameters are encoded separately, for the same reason as in
 * {@link downloadUrl}.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {Promise<void>}
 */
const deleteFile = async (uploader, name) => {
    const url = `/api/delete/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`
    const response = await fetch(url, { method: 'DELETE' })
    if (!response.ok) {
        throw new Error(await errorMessage(response))
    }
}

export {
    fetchFiles,
    uploadFile,
    deleteAllFiles,
    downloadUrl,
    coverUrl,
    fetchText,
    deleteFile,
}
