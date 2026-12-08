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

import { uploadFile } from './api.js'
import { escapeHtml, setStatus } from './helpers.js'

/*
 * Uploads: the file picker, one progress row per file in flight, and the
 * whole-window drop target.
 */

const nameInput = document.querySelector('header input[type="text"]')
const uploadButton = document.getElementById('upload')
const picker = document.getElementById('picker')
const uploads = document.getElementById('uploads')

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
        </div>`,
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

const onDragEnter = (event) => {
    if (!dragsFiles(event)) {
        return
    }
    event.preventDefault()
    dragDepth += 1
    document.body.classList.add('dragging')
}

const onDragOver = (event) => {
    if (dragsFiles(event)) {
        event.preventDefault()
    }
}

const onDragLeave = (event) => {
    if (!dragsFiles(event)) {
        return
    }
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) {
        document.body.classList.remove('dragging')
    }
}

const onDrop = (event) => {
    if (!dragsFiles(event)) {
        return
    }
    event.preventDefault()
    dragDepth = 0
    document.body.classList.remove('dragging')
    uploadFiles([...event.dataTransfer.files])
}

// A cancelled drag may end outside the window without a matching dragleave.
const onDragEnd = () => {
    dragDepth = 0
    document.body.classList.remove('dragging')
}

/**
 * Wire the upload button, the hidden file picker and the drop target.
 */
export const initUploads = () => {
    uploadButton.addEventListener('click', () => picker.click())
    picker.addEventListener('change', onFileChosen)
    document.addEventListener('dragenter', onDragEnter)
    document.addEventListener('dragover', onDragOver)
    document.addEventListener('dragleave', onDragLeave)
    document.addEventListener('drop', onDrop)
    document.addEventListener('dragend', onDragEnd)
}
