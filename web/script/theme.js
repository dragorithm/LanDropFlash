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
 * Day/night theme. An explicit choice is kept on <html data-theme>; without
 * one the browser preference decides, falling back to night.
 */

const themeButton = document.getElementById('theme')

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
 * Wire the theme button and show the current theme's glyph.
 */
export const initTheme = () => {
    themeButton.addEventListener('click', toggleTheme)
    paintThemeButton()
}
