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

import { fetchText, downloadUrl } from './api.js'
import { handleZoomKey, paintZoom, resetZoom } from './zoom.js'

/*
 * Preview dialog: the text/code view, the image view, the Text/Image tabs,
 * the keyboard shortcuts and restoring focus on close.
 */

const preview = document.getElementById('preview')
const previewName = document.getElementById('preview-name')
const previewBody = document.getElementById('preview-body')
const previewStage = document.getElementById('preview-stage')
const previewImage = document.getElementById('preview-image')
const previewTabs = document.getElementById('preview-tabs')
const previewTabText = document.getElementById('preview-tab-text')
const previewTabImage = document.getElementById('preview-tab-image')
const zoomControls = document.getElementById('zoom-controls')
const previewClose = document.getElementById('preview-close')

let previewFocus = null
let previewFile = null

/**
 * Show a stored image in the preview dialog.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 */
const openImagePreview = (uploader, name) => {
    previewBody.hidden = true
    previewBody.replaceChildren()
    previewStage.hidden = false
    zoomControls.hidden = false
    previewImage.alt = name
    previewImage.onload = paintZoom
    previewImage.onerror = () => {
        previewStage.hidden = true
        zoomControls.hidden = true
        previewBody.hidden = false
        previewBody.textContent = 'The image could not be opened.'
    }
    previewImage.src = downloadUrl(uploader, name)
}

/**
 * Show a stored text file in the preview dialog.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {Promise<void>}
 */
const openTextPreview = async (uploader, name) => {
    previewStage.hidden = true
    zoomControls.hidden = true
    previewImage.onerror = null
    previewImage.removeAttribute('src')
    previewBody.hidden = false
    previewBody.textContent = '\u2026'
    try {
        renderPreview(await fetchText(uploader, name))
    } catch (error) {
        previewBody.textContent = error.message
    }
}

/**
 * Switch a TextImage between its text and image views.
 *
 * @param {'text'|'image'} tab - View to show
 */
const showPreviewTab = (tab) => {
    if (!previewFile) {
        return
    }
    const image = tab === 'image'
    previewTabText.setAttribute('aria-pressed', String(!image))
    previewTabImage.setAttribute('aria-pressed', String(image))
    if (image) {
        openImagePreview(previewFile.uploader, previewFile.name)
    } else {
        openTextPreview(previewFile.uploader, previewFile.name)
    }
}

/**
 * Open one file in the preview dialog.
 *
 * A TextImage starts on the text view and keeps the Text/Image tabs visible;
 * every other kind has a single view.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} type - Content kind
 * @returns {Promise<void>}
 */
export const openPreview = async (uploader, name, type) => {
    previewFocus = document.activeElement
    previewFile = { uploader, name, type }

    // A newly opened file starts at 100%; switching tabs keeps the zoom.
    resetZoom()
    previewName.textContent = name
    document.documentElement.classList.add('preview-open')
    preview.hidden = false
    previewClose.focus()

    previewTabs.hidden = type !== 'TextImage'
    if (type === 'TextImage') {
        showPreviewTab('text')
        return
    }
    if (type === 'Image') {
        openImagePreview(uploader, name)
        return
    }
    await openTextPreview(uploader, name)
}

/**
 * Leave the preview and put focus back where it was.
 */
export const closePreview = () => {
    preview.hidden = true
    previewFile = null
    document.documentElement.classList.remove('preview-open')
    if (previewFocus && typeof previewFocus.focus === 'function') {
        previewFocus.focus()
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

/**
 * Wire the dialog's own controls and keyboard shortcuts.
 */
export const initPreview = () => {
    previewTabText.addEventListener('click', () => showPreviewTab('text'))
    previewTabImage.addEventListener('click', () => showPreviewTab('image'))
    previewClose.addEventListener('click', closePreview)

    document.addEventListener('keydown', (event) => {
        if (preview.hidden) {
            return
        }
        if (event.key === 'Escape') {
            closePreview()
            return
        }
        if (!previewStage.hidden && handleZoomKey(event)) {
            return
        }
        if (event.key.toLowerCase() === 'a' && (event.ctrlKey || event.metaKey) && !event.altKey) {
            // Select the file text only, not the page behind the preview.
            if (previewBody.hidden) {
                return
            }
            event.preventDefault()
            const range = document.createRange()
            range.selectNodeContents(previewBody)
            const selection = window.getSelection()
            selection.removeAllRanges()
            selection.addRange(range)
        }
    })
}
