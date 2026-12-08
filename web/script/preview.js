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

import { fetchText, downloadUrl, coverUrl } from './api.js'
import { createAudioPlayer, disposeAudioPlayer, releaseAudioPlayer } from './audio.js'
import { handleZoomKey, paintZoom, resetZoom } from './zoom.js'

/*
 * Preview dialog: the text/code view, the image/cover view, the audio player
 * in the bar, the Text/Image tabs, the keyboard shortcuts and focus return.
 */

const preview = document.getElementById('preview')
const previewName = document.getElementById('preview-name')
const previewBody = document.getElementById('preview-body')
const previewStage = document.getElementById('preview-stage')
const previewImage = document.getElementById('preview-image')
const previewPlayerSlot = document.getElementById('preview-player')
const previewTabs = document.getElementById('preview-tabs')
const previewTabText = document.getElementById('preview-tab-text')
const previewTabImage = document.getElementById('preview-tab-image')
const zoomControls = document.getElementById('zoom-controls')
const previewClose = document.getElementById('preview-close')

let previewFocus = null
let previewFile = null
let previewPlayer = null
let previewInlinePlayer = null

/**
 * Find the inline player for a stored audio file.
 *
 * The AudioImage preview borrows that player's audio element so playback,
 * position and pause state stay the same before, during and after the preview.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @returns {HTMLDivElement|null}
 */
const findInlinePlayer = (uploader, name, date) => {
    for (const player of document.querySelectorAll('.audio-player')) {
        if (player.closest('#preview-player')) {
            continue
        }
        if (player.dataset.uploader === uploader
            && player.dataset.name === name
            && player.dataset.date === String(date)) {
            return player
        }
    }
    return null
}

/**
 * Show a stored image in the preview dialog.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} [source] - Image URL; defaults to the download URL
 */
const openImagePreview = (uploader, name, source = downloadUrl(uploader, name)) => {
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
    previewImage.src = source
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
 * Show an AudioImage: the cover fills the stage and the player sits in the bar.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 */
const openAudioImagePreview = (uploader, name) => {
    if (!previewFile) {
        return
    }
    const inlinePlayer = findInlinePlayer(uploader, name, previewFile.date)
    const sharedAudio = inlinePlayer ? inlinePlayer.querySelector('audio') : null
    const wasPlaying = sharedAudio ? !sharedAudio.paused : false
    previewInlinePlayer = sharedAudio ? inlinePlayer : null
    if (!previewPlayer) {
        previewPlayer = createAudioPlayer(
            uploader,
            name,
            previewFile.date,
            sharedAudio || undefined,
        )
        previewPlayerSlot.replaceChildren(previewPlayer)
    }
    previewPlayerSlot.hidden = false
    if (sharedAudio && wasPlaying) {
        // Moving a media element between parents can pause it in some browsers.
        sharedAudio.play().catch(() => {})
    }
    openImagePreview(uploader, name, coverUrl(uploader, name))
}

/**
 * Stop and remove the audio player owned by the preview.
 *
 * When the preview borrowed the inline player's audio element, that element
 * is handed back and keeps playing; otherwise it is stopped and discarded.
 */
const disposePreviewPlayer = () => {
    if (previewPlayer) {
        const audio = previewPlayer.querySelector('audio')
        if (audio && previewInlinePlayer && previewInlinePlayer.isConnected) {
            const wasPlaying = !audio.paused
            releaseAudioPlayer(previewPlayer)
            previewInlinePlayer.append(audio)
            if (wasPlaying) {
                audio.play().catch(() => {})
            }
        } else if (audio) {
            disposeAudioPlayer(previewPlayer)
        } else {
            releaseAudioPlayer(previewPlayer)
        }
        previewPlayer = null
        previewInlinePlayer = null
        previewPlayerSlot.replaceChildren()
    }
    previewPlayerSlot.hidden = true
    previewInlinePlayer = null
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
 * @param {string} [date] - Upload date, used by the audio player
 * @returns {Promise<void>}
 */
export const openPreview = async (uploader, name, type, date) => {
    previewFocus = document.activeElement
    disposePreviewPlayer()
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

    if (type === 'TextImage') {
        showPreviewTab('text')
        return
    }
    if (type === 'AudioImage') {
        openAudioImagePreview(uploader, name)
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
    disposePreviewPlayer()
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
