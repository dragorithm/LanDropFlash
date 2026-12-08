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
 * Shared formatting and DOM status helpers used by the other front-end
 * modules. Nothing here depends on another module.
 */

const status = document.getElementById('status')
const uploaderInput = document.querySelector('header input[type="text"]')

/**
 * Uploader name currently entered in the top bar.
 *
 * @returns {string} Trimmed name, or `anonymous` when the field is blank
 */
const currentUploader = () => uploaderInput.value.trim() || 'anonymous'

/**
 * Escape a string for safe interpolation into HTML.
 *
 * Uploader and file names are user supplied, so they must never be
 * inserted into the template unescaped.
 *
 * @param {string} value - Raw text
 * @returns {string} Escaped text
 */
const escapeHtml = (value) => {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/**
 * Show a short message below the list, or hide it when the text is empty.
 *
 * @param {string} text - Message to display
 */
const setStatus = (text) => {
    status.textContent = text
    status.hidden = !text
}

/**
 * Render a byte count the way `ls -lh` does: whole bytes below 1 KiB,
 * otherwise one decimal and a 1024-based unit.
 *
 * @param {number|undefined} bytes - Size in bytes, or undefined while unknown
 * @returns {string} Human-readable size, or an em dash when not known yet
 */
const formatSize = (bytes) => {
    if (bytes === undefined) {
        return '\u2014'
    }
    const units = ['B', 'K', 'M', 'G', 'T']
    let value = bytes
    let unit = 0
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024
        unit += 1
    }
    return unit === 0 ? `${value}${units[unit]}` : `${value.toFixed(1)}${units[unit]}`
}

/**
 * Shorten a digest for display.
 *
 * @param {string|undefined} hash - Full digest, or undefined while unknown
 * @returns {string} The first ten characters, or an em dash
 */
const shortHash = (hash) => {
    return hash === undefined ? '\u2014' : hash.slice(0, 10)
}

/**
 * Format a timestamp in the visitor's own time zone and locale.
 *
 * @param {number} timestamp - Unix timestamp in milliseconds
 * @returns {string} Local date and time, e.g. "11月29日 22:12"
 */
const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/**
 * Format a media time as m:ss or h:mm:ss.
 *
 * @param {number} seconds - Time in seconds
 * @returns {string} Clock text
 */
const formatClock = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
        return '0:00'
    }
    const total = Math.floor(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
    const secs = String(total % 60).padStart(2, '0')
    if (hours > 0) {
        return `${String(hours).padStart(2, '0')}:${minutes}:${secs}`
    }
    return `${minutes}:${secs}`
}

/**
 * Parse a clock value such as 1:23, 1:02:03 or 83 into seconds.
 *
 * @param {string} text - User text
 * @returns {number|null} Seconds, or null when the text is not a time
 */
const parseClock = (text) => {
    const parts = text.trim().split(':')
    if (parts.length > 3 || parts.some((part) => part.trim() === '')) {
        return null
    }
    const values = parts.map(Number)
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
        return null
    }
    return values.reduce((total, value) => total * 60 + value, 0)
}

export { currentUploader, escapeHtml, setStatus, formatSize, shortHash, formatDate, formatClock, parseClock }
