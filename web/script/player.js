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

import { downloadUrl } from './api.js'
import { escapeHtml, formatClock, parseClock } from './helpers.js'

/*
 * Transport controls shared by the inline audio and video players, the
 * AudioImage preview and the Multimedia preview. Inline players are reused
 * between list redraws, so playback continues while the list is refreshed.
 */

/*
 * Media elements can be shared by an inline player and the preview player.
 * This keeps the listeners owned by each control surface so the preview can
 * hand the element back without leaving callbacks on detached controls.
 */
const playerListeners = new WeakMap()

/**
 * Stable key for a stored file's player across redraws.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date from the file summary
 * @returns {string}
 */
const mediaKey = (uploader, name, date) => `${uploader}\u0000${name}\u0000${date}`

/**
 * Render the placeholder that attachMediaPlayers turns into a player.
 *
 * @param {object} file - File summary
 * @param {string} uploader - Uploader name
 * @returns {string} Slot HTML, or an empty string for other kinds
 */
const mediaSlot = (file, uploader) => {
    if (file.type !== 'Audio' && file.type !== 'AudioImage' && file.type !== 'Multimedia') {
        return ''
    }
    const kind = file.type === 'Multimedia' ? ' data-kind="video"' : ''
    return `<div class="media-slot" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}"${kind}></div>`
}

/**
 * Create transport controls for one media element.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @param {HTMLMediaElement} media - Audio or video element to control
 * @param {boolean} ownsMedia - Whether the player element should contain the media
 * @returns {HTMLDivElement} Player element
 */
const createMediaPlayer = (uploader, name, date, media, ownsMedia) => {
    const player = document.createElement('div')
    player.className = 'media-player'
    player.dataset.uploader = uploader
    player.dataset.name = name
    player.dataset.date = date

    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.textContent = 'Play'
    toggle.setAttribute('aria-label', `Play ${name}`)

    const current = document.createElement('input')
    current.type = 'text'
    current.className = 'media-current'
    current.value = '0:00'
    current.spellcheck = false
    current.autocomplete = 'off'
    current.setAttribute('aria-label', `Current time for ${name}`)

    const seek = document.createElement('input')
    seek.type = 'range'
    seek.min = '0'
    seek.max = '1000'
    seek.step = '1'
    seek.value = '0'
    seek.disabled = true
    seek.setAttribute('aria-label', `Seek ${name}`)

    const durationLabel = document.createElement('span')
    durationLabel.className = 'media-duration'
    durationLabel.textContent = '0:00'

    if (!media.getAttribute('src')) {
        media.preload = 'metadata'
        media.src = downloadUrl(uploader, name)
    }

    let duration = 0

    const paintTime = () => {
        const percent = duration > 0 ? (media.currentTime / duration) * 100 : 0
        seek.style.setProperty('--seek', `${percent}%`)
        if (duration > 0) {
            seek.value = String(Math.round(percent * 10))
        }
        if (document.activeElement !== current) {
            current.value = formatClock(media.currentTime)
        }
        durationLabel.textContent = formatClock(duration)
    }

    const listeners = new AbortController()
    const { signal } = listeners

    media.addEventListener(
        'loadedmetadata',
        () => {
            duration = Number.isFinite(media.duration) ? media.duration : 0
            seek.disabled = duration <= 0
            paintTime()
        },
        { signal },
    )
    media.addEventListener(
        'timeupdate',
        () => {
            paintTime()
        },
        { signal },
    )
    media.addEventListener(
        'play',
        () => {
            toggle.textContent = 'Pause'
            toggle.setAttribute('aria-label', `Pause ${name}`)
        },
        { signal },
    )
    media.addEventListener(
        'pause',
        () => {
            toggle.textContent = 'Play'
            toggle.setAttribute('aria-label', `Play ${name}`)
        },
        { signal },
    )
    media.addEventListener(
        'ended',
        () => {
            toggle.textContent = 'Play'
            toggle.setAttribute('aria-label', `Play ${name}`)
            paintTime()
        },
        { signal },
    )
    media.addEventListener(
        'error',
        () => {
            toggle.disabled = true
            seek.disabled = true
            current.disabled = true
            durationLabel.textContent = 'Cannot play'
        },
        { signal },
    )

    toggle.addEventListener('click', () => {
        if (media.paused) {
            if (media.ended) {
                media.currentTime = 0
            }
            media.play().catch(() => {
                durationLabel.textContent = 'Cannot play'
            })
        } else {
            media.pause()
        }
    })
    seek.addEventListener('input', () => {
        if (duration > 0) {
            media.currentTime = (Number(seek.value) / 1000) * duration
            paintTime()
        }
    })

    /**
     * Jump to the time typed into the current-time field.
     */
    const commitCurrent = () => {
        const seconds = parseClock(current.value)
        if (seconds === null || duration <= 0) {
            current.value = formatClock(media.currentTime)
            return
        }
        media.currentTime = Math.min(seconds, duration)
        paintTime()
    }

    current.addEventListener('focus', () => current.select())
    current.addEventListener('change', commitCurrent)
    current.addEventListener('blur', () => {
        if (!current.disabled) {
            current.value = formatClock(media.currentTime)
        }
    })
    current.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault()
            commitCurrent()
            current.blur()
        } else if (event.key === 'Escape') {
            current.value = formatClock(media.currentTime)
            current.blur()
        }
    })

    playerListeners.set(player, listeners)

    if (media.readyState >= 1) {
        duration = Number.isFinite(media.duration) ? media.duration : 0
        seek.disabled = duration <= 0
        toggle.textContent = media.paused ? 'Play' : 'Pause'
        toggle.setAttribute('aria-label', `${media.paused ? 'Play' : 'Pause'} ${name}`)
        paintTime()
    }

    const controls = document.createElement('div')
    controls.className = 'media-controls'
    controls.append(toggle, current, seek, durationLabel)

    player.append(controls)
    if (ownsMedia) {
        player.append(media)
    }
    return player
}

/**
 * Create the inline player for an audio or AudioImage row.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @param {HTMLAudioElement} [audio] - Existing audio element to share
 * @returns {HTMLDivElement} Player element
 */
const createAudioPlayer = (uploader, name, date, audio = document.createElement('audio')) =>
    createMediaPlayer(uploader, name, date, audio, true)

/**
 * Create the home-page player for a Multimedia row.
 *
 * The video element is kept hidden by CSS. It still plays the file in place
 * and is the element the preview borrows when it opens.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @returns {HTMLDivElement} Player element
 */
const createInlineVideoPlayer = (uploader, name, date) => {
    const video = document.createElement('video')
    video.setAttribute('playsinline', '')
    return createMediaPlayer(uploader, name, date, video, true)
}

/**
 * Create the preview bar controls for a video element.
 *
 * The video itself stays in the stage; only the transport controls are
 * appended to the returned player.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @param {HTMLVideoElement} video - Video element to control
 * @returns {HTMLDivElement} Player element
 */
const createVideoPlayer = (uploader, name, date, video) => createMediaPlayer(uploader, name, date, video, false)

/**
 * Remove the listeners a player added to its media element.
 *
 * A preview player may share another player's media element; releasing the
 * detached controls' listeners lets the remaining controls keep the element
 * without ghost callbacks.
 *
 * @param {HTMLDivElement} player - Player whose listeners should be removed
 */
const releaseMediaPlayer = (player) => {
    const listeners = playerListeners.get(player)
    if (!listeners) {
        return
    }
    listeners.abort()
    playerListeners.delete(player)
}

/**
 * Stop a player that is no longer needed.
 *
 * @param {HTMLDivElement} player - Removed player
 */
const disposeMediaPlayer = (player) => {
    releaseMediaPlayer(player)
    const media = player.querySelector('audio, video')
    if (!media) {
        return
    }
    media.pause()
    media.removeAttribute('src')
    media.load()
}

/**
 * Replace slots with players, reusing elements for files still in the list.
 *
 * @param {HTMLElement} list - File list that owns the slots
 * @param {Map<string, HTMLDivElement>} existing - Players from the previous draw
 */
const attachMediaPlayers = (list, existing) => {
    const used = new Set()
    for (const slot of list.querySelectorAll('.media-slot')) {
        const key = mediaKey(slot.dataset.uploader, slot.dataset.name, slot.dataset.date)
        let player = existing.get(key)
        if (player) {
            used.add(key)
        } else if (slot.dataset.kind === 'video') {
            player = createInlineVideoPlayer(slot.dataset.uploader, slot.dataset.name, slot.dataset.date)
        } else {
            player = createAudioPlayer(slot.dataset.uploader, slot.dataset.name, slot.dataset.date)
        }
        slot.replaceWith(player)
    }
    for (const [key, player] of existing) {
        if (!used.has(key)) {
            disposeMediaPlayer(player)
        }
    }
}

export { mediaSlot, mediaKey, attachMediaPlayers, createAudioPlayer, createVideoPlayer, disposeMediaPlayer, releaseMediaPlayer }
