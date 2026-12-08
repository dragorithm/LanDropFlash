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

import { deleteAllFiles, deleteFile } from './api.js'
import { setStatus } from './helpers.js'
import { initList, refreshFiles, syncActions } from './list.js'
import { initTheme } from './theme.js'
import { initUploads } from './uploads.js'
import { initPreview, openPreview } from './preview.js'
import { initZoom } from './zoom.js'

/*
 * Entry point. Owns the cross-module wiring: list click delegation, the bulk
 * actions, the polling loop and the initialisation order.
 */

const list = document.getElementById('files')
const downloadAllButton = document.getElementById('download-all')
const deleteAllButton = document.getElementById('delete-all')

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
 * next poll redraws the list too, but this keeps the page correct between
 * polls. The button stays disabled while the request runs so a second click
 * cannot repeat it.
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

list.addEventListener('click', async (event) => {
    const previewButton = event.target.closest('button.preview')
    if (previewButton) {
        const { uploader, name, type, date } = previewButton.dataset
        await openPreview(uploader, name, type, date)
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
        // Drop the row straight away; the next poll redraws the list too,
        // but this keeps the page correct between polls.
        button.closest('li').remove()
        syncActions()
    } catch (error) {
        setStatus(error.message)
        button.disabled = false
    }
})

/*
 * Poll the list every second. Writes need no notification step: the next
 * poll picks them up, including changes made by other devices.
 */
const POLL_INTERVAL_MS = 1000

const pollFiles = async () => {
    await refreshFiles()
    setTimeout(pollFiles, POLL_INTERVAL_MS)
}

/*
 * Enter is the only key that activates a focused button; Space must not press
 * whichever control happens to have focus.
 */
document.addEventListener('keydown', (event) => {
    if (event.key === ' ' && event.target instanceof Element && event.target.closest('button')) {
        event.preventDefault()
    }
})

initTheme()
initList()
initZoom()
initPreview()
initUploads()

downloadAllButton.addEventListener('click', onDownloadAll)
deleteAllButton.addEventListener('click', onDeleteAll)

pollFiles()
