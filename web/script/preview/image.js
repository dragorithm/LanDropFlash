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

import { downloadUrl } from '../api.js'
import { paintZoom } from '../zoom.js'
import { previewImage, previewStage, showError, zoomControls } from './regions.js'

/*
 * Image view: the zoomable picture, also used for AudioImage cover art.
 */

/**
 * Show a stored image in the preview dialog.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @param {string} [source] - Image URL; defaults to the download URL
 */
export const openImagePreview = (uploader, name, source = downloadUrl(uploader, name)) => {
    previewStage.hidden = false
    zoomControls.hidden = false
    previewImage.hidden = false
    previewImage.alt = name
    previewImage.onload = paintZoom
    previewImage.onerror = () => showError('The image could not be opened.')
    previewImage.src = source
}
