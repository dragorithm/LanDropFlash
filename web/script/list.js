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

import { fetchFiles, downloadUrl } from './api.js'
import { mediaKey, mediaSlot, attachMediaPlayers } from './player.js'
import { escapeHtml, formatDate, formatSize, setStatus, shortHash } from './helpers.js'

/*
 * File list: row markup, redraws, image probing, digest width fitting and
 * the bulk-action button states.
 */

const list = document.getElementById('files')
const downloadAllButton = document.getElementById('download-all')
const deleteAllButton = document.getElementById('delete-all')
const sortButtons = document.querySelectorAll('#sort .sort')
const sortDirectionButton = document.getElementById('sort-direction')

/*
 * Sort state. null keeps the server's grouped order; clicking the active
 * button clears the key instead of reversing it. Direction only applies
 * while a key is active.
 *
 * The row is deliberately client-side: the server keeps returning its
 * grouped response, and sorting only changes the presentation order. One
 * active key at a time keeps the state unambiguous, and the second click is
 * the only route back to the original order.
 */
let sortKey = null
let sortAscending = true
let latestFiles = {}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const comparators = {
    type: (a, b) => collator.compare(a.file.type || '', b.file.type || ''),
    size: (a, b) => (Number(a.file.size) || 0) - (Number(b.file.size) || 0),
    uploader: (a, b) => collator.compare(a.uploader, b.uploader),
    date: (a, b) => (Number(a.file.date) || 0) - (Number(b.file.date) || 0),
    name: (a, b) => collator.compare(a.file.name, b.file.name),
}

const hashMeasure = document.createElement('span')
hashMeasure.className = 'hash-measure'
hashMeasure.setAttribute('aria-hidden', 'true')
document.body.append(hashMeasure)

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
        return `<button type="button" class="type preview" data-type="Text" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">Text</button>`
    }
    if (file.type === 'TextImage') {
        return `<button type="button" class="type preview" data-type="TextImage" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">TextImage</button>`
    }
    if (file.type === 'Image') {
        return `<span class="type image-check" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">Image</span>`
    }
    if (file.type === 'AudioImage') {
        return `<button type="button" class="type preview" data-type="AudioImage" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">AudioImage</button>`
    }
    if (file.type === 'Multimedia') {
        return `<button type="button" class="type preview" data-type="Multimedia" data-uploader="${escapeHtml(uploader)}" data-name="${escapeHtml(file.name)}" data-date="${file.date}">Multimedia</button>`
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
    button.dataset.date = span.dataset.date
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
 * Flatten the grouped response and apply the active sort, keeping the
 * original position as the tie-breaker.
 *
 * @param {Object<string, Array<object>>} grouped - Uploader name to file summaries
 * @returns {Array<{uploader: string, file: object}>}
 */
const orderedFiles = (grouped) => {
    const rows = []
    for (const [uploader, files] of Object.entries(grouped)) {
        for (const file of files) {
            rows.push({ uploader, file })
        }
    }
    if (!sortKey) {
        return rows
    }
    const direction = sortAscending ? 1 : -1
    return rows
        .map((row, index) => ({ ...row, index }))
        .sort((a, b) => comparators[sortKey](a, b) * direction || a.index - b.index)
        .map(({ uploader, file }) => ({ uploader, file }))
}

/**
 * Redraw the whole file list from a grouped map.
 *
 * @param {Object<string, Array<object>>} grouped - Uploader name to file summaries
 */
const renderFiles = (grouped) => {
    latestFiles = grouped
    const rows = []
    for (const { uploader, file } of orderedFiles(grouped)) {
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
                    ${mediaSlot(file, uploader)}
                    <p class="hash"${file.hash === undefined ? '' : ` data-full="${escapeHtml(file.hash)}" data-short="${escapeHtml(shortHash(file.hash))}" title="${escapeHtml(file.hash)}"`}>${escapeHtml(shortHash(file.hash))}</p>
                </li>`)
    }
    const existingPlayers = new Map()
    for (const player of list.querySelectorAll('.media-player')) {
        const key = mediaKey(player.dataset.uploader, player.dataset.name, player.dataset.date)
        existingPlayers.set(key, player)
    }

    list.innerHTML = rows.join('')
    attachMediaPlayers(list, existingPlayers)
    fitHashes()
    probeImages()
    syncActions()
    setStatus('')
}

/**
 * Reload the list from the server, reporting failures in the status line.
 *
 * Polling keeps a single request in flight, so the response can be drawn
 * directly. A failed poll keeps the previous rows until the next attempt.
 */
const refreshFiles = async () => {
    try {
        renderFiles(await fetchFiles())
    } catch (error) {
        setStatus(error.message)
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
        element.textContent = hashMeasure.getBoundingClientRect().width <= room ? full : element.dataset.short
    }
}

/**
 * Bind the redraw-time digest fitting to window resizes.
 */
export const initList = () => {
    for (const button of sortButtons) {
        button.addEventListener('click', () => {
            sortKey = sortKey === button.dataset.sort ? null : button.dataset.sort
            for (const other of sortButtons) {
                other.setAttribute('aria-pressed', String(other === button && sortKey !== null))
            }
            updateSortDirection()
            renderFiles(latestFiles)
        })
    }
    sortDirectionButton.addEventListener('click', () => {
        sortAscending = !sortAscending
        updateSortDirection()
        if (sortKey) {
            renderFiles(latestFiles)
        }
    })
    updateSortDirection()
    window.addEventListener('resize', fitHashes)
}

/**
 * Reflect the current direction on its button.
 *
 * The button is hidden while no key is active: a direction has no meaning
 * without a comparison, and a permanently disabled control would only add
 * noise to the row.
 */
const updateSortDirection = () => {
    sortDirectionButton.hidden = sortKey === null
    sortDirectionButton.textContent = sortAscending ? 'Asc' : 'Desc'
    sortDirectionButton.setAttribute('aria-label', `Sort direction: ${sortAscending ? 'ascending' : 'descending'}`)
}

export { renderFiles, refreshFiles, syncActions }
