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
import { currentUploader } from './helpers.js'
import { refreshFiles } from './list.js'

/*
 * Full-window text editor. It writes a plain text file through the normal
 * upload endpoint, so the list polling picks the new file up like any other
 * upload.
 */

const editor = document.getElementById('editor')
const openButton = document.getElementById('editor-open')
const closeButton = document.getElementById('editor-close')
const submitButton = document.getElementById('editor-submit')
const nameInput = document.getElementById('editor-name')
const textArea = document.getElementById('editor-text')
const lineNumbers = document.getElementById('editor-lines')
const status = document.getElementById('editor-status')

let submitting = false

/**
 * Redraw the line-number gutter for the current text.
 *
 * The textarea does not wrap (`wrap="off"`), so one logical line is always one
 * visual row and the gutter can simply hold one number per line. The gutter
 * width follows its content, so wider numbers grow it automatically.
 */
const updateLineNumbers = () => {
    const count = textArea.value.split('\n').length
    lineNumbers.textContent = Array.from({ length: count }, (_, index) => String(index + 1)).join('\n')
    lineNumbers.scrollTop = textArea.scrollTop
}

/**
 * Open the editor, either blank or with an existing file loaded.
 *
 * @param {{name?: string, content?: string}} [file] - File to edit
 */
export const openEditor = (file = {}) => {
    textArea.value = file.content || ''
    nameInput.value = file.name || ''
    status.textContent = ''
    updateLineNumbers()
    editor.hidden = false
    document.documentElement.classList.add('editor-open')
    textArea.focus()
}

/**
 * Close the editor and return focus to its button.
 */
const closeEditor = () => {
    if (submitting) {
        return
    }
    editor.hidden = true
    document.documentElement.classList.remove('editor-open')
    openButton.focus()
}

/**
 * Upload the editor contents as a text file.
 *
 * A blank name becomes a Unix timestamp, so a file can be submitted without
 * naming it first. The textarea is only cleared after a successful upload.
 *
 * @returns {Promise<void>}
 */
const submit = async () => {
    if (submitting) {
        return
    }
    const content = textArea.value
    const fileName = nameInput.value.trim() || String(Date.now())
    const uploader = currentUploader()

    submitting = true
    submitButton.disabled = true
    closeButton.disabled = true
    status.textContent = 'Uploading\u2026'
    try {
        await uploadFile(new File([content], fileName, { type: 'text/plain' }), uploader)
        // Stay in the editor: a blank name is filled in with the timestamp
        // that was used, so a second submit overwrites the same file.
        if (nameInput.value.trim() === '') {
            nameInput.value = fileName
        }
        status.textContent = 'Uploaded'
        await refreshFiles()
    } catch (error) {
        status.textContent = error.message
    } finally {
        submitting = false
        submitButton.disabled = false
        closeButton.disabled = false
    }
}

/**
 * Wire the Editor button and its controls.
 */
export const initEditor = () => {
    openButton.addEventListener('click', () => openEditor())
    closeButton.addEventListener('click', closeEditor)
    submitButton.addEventListener('click', submit)
    textArea.addEventListener('input', () => {
        updateLineNumbers()
        if (status.textContent === 'Uploaded') {
            status.textContent = ''
        }
    })
    textArea.addEventListener('scroll', () => {
        lineNumbers.scrollTop = textArea.scrollTop
    })
    document.addEventListener('keydown', (event) => {
        if (editor.hidden) {
            return
        }
        if (event.key === 'Escape') {
            closeEditor()
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.altKey) {
            event.preventDefault()
            submit()
        }
    })
}
