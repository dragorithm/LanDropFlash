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

/*
 * Keyboard shortcuts for the AudioImage and Multimedia previews. The caller
 * passes a getter for whichever media element the preview is controlling, so
 * this module owns the key state but not the preview state.
 */

const VOLUME_STEP = 0.05
const SEEK_STEP_SECONDS = 3
const HOLD_DELAY_MS = 350
const HOLD_RATE = 3

/**
 * Build the key handlers for one preview.
 *
 * Space toggles play/pause. Up and Down change the volume by 5%, and Left
 * seeks back 3 seconds. Right only seeks on a short press, handled by
 * `handleKeyUp`; holding it waits for the hold delay and then switches to 3x
 * playback. Keys typed into a form control are left alone.
 *
 * Space is intercepted here instead of globally: it only needs to replace a
 * focused button's native activation where it would otherwise fight the
 * play/pause shortcut.
 *
 * @param {() => HTMLMediaElement|null} getMedia - Current media element
 * @returns {{handleKeyDown: (event: KeyboardEvent) => boolean, handleKeyUp: (event: KeyboardEvent) => boolean, cancel: () => void}}
 */
export const createMediaKeys = (getMedia) => {
    let holdTimer = null
    let holdRate = 1
    let holding = false

    /**
     * Seek relative to the current position, clamped to the media duration.
     *
     * @param {HTMLMediaElement} media - Element to seek
     * @param {number} seconds - Offset in seconds
     */
    const seekBy = (media, seconds) => {
        const duration = Number.isFinite(media.duration) ? media.duration : Infinity
        media.currentTime = Math.min(duration, Math.max(0, media.currentTime + seconds))
    }

    /**
     * Cancel a pending or active Right-arrow hold without seeking.
     *
     * Used when the dialog closes or the window loses focus, where a short
     * press must not turn into a seek.
     */
    const cancel = () => {
        if (holdTimer !== null) {
            clearTimeout(holdTimer)
            holdTimer = null
        }
        if (!holding) {
            return
        }
        const media = getMedia()
        if (media) {
            media.playbackRate = holdRate
        }
        holding = false
        holdRate = 1
    }

    /**
     * Handle a media keydown.
     *
     * @param {KeyboardEvent} event - Keydown event
     * @returns {boolean} True when the key was consumed
     */
    const handleKeyDown = (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) {
            return false
        }
        if (event.target instanceof HTMLElement) {
            if (event.target.closest('input, textarea, select') || event.target.isContentEditable) {
                return false
            }
        }
        const media = getMedia()
        if (!media) {
            return false
        }

        if (event.key === ' ') {
            event.preventDefault()
            if (media.paused) {
                if (media.ended) {
                    media.currentTime = 0
                }
                media.play().catch(() => {})
            } else {
                media.pause()
            }
            return true
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            const delta = event.key === 'ArrowUp' ? VOLUME_STEP : -VOLUME_STEP
            media.volume = Math.min(1, Math.max(0, Math.round((media.volume + delta) * 100) / 100))
            return true
        }
        if (event.key === 'ArrowLeft') {
            event.preventDefault()
            cancel()
            seekBy(media, -SEEK_STEP_SECONDS)
            return true
        }
        if (event.key === 'ArrowRight') {
            event.preventDefault()
            if (event.repeat) {
                return true
            }
            holdTimer = setTimeout(() => {
                holdTimer = null
                const held = getMedia()
                if (!held) {
                    return
                }
                holdRate = held.playbackRate
                held.playbackRate = HOLD_RATE
                holding = true
                if (held.paused) {
                    held.play().catch(() => {})
                }
            }, HOLD_DELAY_MS)
            return true
        }
        return false
    }

    /**
     * Finish a Right-arrow press.
     *
     * A release before the hold delay seeks forward 3 seconds. A longer hold
     * has already switched to 3x playback, so releasing only restores the old
     * rate and never seeks.
     *
     * @param {KeyboardEvent} event - Keyup event
     * @returns {boolean} True when the key was consumed
     */
    const handleKeyUp = (event) => {
        if (event.key !== 'ArrowRight') {
            return false
        }
        if (holdTimer !== null) {
            clearTimeout(holdTimer)
            holdTimer = null
            const media = getMedia()
            if (media) {
                seekBy(media, SEEK_STEP_SECONDS)
                // A forward seek while paused resumes playback.
                if (media.paused) {
                    media.play().catch(() => {})
                }
            }
            return true
        }
        if (holding) {
            cancel()
            return true
        }
        return false
    }

    return { handleKeyDown, handleKeyUp, cancel }
}
