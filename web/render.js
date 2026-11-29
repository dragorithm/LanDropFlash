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

const nameInput = document.querySelector('header input[type="text"]')
const themeButton = document.getElementById('theme')
const uploadButton = document.getElementById('upload')
const picker = document.getElementById('picker')
const list = document.getElementById('files')
const status = document.getElementById('status')

/*
 * Theme glyphs. Written as unicode escapes instead of literal emoji so the
 * source file stays pure ASCII and cannot be mangled by an encoding mix-up.
 */
const SUN = '\u2600\uFE0F'
const MOON = '\u{1F319}'

/**
 * Return the theme in effect.
 *
 * An explicit choice wins. Otherwise follow the browser setting, and fall
 * back to night when the browser expresses no preference.
 *
 * @returns {'day'|'night'}
 */
const currentTheme = () => {
    const chosen = document.documentElement.dataset.theme
    if (chosen) {
        return chosen
    }
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night'
}

/**
 * Show the theme that a click will switch to: a sun while the page is dark,
 * a moon while it is light.
 */
const paintThemeButton = () => {
    const night = currentTheme() === 'night'
    themeButton.textContent = night ? SUN : MOON
    themeButton.setAttribute('aria-label', night ? 'Switch to the day theme' : 'Switch to the night theme')
}

/**
 * Switch between day and night, then relabel the button.
 */
const toggleTheme = () => {
    document.documentElement.dataset.theme = currentTheme() === 'night' ? 'day' : 'night'
    paintThemeButton()
}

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
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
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
 * Redraw the whole file list from a grouped map.
 *
 * @param {Object<string, string[]>} grouped - Uploader name to file names
 */
const renderFiles = (grouped) => {
    const rows = []
    for (const [uploader, names] of Object.entries(grouped)) {
        for (const name of names) {
            rows.push(`
                <li>
                    <p>${escapeHtml(name)}</p>
                    <p>${escapeHtml(uploader)}</p>
                    <button type="button" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(name)}">Download</button>
                </li>`)
        }
    }
    list.innerHTML = rows.join('')
    setStatus('')
}

/**
 * Reload the list from the server, reporting failures in the status line.
 *
 * The server only says *that* the list changed, so the data always comes
 * from `GET /api/files`. That keeps one source of truth for the contents
 * and means a dropped stream cannot leave stale rows behind.
 */
const refreshFiles = async () => {
    try {
        renderFiles(await fetchFiles())
    } catch (error) {
        setStatus(error.message)
    }
}

/**
 * Send the chosen file. The list refreshes when the server announces the
 * change over the event stream, so no reload happens here.
 *
 * @param {Event} event - Change event from the file picker
 */
const onFileChosen = async (event) => {
    const [file] = event.target.files
    picker.value = ''
    if (!file) {
        return
    }

    setStatus('uploading…')
    try {
        await uploadFile(file, nameInput.value.trim() || 'anonymous')
        setStatus('')
    } catch (error) {
        setStatus(error.message)
    }
}

themeButton.addEventListener('click', toggleTheme)
uploadButton.addEventListener('click', () => picker.click())
picker.addEventListener('change', onFileChosen)

paintThemeButton()

list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-name]')
    if (!button) {
        return
    }
    const { uploader, name } = button.dataset
    window.location.assign(downloadUrl(uploader, name))
})

const stream = new EventSource('/api/events')

// Fires on the first connection and again after every automatic
// reconnect, which catches up on any change missed while disconnected.
stream.onopen = refreshFiles
stream.addEventListener('files', refreshFiles)
