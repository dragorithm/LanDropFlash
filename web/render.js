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
const uploads = document.getElementById('uploads')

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
 * Redraw the whole file list from a grouped map.
 *
 * @param {Object<string, Array<object>>} grouped - Uploader name to file summaries
 */
const renderFiles = (grouped) => {
    const rows = []
    for (const [uploader, files] of Object.entries(grouped)) {
        for (const file of files) {
            rows.push(`
                <li>
                    <div class="row">
                        <span class="type">file</span>
                        <span class="size">${formatSize(file.size)}</span>
                        <span class="owner">${escapeHtml(uploader)}</span>
                        <time class="date" datetime="${new Date(file.date).toISOString()}">${formatDate(file.date)}</time>
                        <a class="name" href="${escapeHtml(downloadUrl(uploader, file.name))}">${escapeHtml(file.name)}</a>
                        <button type="button" class="delete" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}">Delete</button>
                    </div>
                    <p class="hash"${file.hash === undefined ? '' : ` title="${escapeHtml(file.hash)}"`}>${escapeHtml(shortHash(file.hash))}</p>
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
/**
 * Upload one file and show its own progress row until it finishes.
 *
 * @param {File} file - File to send
 * @param {string} uploader - Uploader name captured for this batch
 * @returns {Promise<void>}
 */
const uploadOne = async (file, uploader) => {
    uploads.insertAdjacentHTML(
        'beforeend',
        `<div class="upload">
            <span class="upload-name">${escapeHtml(file.name)}</span>
            <progress max="100" value="0"></progress>
        </div>`
    )
    const row = uploads.lastElementChild
    const bar = row.querySelector('progress')

    try {
        await uploadFile(file, uploader, (percent) => {
            bar.value = percent
        })
    } catch (error) {
        setStatus(error.message)
    } finally {
        row.remove()
    }
}

/**
 * Upload every file the user picked or dropped, each on its own row.
 *
 * @param {File[]} files - Files to send
 * @returns {Promise<void>}
 */
const uploadFiles = async (files) => {
    if (files.length === 0) {
        return
    }
    const uploader = nameInput.value.trim() || 'anonymous'
    setStatus('')
    await Promise.all(files.map((file) => uploadOne(file, uploader)))
}

/**
 * Start uploads for the files chosen in the picker.
 *
 * @param {Event} event - Change event from the file picker
 */
const onFileChosen = (event) => {
    const files = [...event.target.files]
    picker.value = ''
    uploadFiles(files)
}

/**
 * Report whether a drag carries files rather than, say, selected text.
 *
 * @param {DragEvent} event - Drag event
 * @returns {boolean}
 */
const dragsFiles = (event) => {
    return [...(event.dataTransfer ? event.dataTransfer.types : [])].includes('Files')
}

/*
 * Whole-window drop target: files can be dropped anywhere on the page.
 * The depth counter keeps the outline visible while the pointer moves
 * between child elements.
 */
let dragDepth = 0

document.addEventListener('dragenter', (event) => {
    if (!dragsFiles(event)) {
        return
    }
    event.preventDefault()
    dragDepth += 1
    document.body.classList.add('dragging')
})

document.addEventListener('dragover', (event) => {
    if (dragsFiles(event)) {
        event.preventDefault()
    }
})

document.addEventListener('dragleave', (event) => {
    if (!dragsFiles(event)) {
        return
    }
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) {
        document.body.classList.remove('dragging')
    }
})

document.addEventListener('drop', (event) => {
    if (!dragsFiles(event)) {
        return
    }
    event.preventDefault()
    dragDepth = 0
    document.body.classList.remove('dragging')
    uploadFiles([...event.dataTransfer.files])
})

// A cancelled drag may end outside the window without a matching dragleave.
document.addEventListener('dragend', () => {
    dragDepth = 0
    document.body.classList.remove('dragging')
})

themeButton.addEventListener('click', toggleTheme)
uploadButton.addEventListener('click', () => picker.click())
picker.addEventListener('change', onFileChosen)

list.addEventListener('click', async (event) => {
    const button = event.target.closest('button.delete')
    if (!button) {
        return
    }

    const { uploader, name } = button.dataset

    button.disabled = true
    try {
        await deleteFile(uploader, name)
        // Drop the row straight away; the files event redraws the list too,
        // but this keeps the page correct even if the stream is down.
        button.closest('li').remove()
    } catch (error) {
        setStatus(error.message)
        button.disabled = false
    }
})

paintThemeButton()


const stream = new EventSource('/api/events')

// Fires on the first connection and again after every automatic
// reconnect, which catches up on any change missed while disconnected.
stream.onopen = refreshFiles
stream.addEventListener('files', refreshFiles)
