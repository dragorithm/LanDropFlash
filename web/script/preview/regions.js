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
 * Content regions shared by the preview views. A view only reveals the region
 * it uses; the dialog shell resets all of them before the next file opens.
 */

export const previewBody = document.getElementById('preview-body')
export const previewStage = document.getElementById('preview-stage')
export const previewImage = document.getElementById('preview-image')
export const previewVideoTemplate = document.getElementById('preview-video')
export const previewPlayerSlot = document.getElementById('preview-player')
export const zoomControls = document.getElementById('zoom-controls')

/**
 * Hide and clear every content region before another view opens.
 */
export const resetView = () => {
    previewBody.hidden = true
    previewBody.replaceChildren()
    previewStage.hidden = true
    previewStage.classList.remove('video')
    zoomControls.hidden = true
    previewImage.hidden = true
    previewImage.onerror = null
    previewImage.removeAttribute('src')
}

/**
 * Replace the stage with a plain error message.
 *
 * @param {string} message - Text to show
 */
export const showError = (message) => {
    previewStage.hidden = true
    previewStage.classList.remove('video')
    zoomControls.hidden = true
    previewBody.hidden = false
    previewBody.replaceChildren()
    previewBody.textContent = message
}
