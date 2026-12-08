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

import { fetchText } from '../api.js'
import { previewBody } from './regions.js'

/*
 * Text view: the numbered code listing.
 */

let currentText = null

/**
 * Return the text currently shown, if it loaded successfully.
 *
 * @returns {string|null}
 */
export const getPreviewText = () => currentText

/**
 * Show a stored text file in the preview dialog.
 *
 * The dialog shell has already hidden the image and media regions.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {Promise<void>}
 */
export const openTextPreview = async (uploader, name) => {
    currentText = null
    previewBody.hidden = false
    previewBody.textContent = '\u2026'
    try {
        currentText = await fetchText(uploader, name)
        renderPreview(currentText)
    } catch (error) {
        previewBody.textContent = error.message
    }
}

/**
 * Draw text one numbered row per line.
 *
 * Text is set with `textContent`, so markup inside the file is shown
 * literally instead of being rendered. A trailing newline does not add an
 * extra numbered line.
 *
 * @param {string} text - File contents
 */
const renderPreview = (text) => {
    const lines = text.split('\n')
    if (lines.length > 1 && lines[lines.length - 1] === '') {
        lines.pop()
    }
    if (lines.length === 1 && lines[0] === '') {
        lines[0] = ''
    }

    previewBody.style.setProperty('--line-width', `${String(lines.length).length}ch`)
    const fragment = document.createDocumentFragment()
    lines.forEach((line, index) => {
        const row = document.createElement('div')
        row.className = 'code-line'
        row.dataset.line = String(index + 1)

        const content = document.createElement('span')
        content.className = 'line-text'
        content.textContent = line

        row.append(content)
        fragment.append(row)
    })
    previewBody.replaceChildren(fragment)
}
