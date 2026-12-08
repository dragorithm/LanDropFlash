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

const { execFileSync, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const store = require('../../dao/memory-store.cjs')
const postUpload = require('../controller/helpers.cjs')

const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg'
const ffprobe = process.env.FFPROBE_PATH || 'ffprobe'

/**
 * Report whether an executable can be started.
 *
 * The media tests need both ffmpeg (to build fixtures) and ffprobe (which the
 * application uses to classify them). Without them the suite is skipped.
 *
 * @param {string} command - Executable name or path
 * @returns {boolean}
 */
const hasTool = (command) => {
    try {
        return spawnSync(command, ['-version'], { stdio: 'ignore' }).status === 0
    } catch {
        return false
    }
}

const suite = hasTool(ffmpeg) && hasTool(ffprobe) ? describe : describe.skip

suite('media format classification', () => {
    /** @type {string} */
    let directory
    /** @type {Object<string, string>} */
    let fixtures

    /**
     * Create one media fixture.
     *
     * @param {string} name - File name inside the temporary directory
     * @param {Array<string>} args - ffmpeg arguments before the output path
     * @returns {string} Absolute path of the created file
     */
    const generate = (name, args) => {
        const file = path.join(directory, name)
        try {
            execFileSync(ffmpeg, ['-y', '-v', 'error', ...args, file], { stdio: 'pipe' })
        } catch (error) {
            const detail = error.stderr ? error.stderr.toString().trim() : error.message
            throw new Error(`ffmpeg could not create ${name}: ${detail}`)
        }
        return file
    }

    beforeAll(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ldf-media-'))

        const audio = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=1']
        const video = [
            '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10:duration=1',
            '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
        ]

        fixtures = {
            'audio-only.mp4': generate('audio-only.mp4', [
                ...audio, '-c:a', 'aac', '-vn', '-f', 'mp4',
            ]),
            'audio-only.mkv': generate('audio-only.mkv', [
                ...audio, '-c:a', 'aac', '-vn', '-f', 'matroska',
            ]),
            'audio-only.webm': generate('audio-only.webm', [
                ...audio, '-c:a', 'libopus', '-vn', '-f', 'webm',
            ]),
            'video.mp4': generate('video.mp4', [
                ...video, '-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'aac', '-shortest', '-f', 'mp4',
            ]),
            'video.mkv': generate('video.mkv', [
                ...video, '-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'aac', '-shortest', '-f', 'matroska',
            ]),
            'video.webm': generate('video.webm', [
                ...video, '-c:v', 'libvpx', '-b:v', '200k', '-c:a', 'libopus', '-shortest', '-f', 'webm',
            ]),
        }
    })

    afterAll(() => {
        if (directory) {
            fs.rmSync(directory, { recursive: true, force: true })
        }
    })

    /**
     * Wait for asynchronous classification to replace the default type.
     *
     * @param {string} uploader - Uploader used for the upload
     * @param {string} name - File name
     * @returns {Promise<object>} The classified summary
     */
    const waitForType = async (uploader, name) => {
        for (let attempt = 0; attempt < 100; attempt += 1) {
            const entries = store.listFiles()[uploader] || []
            const entry = entries.find((file) => file.name === name)
            if (entry && entry.type !== 'File') {
                return entry
            }
            await new Promise((resolve) => setTimeout(resolve, 20))
        }
        throw new Error(`timed out waiting for ${uploader}/${name}`)
    }

    const cases = [
        ['audio-only.mp4', 'Audio'],
        ['audio-only.mkv', 'Audio'],
        ['audio-only.webm', 'Audio'],
        ['video.mp4', 'Multimedia'],
        ['video.mkv', 'Multimedia'],
        ['video.webm', 'Multimedia'],
    ]

    for (const [fileName, expected] of cases) {
        it(`classifies ${fileName} as ${expected}`, async () => {
            const content = fs.readFileSync(fixtures[fileName])
            const uploader = `media-${path.parse(fileName).name}-${path.extname(fileName).slice(1)}`

            const { status, body } = await postUpload(
                { file_name: fileName, uploader },
                content,
                fileName,
            )

            expect(status).toBe(201)
            expect(body).toEqual({ message: 'File uploaded successfully' })

            const entry = await waitForType(uploader, fileName)
            expect(entry.type).toBe(expected)
            expect(entry.size).toBe(content.length)
            expect(entry.hash).toMatch(/^[0-9a-f]{64}$/)
        })
    }
})
