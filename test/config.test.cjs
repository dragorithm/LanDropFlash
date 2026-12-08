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

const KEYS = ['PORT', 'HOST', 'MAX_UPLOAD_MIB', 'FFMPEG_PATH', 'FFPROBE_PATH', 'LOG_LEVEL']
const saved = {}

/**
 * Load config.cjs with a fresh module registry.
 *
 * @returns {object}
 */
const loadConfig = () => {
    let config
    jest.isolateModules(() => {
        config = require('../config.cjs')
    })
    return config
}

beforeEach(() => {
    for (const key of KEYS) {
        saved[key] = process.env[key]
        delete process.env[key]
    }
})

afterEach(() => {
    for (const key of KEYS) {
        if (saved[key] === undefined) {
            delete process.env[key]
        } else {
            process.env[key] = saved[key]
        }
    }
})

describe('config', () => {
    it('uses the documented defaults when nothing is configured', () => {
        const config = loadConfig()

        expect(config.port).toBe(53127)
        expect(config.host).toBe('0.0.0.0')
        expect(config.maxUploadMiB).toBe(3096)
        expect(config.maxUploadBytes).toBe(3096 * 1024 * 1024)
        expect(config.ffmpegPath).toBe('ffmpeg')
        expect(config.ffprobePath).toBe('ffprobe')
        expect(config.logLevel).toBe('info')
        expect(Object.isFrozen(config)).toBe(true)
    })

    it('keeps valid configured values', () => {
        process.env.PORT = '4100'
        process.env.HOST = '127.0.0.1'
        process.env.MAX_UPLOAD_MIB = '8'
        process.env.FFMPEG_PATH = '/opt/ffmpeg'
        process.env.FFPROBE_PATH = '/opt/ffprobe'
        process.env.LOG_LEVEL = 'debug'

        const config = loadConfig()

        expect(config.port).toBe(4100)
        expect(config.host).toBe('127.0.0.1')
        expect(config.maxUploadMiB).toBe(8)
        expect(config.maxUploadBytes).toBe(8 * 1024 * 1024)
        expect(config.ffmpegPath).toBe('/opt/ffmpeg')
        expect(config.ffprobePath).toBe('/opt/ffprobe')
        expect(config.logLevel).toBe('debug')
    })

    it('falls back for invalid values', () => {
        process.env.PORT = '70000'
        process.env.HOST = '  '
        process.env.MAX_UPLOAD_MIB = '-1'
        process.env.FFMPEG_PATH = ' '
        process.env.FFPROBE_PATH = ''
        process.env.LOG_LEVEL = 'verbose'

        const config = loadConfig()

        expect(config.port).toBe(53127)
        expect(config.host).toBe('0.0.0.0')
        expect(config.maxUploadMiB).toBe(3096)
        expect(config.ffmpegPath).toBe('ffmpeg')
        expect(config.ffprobePath).toBe('ffprobe')
        expect(config.logLevel).toBe('info')
    })
})
