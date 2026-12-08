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

const store = require('../../dao/memory-store.cjs')

describe('dao/memory-store', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    describe('add', () => {
        it('adds a file record and returns true', () => {
            const result = store.add('photo.png', 'add-basic', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('overwrites an existing record silently and returns true', () => {
            store.add('photo.png', 'add-overwrite', errors)
            const result = store.add('photo.png', 'add-overwrite', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('stores records with the same fileName but different uploaders', () => {
            store.add('photo.png', 'add-shared-a', errors)
            store.add('photo.png', 'add-shared-b', errors)
            expect(store.remove('photo.png', 'add-shared-a', errors)).toBe(true)
            expect(store.remove('photo.png', 'add-shared-b', errors)).toBe(true)
        })

        it('records the upload date but leaves details unknown', () => {
            store.add('dated.txt', 'add-dated', errors)
            const [entry] = store.list()['add-dated']
            expect(typeof entry.date).toBe('number')
            expect(entry.hash).toBeUndefined()
            expect(entry.size).toBeUndefined()
        })
    })

    describe('updateDetails', () => {
        it('stores the digest and size of the listed file', () => {
            const content = Buffer.from('hello')
            store.add('details.txt', 'update-basic', errors, content)

            const updated = store.updateDetails(
                'details.txt',
                'update-basic',
                { type: 'Text', hash: 'abc123', size: content.length },
                content,
                errors,
            )

            expect(updated).toBe(true)
            expect(errors).toHaveLength(0)
            expect(store.list()['update-basic']).toEqual([
                { name: 'details.txt', date: expect.any(Number), type: 'Text', hash: 'abc123', size: 5 },
            ])
        })

        it('drops details when the stored content has been replaced', () => {
            const first = Buffer.from('first')
            const second = Buffer.from('second')
            store.add('race.txt', 'update-race', errors, first)
            store.add('race.txt', 'update-race', errors, second)

            const updated = store.updateDetails('race.txt', 'update-race', { hash: 'stale', size: first.length }, first, errors)

            expect(updated).toBe(false)
            expect(store.list()['update-race'][0].hash).toBeUndefined()
        })

        it('reports a missing file', () => {
            const updated = store.updateDetails('ghost.txt', 'update-missing', { hash: 'x', size: 1 }, Buffer.from('x'), errors)
            expect(updated).toBe(false)
            expect(errors).toHaveLength(1)
            expect(errors[0]).toBe('file not found for the given name and uploader')
        })
    })

    describe('list', () => {
        it('returns an object keyed by uploader', () => {
            const result = store.list()
            expect(result).toEqual(expect.any(Object))
        })

        it('groups file summaries by uploader', () => {
            store.add('a.txt', 'list-alice', errors)
            store.add('b.txt', 'list-alice', errors)
            store.add('c.txt', 'list-bob', errors)

            const result = store.list()
            expect(result['list-alice']).toEqual([
                { name: 'a.txt', date: expect.any(Number), type: 'File' },
                { name: 'b.txt', date: expect.any(Number), type: 'File' },
            ])
            expect(result['list-bob']).toEqual([{ name: 'c.txt', date: expect.any(Number), type: 'File' }])
        })

        it('removes an uploader entry when all their files are removed', () => {
            store.add('tmp.txt', 'list-eve', errors)
            store.remove('tmp.txt', 'list-eve', errors)
            expect(store.list()['list-eve']).toBeUndefined()
        })
    })

    describe('get', () => {
        it('retrieves a stored record with content', () => {
            const content = Buffer.from('hello')
            store.add('dl.txt', 'get-basic', errors, content)
            const record = store.get('dl.txt', 'get-basic', errors)
            expect(record).not.toBeNull()
            expect(record.fileName).toBe('dl.txt')
            expect(record.uploader).toBe('get-basic')
            expect(record.content).toEqual(content)
            expect(record.type).toBe('File')
        })

        it('returns null when the record does not exist', () => {
            const record = store.get('missing.txt', 'get-missing', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })

        it('returns null when only the uploader is wrong', () => {
            store.add('mine.txt', 'get-owner', errors)
            const record = store.get('mine.txt', 'get-other', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })
    })

    describe('updateCover', () => {
        it('caches cover art for the current content', () => {
            const content = Buffer.from('audio')
            const cover = Buffer.from('jpeg')
            store.add('cover.mp3', 'cover-basic', errors, content)

            const updated = store.updateCover('cover.mp3', 'cover-basic', content, cover)

            expect(updated).toBe(true)
            expect(store.get('cover.mp3', 'cover-basic', errors).cover).toEqual(cover)
        })

        it('drops a cover when the stored content has been replaced', () => {
            const first = Buffer.from('first')
            const second = Buffer.from('second')
            store.add('cover-race.mp3', 'cover-race', errors, first)
            store.add('cover-race.mp3', 'cover-race', errors, second)

            const updated = store.updateCover('cover-race.mp3', 'cover-race', first, Buffer.from('stale'))

            expect(updated).toBe(false)
            expect(store.get('cover-race.mp3', 'cover-race', errors).cover).toBeUndefined()
        })

        it('reports a missing file', () => {
            const updated = store.updateCover('ghost.mp3', 'cover-missing', Buffer.from('x'), Buffer.from('y'))
            expect(updated).toBe(false)
        })
    })

    describe('remove', () => {
        it('removes an existing record and returns true', () => {
            store.add('doc.txt', 'remove-basic', errors)
            const result = store.remove('doc.txt', 'remove-basic', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the record does not exist', () => {
            const result = store.remove('nonexistent.txt', 'remove-missing', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
            expect(errors[0]).toBe('file not found for the given name and uploader')
        })

        it('returns false when only fileName is wrong', () => {
            store.add('real.txt', 'remove-name', errors)
            const result = store.remove('wrong.txt', 'remove-name', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('returns false when only uploader is wrong', () => {
            store.add('real.txt', 'remove-owner', errors)
            const result = store.remove('real.txt', 'remove-other', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('removing the same record twice returns false on second call', () => {
            store.add('once.txt', 'remove-twice', errors)
            expect(store.remove('once.txt', 'remove-twice', errors)).toBe(true)
            expect(store.remove('once.txt', 'remove-twice', errors)).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('keeps unrelated entries already in the errors array', () => {
            store.add('a.txt', 'remove-stale', errors)
            errors.push('stale error')
            const result = store.remove('a.txt', 'remove-stale', errors)
            expect(result).toBe(true)
            expect(errors).toContain('stale error')
        })
    })

    describe('removeAll', () => {
        it('removes every file across uploaders and returns the count', () => {
            store.removeAll()
            store.add('a.txt', 'all-alice', errors)
            store.add('b.txt', 'all-alice', errors)
            store.add('c.txt', 'all-bob', errors)

            expect(store.removeAll()).toBe(3)
            expect(store.list()).toEqual({})
        })

        it('returns 0 when the store is already empty', () => {
            store.removeAll()
            expect(store.removeAll()).toBe(0)
        })
    })
})
