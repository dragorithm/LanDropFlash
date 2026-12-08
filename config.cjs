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

const { env } = require('node:process')

const DEFAULT_PORT = 53127
const DEFAULT_HOST = '0.0.0.0'
const DEFAULT_MAX_UPLOAD_MIB = 3096
const DEFAULT_LOG_LEVEL = 'info'
const LOG_LEVELS = new Set(['error', 'warn', 'info', 'debug'])
const MAX_UPLOAD_MIB = Math.floor(Number.MAX_SAFE_INTEGER / (1024 * 1024))

/**
 * Read a positive integer within a range, falling back when it is invalid.
 *
 * @param {string|undefined} value - Raw environment value
 * @param {number} fallback - Value used when parsing fails
 * @param {number} max - Largest accepted value
 * @returns {number}
 */
const readInteger = (value, fallback, max) => {
    const parsed = Number(value)
    return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback
}

/**
 * Read a non-empty path, falling back when it is blank.
 *
 * @param {string|undefined} value - Raw environment value
 * @param {string} fallback - Value used when the setting is blank
 * @returns {string}
 */
const readPath = (value, fallback) => {
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
}

const maxUploadMiB = readInteger(env.MAX_UPLOAD_MIB, DEFAULT_MAX_UPLOAD_MIB, MAX_UPLOAD_MIB)

/**
 * Validated runtime settings, read once from the environment.
 *
 * @type {Readonly<{
 *   port: number,
 *   host: string,
 *   maxUploadMiB: number,
 *   maxUploadBytes: number,
 *   ffprobePath: string,
 *   ffmpegPath: string,
 *   logLevel: string
 * }>}
 */
const config = Object.freeze({
    port: readInteger(env.PORT, DEFAULT_PORT, 65535),
    host: readPath(env.HOST, DEFAULT_HOST),
    maxUploadMiB,
    maxUploadBytes: maxUploadMiB * 1024 * 1024,
    ffprobePath: readPath(env.FFPROBE_PATH, 'ffprobe'),
    ffmpegPath: readPath(env.FFMPEG_PATH, 'ffmpeg'),
    logLevel: LOG_LEVELS.has(env.LOG_LEVEL) ? env.LOG_LEVEL : DEFAULT_LOG_LEVEL,
})

module.exports = config
