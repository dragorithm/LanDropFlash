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
const downloadAllButton = document.getElementById('download-all')
const deleteAllButton = document.getElementById('delete-all')
const picker = document.getElementById('picker')
const list = document.getElementById('files')
const status = document.getElementById('status')
const preview = document.getElementById('preview')
const previewName = document.getElementById('preview-name')
const previewBody = document.getElementById('preview-body')
const previewStage = document.getElementById('preview-stage')
const previewImage = document.getElementById('preview-image')
const previewTabs = document.getElementById('preview-tabs')
const previewTabText = document.getElementById('preview-tab-text')
const previewTabImage = document.getElementById('preview-tab-image')
const zoomControls = document.getElementById('zoom-controls')
const zoomLevel = document.getElementById('zoom-level')
const zoomInButton = document.getElementById('zoom-in')
const zoomOutButton = document.getElementById('zoom-out')
const zoomResetButton = document.getElementById('zoom-reset')
const previewClose = document.getElementById('preview-close')
let previewFocus = null
let previewFile = null

const hashMeasure = document.createElement('span')
hashMeasure.className = 'hash-measure'
hashMeasure.setAttribute('aria-hidden', 'true')
document.body.append(hashMeasure)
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
 * Enable the bulk actions only while the list holds at least one file.
 */
const syncActions = () => {
    const empty = list.querySelector('a.name') === null
    downloadAllButton.disabled = empty
    deleteAllButton.disabled = empty
}

/**
 * Build the content-kind cell for one file.
 *
 * Text is clickable straight away. An image starts as a plain span because
 * only a successful probe may turn it into a preview button.
 *
 * @param {object} file - File summary
 * @param {string} uploader - Uploader name
 * @returns {string} HTML for the cell
 */
const typeCell = (file, uploader) => {
    if (file.type === 'Text') {
        return `<button type="button" class="type preview" data-type="Text" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}">Text</button>`
    }
    if (file.type === 'TextImage') {
        return `<button type="button" class="type preview" data-type="TextImage" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}">TextImage</button>`
    }
    if (file.type === 'Image') {
        return `<span class="type image-check" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">Image</span>`
    }
    return `<span class="type">${escapeHtml(file.type || '\u2014')}</span>`
}

/*
 * Probe results, keyed by uploader, name and upload date. A redraw must not
 * download the same bytes again, and an overwritten file has a new date, so
 * it is tested afresh. Pending probes are shared by later redraws.
 */
const imageStates = new Map()
const imageProbes = new Map()

/**
 * Turn a successfully probed image cell into a preview button.
 *
 * @param {HTMLSpanElement} span - Placeholder cell
 */
const enableImagePreview = (span) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'type preview'
    button.dataset.type = 'Image'
    button.dataset.uploader = span.dataset.uploader
    button.dataset.name = span.dataset.name
    button.textContent = 'Image'
    span.replaceWith(button)
}

/**
 * Check whether the browser can decode one stored image.
 *
 * The probe uses the download URL, so the browser has the bytes ready when
 * the preview opens. A failure leaves the cell as plain text.
 *
 * @param {HTMLSpanElement} span - Placeholder cell
 */
const probeImage = (span) => {
    const { uploader, name, date } = span.dataset
    const key = `${uploader}\u0000${name}\u0000${date}`
    const state = imageStates.get(key)
    if (state === 'ok') {
        enableImagePreview(span)
        return
    }
    if (state === 'fail') {
        return
    }

    let probe = imageProbes.get(key)
    if (!probe) {
        probe = new Promise((resolve) => {
            const image = new Image()
            image.onload = () => resolve(true)
            image.onerror = () => resolve(false)
            image.src = downloadUrl(uploader, name)
        })
        imageProbes.set(key, probe)
        probe.then((ok) => {
            imageStates.set(key, ok ? 'ok' : 'fail')
            imageProbes.delete(key)
        })
    }

    probe.then((ok) => {
        if (ok && span.isConnected) {
            enableImagePreview(span)
        }
    })
}

/**
 * Start a probe for every image cell in the freshly drawn list.
 */
const probeImages = () => {
    for (const span of list.querySelectorAll('span.image-check')) {
        probeImage(span)
    }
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
 * Create the inline player for one audio file.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} date - Upload date
 * @returns {HTMLDivElement} Player element
 */
const createAudioPlayer = (uploader, name, date) => {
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

    const audio = document.createElement('audio')
    audio.preload = 'metadata'
    audio.src = downloadUrl(uploader, name)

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

    audio.addEventListener('loadedmetadata', () => {
        duration = Number.isFinite(audio.duration) ? audio.duration : 0
        seek.disabled = duration <= 0
        paintTime()
    })
    audio.addEventListener('timeupdate', () => {
        paintTime()
    })
    audio.addEventListener('play', () => {
        toggle.textContent = 'Pause'
        toggle.setAttribute('aria-label', `Pause ${name}`)
    })
    audio.addEventListener('pause', () => {
        toggle.textContent = 'Play'
        toggle.setAttribute('aria-label', `Play ${name}`)
    })
    audio.addEventListener('ended', () => {
        toggle.textContent = 'Play'
        toggle.setAttribute('aria-label', `Play ${name}`)
        paintTime()
    })
    audio.addEventListener('error', () => {
        toggle.disabled = true
        seek.disabled = true
        current.disabled = true
        durationLabel.textContent = 'Cannot play'
    })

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

    player.append(toggle, current, seek, durationLabel, audio)
    return player
}

/**
 * Stop a player that is no longer in the list.
 *
 * @param {HTMLDivElement} player - Removed player
 */
const disposeAudioPlayer = (player) => {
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
 * @param {Map<string, HTMLDivElement>} existing - Players from the previous draw
 */
const attachAudioPlayers = (existing) => {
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
                        ${typeCell(file, uploader)}
                        <span class="size">${formatSize(file.size)}</span>
                        <span class="owner">${escapeHtml(uploader)}</span>
                        <time class="date" datetime="${new Date(file.date).toISOString()}">${formatDate(file.date)}</time>
                        <a class="name" href="${escapeHtml(downloadUrl(uploader, file.name))}">${escapeHtml(file.name)}</a>
                        <button type="button" class="delete" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}">Delete</button>
                    </div>
                    ${audioSlot(file, uploader)}
                    <p class="hash"${file.hash === undefined ? '' : ` data-full="${escapeHtml(file.hash)}" data-short="${escapeHtml(shortHash(file.hash))}" title="${escapeHtml(file.hash)}"`}>${escapeHtml(shortHash(file.hash))}</p>
                </li>`)
        }
    }
    const existingPlayers = new Map()
    for (const player of list.querySelectorAll('.audio-player')) {
        const key = audioKey(player.dataset.uploader, player.dataset.name, player.dataset.date)
        existingPlayers.set(key, player)
    }

    list.innerHTML = rows.join('')
    attachAudioPlayers(existingPlayers)
    fitHashes()
    probeImages()
    syncActions()
    setStatus('')
}

/*
 * Optimistic locking on the list version. Every `GET /api/files` response
 * carries the store version it was built from, so a snapshot that arrives
 * after a newer one is dropped instead of drawn over it. The epoch changes
 * when the stream reopens: a restarted server starts its counter at zero, and
 * a response from the previous connection must not win against the new one.
 */
let connectionEpoch = 0
let latestVersion = -1

/**
 * Reload the list from the server, reporting failures in the status line.
 *
 * The server only says *that* the list changed, so the data always comes
 * from `GET /api/files`. That keeps one source of truth for the contents
 * and means a dropped stream cannot leave stale rows behind.
 *
 * A snapshot is drawn only when its version is not older than the last drawn
 * one, so overlapping reloads cannot hide a just-uploaded file.
 */
const refreshFiles = async () => {
    const epoch = connectionEpoch
    try {
        const { version, files } = await fetchFiles()
        if (epoch !== connectionEpoch || version < latestVersion) {
            return
        }
        latestVersion = version
        renderFiles(files)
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

/**
 * Start a download for every listed file.
 *
 * The rows are read from the DOM rather than a cached listing, so a file
 * deleted since the last redraw is not downloaded. Browsers treat each link
 * click as a separate download, so the clicks are spaced out; Chrome and
 * Firefox may still ask the user to allow multiple downloads.
 */
const onDownloadAll = () => {
    const links = [...list.querySelectorAll('a.name')]
    if (links.length === 0) {
        return
    }

    setStatus('')
    links.forEach((link, index) => {
        setTimeout(() => {
            const trigger = document.createElement('a')
            trigger.href = link.href
            trigger.download = link.textContent
            trigger.hidden = true
            document.body.append(trigger)
            trigger.click()
            trigger.remove()
        }, index * 200)
    })
}

/**
 * Delete every listed file.
 *
 * There is no confirmation step. The rows are cleared straight away; the
 * files event redraws the list too, but this keeps the page correct even if
 * the stream is down. The button stays disabled while the request runs so a
 * second click cannot repeat it.
 */
const onDeleteAll = async () => {
    deleteAllButton.disabled = true
    try {
        await deleteAllFiles()
        list.innerHTML = ''
        syncActions()
        setStatus('')
    } catch (error) {
        setStatus(error.message)
        syncActions()
    }
}

deleteAllButton.addEventListener('click', onDeleteAll)
downloadAllButton.addEventListener('click', onDownloadAll)
uploadButton.addEventListener('click', () => picker.click())
picker.addEventListener('change', onFileChosen)

/*
 * Image zoom. The fitted picture counts as 100%; the buttons, the wheel, the
 * plus and minus keys and a double click move between that and 256x, which is
 * deep enough to inspect individual pixels.
 */
const ZOOM_MIN = 1
const ZOOM_MAX = 256
const ZOOM_STEP = 1.25

let zoomScale = ZOOM_MIN
let zoomX = 0
let zoomY = 0
let panOrigin = null

/**
 * Apply the current zoom to the picture, its label and the button states.
 */
const paintZoom = () => {
    previewImage.style.transform = `translate(${zoomX}px, ${zoomY}px) scale(${zoomScale})`
    zoomLevel.textContent = `${Math.round(zoomScale * 100)}%`
    previewStage.classList.toggle('zoomed', zoomScale > ZOOM_MIN)
    zoomInButton.disabled = zoomScale >= ZOOM_MAX
    zoomOutButton.disabled = zoomScale <= ZOOM_MIN
}

/**
 * Return to the fitted view.
 */
const resetZoom = () => {
    zoomScale = ZOOM_MIN
    zoomX = 0
    zoomY = 0
    paintZoom()
}

/**
 * Zoom while keeping the content under one point in place.
 *
 * The point is measured from the centre of the stage, which is also the
 * centre the picture is fitted around.
 *
 * @param {number} scale - Requested scale
 * @param {number} [pointX] - Horizontal anchor, from the stage centre
 * @param {number} [pointY] - Vertical anchor, from the stage centre
 */
const zoomTo = (scale, pointX = 0, pointY = 0) => {
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale))
    if (next === zoomScale) {
        return
    }
    zoomX = pointX - ((pointX - zoomX) / zoomScale) * next
    zoomY = pointY - ((pointY - zoomY) / zoomScale) * next
    zoomScale = next
    if (zoomScale === ZOOM_MIN) {
        zoomX = 0
        zoomY = 0
    }
    paintZoom()
}

previewStage.addEventListener('wheel', (event) => {
    event.preventDefault()
    const rect = previewStage.getBoundingClientRect()
    const pointX = event.clientX - rect.left - rect.width / 2
    const pointY = event.clientY - rect.top - rect.height / 2
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15
    zoomTo(zoomScale * factor, pointX, pointY)
}, { passive: false })

previewStage.addEventListener('pointerdown', (event) => {
    if (zoomScale <= ZOOM_MIN || event.button !== 0) {
        return
    }
    panOrigin = { x: event.clientX - zoomX, y: event.clientY - zoomY }
    previewStage.setPointerCapture(event.pointerId)
    previewStage.classList.add('dragging')
})

previewStage.addEventListener('pointermove', (event) => {
    if (!panOrigin) {
        return
    }
    zoomX = event.clientX - panOrigin.x
    zoomY = event.clientY - panOrigin.y
    paintZoom()
})

/**
 * Finish a pan gesture and release the pointer.
 *
 * @param {PointerEvent} event - Pointer event that ended the pan
 */
const endPan = (event) => {
    if (!panOrigin) {
        return
    }
    panOrigin = null
    previewStage.classList.remove('dragging')
    if (previewStage.hasPointerCapture(event.pointerId)) {
        previewStage.releasePointerCapture(event.pointerId)
    }
}

previewStage.addEventListener('pointerup', endPan)
previewStage.addEventListener('pointercancel', endPan)

previewStage.addEventListener('dblclick', () => {
    if (zoomScale > ZOOM_MIN) {
        resetZoom()
    } else {
        zoomTo(2)
    }
})

zoomInButton.addEventListener('click', () => zoomTo(zoomScale * ZOOM_STEP))
zoomOutButton.addEventListener('click', () => zoomTo(zoomScale / ZOOM_STEP))
zoomResetButton.addEventListener('click', resetZoom)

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

previewTabText.addEventListener('click', () => showPreviewTab('text'))
previewTabImage.addEventListener('click', () => showPreviewTab('image'))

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
const openPreview = async (uploader, name, type) => {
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
const closePreview = () => {
    preview.hidden = true
    previewFile = null
    document.documentElement.classList.remove('preview-open')
    if (previewFocus && typeof previewFocus.focus === 'function') {
        previewFocus.focus()
    }
}

/**
 * Keep the whole digest when its line has room for it, otherwise fall back to
 * the short form. Runs after every redraw and whenever the window resizes.
 */
const fitHashes = () => {
    for (const element of document.querySelectorAll('.hash[data-full]')) {
        const full = element.dataset.full
        hashMeasure.style.font = getComputedStyle(element).font
        hashMeasure.textContent = full
        const room = element.clientWidth
        element.textContent = hashMeasure.getBoundingClientRect().width <= room
            ? full
            : element.dataset.short
    }
}

window.addEventListener('resize', fitHashes)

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

previewClose.addEventListener('click', closePreview)

document.addEventListener('keydown', (event) => {
    if (preview.hidden) {
        return
    }
    if (event.key === 'Escape') {
        closePreview()
        return
    }
    if (!previewStage.hidden) {
        if (event.key === '+' || event.key === '=') {
            event.preventDefault()
            zoomTo(zoomScale * ZOOM_STEP)
            return
        }
        if (event.key === '-') {
            event.preventDefault()
            zoomTo(zoomScale / ZOOM_STEP)
            return
        }
        if (event.key === '0') {
            event.preventDefault()
            resetZoom()
            return
        }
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

list.addEventListener('click', async (event) => {
    const previewButton = event.target.closest('button.preview')
    if (previewButton) {
        const { uploader, name, type } = previewButton.dataset
        await openPreview(uploader, name, type)
        return
    }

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
        syncActions()
    } catch (error) {
        setStatus(error.message)
        button.disabled = false
    }
})

paintThemeButton()


const stream = new EventSource('/api/events')

// Fires on the first connection and again after every automatic
// reconnect, which catches up on any change missed while disconnected.
// A reconnect also restarts the server's version counter after a restart, so
// accept its first snapshot instead of comparing it with the old one.
stream.onopen = () => {
    connectionEpoch += 1
    latestVersion = -1
    refreshFiles()
}
stream.addEventListener('files', refreshFiles)
