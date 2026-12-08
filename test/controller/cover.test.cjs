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

const http = require('node:http')

jest.mock('../../algorithm/cover.cjs', () => jest.fn())

const extractCover = require('../../algorithm/cover.cjs')
const app = require('../../app.cjs')
const store = require('../../dao/memory-store.cjs')

/**
 * Add one stored file and, optionally, set its detected type.
 *
 * @param {string} name - File name
 * @param {string} type - Content kind
 * @param {Buffer} content - Raw file content
 */
const addRecord = (name, type, content) => {
    const errors = []
    store.add(name, 'cover-user', errors, content)
    if (type) {
        store.updateDetails(
            name,
            'cover-user',
            {
                type,
                hash: 'hash',
                size: content.length,
            },
            content,
            errors,
        )
    }
}

/**
 * Request the cover art of one stored file.
 *
 * @param {string} uploader - Uploader name
 * @param {string} name - File name
 * @returns {Promise<{status: number, headers: object, body: Buffer}>}
 */
const getCover = (uploader, name) => {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, () => {
            const { port } = server.address()
            const chunks = []
            const req = http.request(
                {
                    hostname: '127.0.0.1',
                    port,
                    path: `/api/cover/${encodeURIComponent(uploader)}/${encodeURIComponent(name)}`,
                    method: 'GET',
                },
                (res) => {
                    res.on('data', (chunk) => chunks.push(chunk))
                    res.on('end', () => {
                        server.close()
                        resolve({
                            status: res.statusCode,
                            headers: res.headers,
                            body: Buffer.concat(chunks),
                        })
                    })
                },
            )
            req.on('error', (error) => {
                server.close()
                reject(error)
            })
            req.end()
        })
    })
}

describe('controller/cover', () => {
    beforeEach(() => {
        store.removeAll()
        jest.resetAllMocks()
    })

    it('returns the extracted cover as a JPEG', async () => {
        const content = Buffer.from('audio bytes')
        const cover = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
        addRecord('song.mp3', 'AudioImage', content)
        extractCover.mockResolvedValue(cover)

        const response = await getCover('cover-user', 'song.mp3')

        expect(response.status).toBe(200)
        expect(response.headers['content-type']).toMatch(/image\/jpeg/)
        expect(response.body).toEqual(cover)
        expect(extractCover).toHaveBeenCalledWith(content)
    })

    it('returns 404 when the file has no cover art', async () => {
        addRecord('plain.txt', null, Buffer.from('hello'))

        const response = await getCover('cover-user', 'plain.txt')

        expect(response.status).toBe(404)
        expect(JSON.parse(response.body.toString())).toEqual({ error: 'file has no cover art' })
        expect(extractCover).not.toHaveBeenCalled()
    })

    it('returns 404 when the cover cannot be extracted', async () => {
        addRecord('song.mp3', 'AudioImage', Buffer.from('audio bytes'))
        extractCover.mockResolvedValue(null)

        const response = await getCover('cover-user', 'song.mp3')

        expect(response.status).toBe(404)
        expect(JSON.parse(response.body.toString())).toEqual({ error: 'cover art could not be extracted' })
    })

    it('reuses cached cover art on later requests', async () => {
        const content = Buffer.from('audio bytes')
        const cover = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
        addRecord('cached.mp3', 'AudioImage', content)
        extractCover.mockResolvedValue(cover)

        const first = await getCover('cover-user', 'cached.mp3')
        const second = await getCover('cover-user', 'cached.mp3')

        expect(first.body).toEqual(cover)
        expect(second.body).toEqual(cover)
        expect(extractCover).toHaveBeenCalledTimes(1)
    })

    it('caches a failed extraction', async () => {
        addRecord('broken.mp3', 'AudioImage', Buffer.from('audio bytes'))
        extractCover.mockResolvedValue(null)

        const first = await getCover('cover-user', 'broken.mp3')
        const second = await getCover('cover-user', 'broken.mp3')

        expect(first.status).toBe(404)
        expect(second.status).toBe(404)
        expect(extractCover).toHaveBeenCalledTimes(1)
    })

    it('returns 404 when the file does not exist', async () => {
        const response = await getCover('cover-user', 'missing.mp3')

        expect(response.status).toBe(404)
        expect(JSON.parse(response.body.toString())).toEqual({
            error: 'file not found for the given name and uploader',
        })
    })
})
