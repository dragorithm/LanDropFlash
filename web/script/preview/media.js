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

import { createAudioPlayer, createVideoPlayer, disposeMediaPlayer, releaseMediaPlayer } from '../player.js'
import { createMediaKeys } from './keys.js'
import { previewPlayerSlot, previewStage, previewVideoTemplate, showError, zoomControls } from './regions.js'

/*
 * Media views: the transport controls in the bar, shared by the AudioImage
 * and Multimedia previews. Both borrow the row's own media element so
 * playback position and pause state survive opening and closing the dialog.
 */

let previewPlayer = null
let previewInlinePlayer = null
let previewVideo = previewVideoTemplate
let previewVideoPlayer = null
let previewVideoOwner = null

/**
 * The media element the preview currently controls, if any.
 *
 * @returns {HTMLMediaElement|null}
 */
const currentMedia = () => {
    if (previewVideoPlayer) {
        return previewVideo
    }
    return previewPlayer ? previewPlayer.querySelector('audio') : null
}

const mediaKeys = createMediaKeys(currentMedia)

export const handleMediaKey = mediaKeys.handleKeyDown
export const handleMediaKeyUp = mediaKeys.handleKeyUp
export const cancelMediaHold = mediaKeys.cancel

/**
 * Find the inline player for a stored media file.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @returns {HTMLDivElement|null}
 */
const findInlinePlayer = (uploader, name, date) => {
    for (const player of document.querySelectorAll('.media-player')) {
        if (player.closest('#preview-player')) {
            continue
        }
        if (player.dataset.uploader === uploader && player.dataset.name === name && player.dataset.date === String(date)) {
            return player
        }
    }
    return null
}

/**
 * Put the AudioImage player in the bar and borrow the row's audio element.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 */
export const openAudioPreview = (uploader, name, date) => {
    const inlinePlayer = findInlinePlayer(uploader, name, date)
    const sharedAudio = inlinePlayer ? inlinePlayer.querySelector('audio') : null
    const wasPlaying = sharedAudio ? !sharedAudio.paused : false
    previewInlinePlayer = sharedAudio ? inlinePlayer : null
    previewPlayer = createAudioPlayer(uploader, name, date, sharedAudio || undefined)
    previewPlayerSlot.replaceChildren(previewPlayer)
    previewPlayerSlot.hidden = false
    if (sharedAudio && wasPlaying) {
        // Moving a media element between parents can pause it in some browsers.
        sharedAudio.play().catch(() => {})
    }
}

/**
 * Show the Multimedia video in the stage and borrow the row's video element.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 */
export const openVideoPreview = (uploader, name, date) => {
    previewStage.hidden = false
    previewStage.classList.add('video')
    zoomControls.hidden = true

    const inlinePlayer = findInlinePlayer(uploader, name, date)
    const inlineVideo = inlinePlayer ? inlinePlayer.querySelector('video') : null
    const wasPlaying = inlineVideo ? !inlineVideo.paused : false
    previewVideo = inlineVideo || previewVideoTemplate
    previewVideoOwner = inlineVideo ? inlinePlayer : null
    if (previewVideoOwner) {
        previewVideo.classList.add('preview-video')
        previewStage.append(previewVideo)
    }
    previewVideo.hidden = false
    previewVideo.onerror = () => showError('The video could not be opened.')
    previewVideoPlayer = createVideoPlayer(uploader, name, date, previewVideo)
    previewPlayerSlot.replaceChildren(previewVideoPlayer)
    previewPlayerSlot.hidden = false
    if (wasPlaying) {
        // Moving a media element between parents can pause it in some browsers.
        previewVideo.play().catch(() => {})
    }
}

/**
 * Release the audio player owned by the preview.
 *
 * A borrowed audio element is handed back to its row and keeps playing.
 */
const disposePreviewAudio = () => {
    if (previewPlayer) {
        const audio = previewPlayer.querySelector('audio')
        if (audio && previewInlinePlayer && previewInlinePlayer.isConnected) {
            const wasPlaying = !audio.paused
            releaseMediaPlayer(previewPlayer)
            previewInlinePlayer.append(audio)
            if (wasPlaying) {
                audio.play().catch(() => {})
            }
        } else if (audio) {
            disposeMediaPlayer(previewPlayer)
        } else {
            releaseMediaPlayer(previewPlayer)
        }
        previewPlayer = null
        previewInlinePlayer = null
        previewPlayerSlot.replaceChildren()
    }
    previewPlayerSlot.hidden = true
    previewInlinePlayer = null
}

/**
 * Release the preview video.
 *
 * A borrowed inline video is handed back to its row and keeps playing; a
 * video owned by the preview is stopped and discarded instead.
 */
const disposePreviewVideo = () => {
    if (previewVideoPlayer) {
        releaseMediaPlayer(previewVideoPlayer)
        previewVideoPlayer.remove()
        previewVideoPlayer = null
    }

    const video = previewVideo
    const owner = previewVideoOwner
    video.onerror = null
    if (owner) {
        video.classList.remove('preview-video')
        if (owner.isConnected) {
            const wasPlaying = !video.paused
            owner.append(video)
            if (wasPlaying) {
                video.play().catch(() => {})
            }
        } else {
            video.pause()
            video.removeAttribute('src')
            video.load()
            video.hidden = true
        }
        previewVideo = previewVideoTemplate
        previewVideoOwner = null
    } else {
        video.pause()
        video.removeAttribute('src')
        video.load()
        video.hidden = true
    }

    previewStage.classList.remove('video')
    if (!previewPlayerSlot.querySelector('.media-player')) {
        previewPlayerSlot.hidden = true
    }
}

/**
 * Release every media element held by the preview.
 */
export const disposeMedia = () => {
    cancelMediaHold()
    disposePreviewAudio()
    disposePreviewVideo()
}
