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
 * Image zoom. The fitted picture counts as 100%; the buttons, the wheel, the
 * plus and minus keys and a double click move between that and 256x, which is
 * deep enough to inspect individual pixels.
 */

const previewStage = document.getElementById('preview-stage')
const previewImage = document.getElementById('preview-image')
const zoomLevel = document.getElementById('zoom-level')
const zoomInButton = document.getElementById('zoom-in')
const zoomOutButton = document.getElementById('zoom-out')
const zoomResetButton = document.getElementById('zoom-reset')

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

/**
 * Apply the keyboard zoom shortcuts.
 *
 * The caller decides whether the image view is active; this only reports
 * whether the key was consumed.
 *
 * @param {KeyboardEvent} event - Keydown event
 * @returns {boolean} True when the key zoomed the image
 */
const handleZoomKey = (event) => {
    if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        zoomTo(zoomScale * ZOOM_STEP)
        return true
    }
    if (event.key === '-') {
        event.preventDefault()
        zoomTo(zoomScale / ZOOM_STEP)
        return true
    }
    if (event.key === '0') {
        event.preventDefault()
        resetZoom()
        return true
    }
    return false
}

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

/**
 * Wire the zoom buttons, the wheel, dragging and the double click.
 */
export const initZoom = () => {
    previewStage.addEventListener(
        'wheel',
        (event) => {
            if (previewImage.hidden) {
                return
            }
            event.preventDefault()
            const rect = previewStage.getBoundingClientRect()
            const pointX = event.clientX - rect.left - rect.width / 2
            const pointY = event.clientY - rect.top - rect.height / 2
            const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15
            zoomTo(zoomScale * factor, pointX, pointY)
        },
        { passive: false },
    )

    previewStage.addEventListener('pointerdown', (event) => {
        if (previewImage.hidden || zoomScale <= ZOOM_MIN || event.button !== 0) {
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

    previewStage.addEventListener('pointerup', endPan)
    previewStage.addEventListener('pointercancel', endPan)

    previewStage.addEventListener('dblclick', () => {
        if (previewImage.hidden) {
            return
        }
        if (zoomScale > ZOOM_MIN) {
            resetZoom()
        } else {
            zoomTo(2)
        }
    })

    zoomInButton.addEventListener('click', () => zoomTo(zoomScale * ZOOM_STEP))
    zoomOutButton.addEventListener('click', () => zoomTo(zoomScale / ZOOM_STEP))
    zoomResetButton.addEventListener('click', resetZoom)
}

export { paintZoom, resetZoom, handleZoomKey }
