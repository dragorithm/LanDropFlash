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

import { coverUrl } from './api.js'
import { currentUploader } from './helpers.js'
import { handleZoomKey, resetZoom } from './zoom.js'
import { previewBody, previewStage, resetView, zoomControls } from './preview/regions.js'
import { openImagePreview } from './preview/image.js'
import { cancelMediaHold, disposeMedia, handleMediaKey, handleMediaKeyUp, openAudioPreview, openVideoPreview } from './preview/media.js'
import { getPreviewText, openTextPreview } from './preview/text.js'
import { openEditor } from './editor.js'

/*
 * Preview dialog shell: the bar, the Text/Image tabs, the keyboard shortcuts,
 * focus return and the dispatch into the text, image and media views.
 */

const preview = document.getElementById('preview')
const previewName = document.getElementById('preview-name')
const previewTabs = document.getElementById('preview-tabs')
const previewTabText = document.getElementById('preview-tab-text')
const previewTabImage = document.getElementById('preview-tab-image')
const previewFullscreenButton = document.getElementById('preview-fullscreen')
const previewEditorButton = document.getElementById('preview-editor')
const previewClose = document.getElementById('preview-close')

/*
 * Viewport fullscreen: the dialog already covers the page, so this only
 * removes the stage padding and lets the bar slide away. Browser tabs and the
 * address bar stay visible; no fullscreen API is involved.
 */
const FULLSCREEN_TYPES = new Set(['Image', 'AudioImage', 'Multimedia'])
const TOP_REVEAL_PX = 72

let previewFocus = null
let previewFile = null
let previewFullscreen = false

/**
 * Enter or leave viewport fullscreen.
 *
 * @param {boolean} enabled - Whether the stage should fill the viewport
 */
const setFullscreen = (enabled) => {
    previewFullscreen = enabled
    preview.classList.toggle('fullscreen', enabled)
    preview.classList.toggle('bar-visible', enabled)
    previewFullscreenButton.setAttribute('aria-pressed', String(enabled))
    previewFullscreenButton.textContent = enabled ? 'Exit fullscreen' : 'Fullscreen'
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
    previewTabText.setAttribute('aria-pressed', String(tab === 'text'))
    previewTabImage.setAttribute('aria-pressed', String(tab === 'image'))

    resetView()
    if (tab === 'image') {
        openImagePreview(previewFile.uploader, previewFile.name)
        return
    }
    openTextPreview(previewFile.uploader, previewFile.name)
}

/**
 * Open one file in the preview dialog.
 *
 * A TextImage starts on the text view; an AudioImage shows its cover with the
 * audio player in the bar. Every other kind has a single view.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} type - Content kind
 * @param {string} [date] - Upload date, used by the players
 * @returns {Promise<void>}
 */
export const openPreview = async (uploader, name, type, date) => {
    previewFocus = document.activeElement
    disposeMedia()
    resetView()
    previewFile = { uploader, name, type, date }

    // A newly opened file starts at 100%; switching tabs keeps the zoom.
    resetZoom()
    previewName.textContent = name
    previewName.title = name
    document.documentElement.classList.add('preview-open')
    preview.hidden = false
    previewClose.focus()

    previewTabs.hidden = type !== 'TextImage'
    previewTabText.hidden = type !== 'TextImage'
    previewTabImage.hidden = type !== 'TextImage'
    previewTabText.setAttribute('aria-pressed', 'false')
    previewTabImage.setAttribute('aria-pressed', 'false')
    previewFullscreenButton.hidden = !FULLSCREEN_TYPES.has(type)
    previewEditorButton.hidden = type !== 'Text'
    previewEditorButton.textContent = uploader === currentUploader() ? 'Edit' : 'Fork'
    previewEditorButton.disabled = true
    setFullscreen(false)

    if (type === 'TextImage') {
        showPreviewTab('text')
        return
    }
    if (type === 'AudioImage') {
        openAudioPreview(uploader, name, date)
        openImagePreview(uploader, name, coverUrl(uploader, name))
        return
    }
    if (type === 'Image') {
        openImagePreview(uploader, name)
        return
    }
    if (type === 'Multimedia') {
        openVideoPreview(uploader, name, date)
        return
    }
    await openTextPreview(uploader, name)
    previewEditorButton.disabled = getPreviewText() === null
}

/**
 * Leave the preview and put focus back where it was.
 */
export const closePreview = () => {
    preview.hidden = true
    previewFile = null
    setFullscreen(false)
    disposeMedia()
    document.documentElement.classList.remove('preview-open')
    if (previewFocus && typeof previewFocus.focus === 'function') {
        previewFocus.focus()
    }
}

/**
 * Wire the dialog's own controls and keyboard shortcuts.
 */
export const initPreview = () => {
    previewTabText.addEventListener('click', () => showPreviewTab('text'))
    previewTabImage.addEventListener('click', () => showPreviewTab('image'))
    previewClose.addEventListener('click', closePreview)
    previewFullscreenButton.addEventListener('click', () => setFullscreen(!previewFullscreen))
    previewEditorButton.addEventListener('click', () => {
        const content = getPreviewText()
        if (!previewFile || previewFile.type !== 'Text' || content === null) {
            return
        }
        const name = previewFile.name
        closePreview()
        openEditor({ name, content })
    })

    preview.addEventListener('pointermove', (event) => {
        if (previewFullscreen) {
            preview.classList.toggle('bar-visible', event.clientY <= TOP_REVEAL_PX)
        }
    })
    preview.addEventListener('pointerdown', (event) => {
        if (previewFullscreen) {
            preview.classList.toggle('bar-visible', event.clientY <= TOP_REVEAL_PX)
        }
    })
    preview.addEventListener('pointerleave', () => {
        if (previewFullscreen) {
            preview.classList.remove('bar-visible')
        }
    })
    preview.addEventListener('focusin', () => {
        if (previewFullscreen) {
            preview.classList.add('bar-visible')
        }
    })
    document.addEventListener('keyup', (event) => {
        if (previewFile && (previewFile.type === 'AudioImage' || previewFile.type === 'Multimedia')) {
            handleMediaKeyUp(event)
        }
    })
    window.addEventListener('blur', () => cancelMediaHold())

    document.addEventListener('keydown', (event) => {
        if (preview.hidden) {
            return
        }
        if (event.key === 'Escape') {
            if (previewFullscreen) {
                setFullscreen(false)
                return
            }
            closePreview()
            return
        }
        if (previewFile && (previewFile.type === 'AudioImage' || previewFile.type === 'Multimedia') && handleMediaKey(event)) {
            return
        }
        if (!previewStage.hidden && !zoomControls.hidden && handleZoomKey(event)) {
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
