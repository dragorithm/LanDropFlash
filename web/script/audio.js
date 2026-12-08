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
 * Audio player used inline for Audio and AudioImage rows and inside the
 * preview dialog. Inline players are reused between list redraws, so playback
 * continues while the list is refreshed.
 */

/*
 * Audio elements can be shared by an inline player and the preview player.
 * This keeps the listeners owned by each control surface so the preview can
 * hand the element back without leaving callbacks on detached controls.
 */
const audioListeners = new WeakMap()

/**
 * Stable key for a stored file's player across redraws.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date from the file summary
 * @returns {string}
 */
const audioKey = (uploader, name, date) => `${uploader}\u0000${name}\u0000${date}`

/**
 * Render the placeholder that attachAudioPlayers turns into a player.
 *
 * @param {object} file - File summary
 * @param {string} uploader - Uploader name
 * @returns {string} Slot HTML, or an empty string for other kinds
 */
const audioSlot = (file, uploader) => {
    if (file.type !== 'Audio' && file.type !== 'AudioImage') {
        return ''
    }
    return `<div class="audio-slot" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}"></div>`
}

/**
 * Create a player for one audio file.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @param {HTMLAudioElement} [audio] - Existing audio element to share
 * @returns {HTMLDivElement} Player element
 */
const createAudioPlayer = (uploader, name, date, audio = document.createElement('audio')) => {
    const player = document.createElement('div')
    player.className = 'audio-player'
    player.dataset.uploader = uploader
    player.dataset.name = name
    player.dataset.date = date

    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.textContent = 'Play'
    toggle.setAttribute('aria-label', `Play ${name}`)

    const current = document.createElement('input')
    current.type = 'text'
    current.className = 'audio-current'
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
    durationLabel.className = 'audio-duration'
    durationLabel.textContent = '0:00'

    if (!audio.getAttribute('src')) {
        audio.preload = 'metadata'
        audio.src = downloadUrl(uploader, name)
    }

    let duration = 0

    const paintTime = () => {
        const percent = duration > 0 ? (audio.currentTime / duration) * 100 : 0
        seek.style.setProperty('--seek', `${percent}%`)
        if (duration > 0) {
            seek.value = String(Math.round(percent * 10))
        }
        if (document.activeElement !== current) {
            current.value = formatClock(audio.currentTime)
        }
        durationLabel.textContent = formatClock(duration)
    }

    const listeners = new AbortController()
    const { signal } = listeners

    audio.addEventListener(
        'loadedmetadata',
        () => {
            duration = Number.isFinite(audio.duration) ? audio.duration : 0
            seek.disabled = duration <= 0
            paintTime()
        },
        { signal },
    )
    audio.addEventListener(
        'timeupdate',
        () => {
            paintTime()
        },
        { signal },
    )
    audio.addEventListener(
        'play',
        () => {
            toggle.textContent = 'Pause'
            toggle.setAttribute('aria-label', `Pause ${name}`)
        },
        { signal },
    )
    audio.addEventListener(
        'pause',
        () => {
            toggle.textContent = 'Play'
            toggle.setAttribute('aria-label', `Play ${name}`)
        },
        { signal },
    )
    audio.addEventListener(
        'ended',
        () => {
            toggle.textContent = 'Play'
            toggle.setAttribute('aria-label', `Play ${name}`)
            paintTime()
        },
        { signal },
    )
    audio.addEventListener(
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
        if (audio.paused) {
            if (audio.ended) {
                audio.currentTime = 0
            }
            audio.play().catch(() => {
                durationLabel.textContent = 'Cannot play'
            })
        } else {
            audio.pause()
        }
    })
    seek.addEventListener('input', () => {
        if (duration > 0) {
            audio.currentTime = (Number(seek.value) / 1000) * duration
            paintTime()
        }
    })

    /**
     * Jump to the time typed into the current-time field.
     */
    const commitCurrent = () => {
        const seconds = parseClock(current.value)
        if (seconds === null || duration <= 0) {
            current.value = formatClock(audio.currentTime)
            return
        }
        audio.currentTime = Math.min(seconds, duration)
        paintTime()
    }

    current.addEventListener('focus', () => current.select())
    current.addEventListener('change', commitCurrent)
    current.addEventListener('blur', () => {
        if (!current.disabled) {
            current.value = formatClock(audio.currentTime)
        }
    })
    current.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault()
            commitCurrent()
            current.blur()
        } else if (event.key === 'Escape') {
            current.value = formatClock(audio.currentTime)
            current.blur()
        }
    })

    audioListeners.set(player, listeners)

    if (audio.readyState >= 1) {
        duration = Number.isFinite(audio.duration) ? audio.duration : 0
        seek.disabled = duration <= 0
        toggle.textContent = audio.paused ? 'Play' : 'Pause'
        toggle.setAttribute('aria-label', `${audio.paused ? 'Play' : 'Pause'} ${name}`)
        paintTime()
    }

    player.append(toggle, current, seek, durationLabel, audio)
    return player
}

/**
 * Remove the listeners a player added to its audio element.
 *
 * A preview player shares the inline player's audio element; releasing the
 * preview's listeners lets the inline controls keep the element without the
 * detached preview controls listening in.
 *
 * @param {HTMLDivElement} player - Player whose listeners should be removed
 */
const releaseAudioPlayer = (player) => {
    const listeners = audioListeners.get(player)
    if (!listeners) {
        return
    }
    listeners.abort()
    audioListeners.delete(player)
}

/**
 * Stop a player that is no longer needed.
 *
 * @param {HTMLDivElement} player - Removed player
 */
const disposeAudioPlayer = (player) => {
    releaseAudioPlayer(player)
    const audio = player.querySelector('audio')
    if (!audio) {
        return
    }
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
}

/**
 * Replace slots with players, reusing elements for files still in the list.
 *
 * @param {HTMLElement} list - File list that owns the slots
 * @param {Map<string, HTMLDivElement>} existing - Players from the previous draw
 */
const attachAudioPlayers = (list, existing) => {
    const used = new Set()
    for (const slot of list.querySelectorAll('.audio-slot')) {
        const key = audioKey(slot.dataset.uploader, slot.dataset.name, slot.dataset.date)
        let player = existing.get(key)
        if (player) {
            used.add(key)
        } else {
            player = createAudioPlayer(slot.dataset.uploader, slot.dataset.name, slot.dataset.date)
        }
        slot.replaceWith(player)
    }
    for (const [key, player] of existing) {
        if (!used.has(key)) {
            disposeAudioPlayer(player)
        }
    }
}

export { audioSlot, audioKey, attachAudioPlayers, createAudioPlayer, disposeAudioPlayer, releaseAudioPlayer }
