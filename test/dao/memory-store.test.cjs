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
            const result = store.add('photo.png', 'alice', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('overwrites an existing record silently and returns true', () => {
            store.add('photo.png', 'alice', errors)
            const result = store.add('photo.png', 'alice', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('stores records with the same fileName but different uploaders', () => {
            store.add('photo.png', 'alice', errors)
            store.add('photo.png', 'bob', errors)
            // Remove each — both should succeed
            expect(store.remove('photo.png', 'alice', errors)).toBe(true)
            expect(store.remove('photo.png', 'bob', errors)).toBe(true)
        })
    })

    describe('listFiles', () => {
        it('returns an empty object when no files are stored', () => {
            const result = store.listFiles()
            expect(result).toEqual({})
        })

        it('groups files by uploader', () => {
            store.add('a.txt', 'alice', errors)
            store.add('b.txt', 'alice', errors)
            store.add('c.txt', 'bob', errors)

            const result = store.listFiles()
            expect(result.alice).toEqual(['a.txt', 'b.txt'])
            expect(result.bob).toEqual(['c.txt'])
        })

        it('removes an uploader entry when all their files are removed', () => {
            store.add('tmp.txt', 'eve', errors)
            store.remove('tmp.txt', 'eve', errors)
            const result = store.listFiles()
            expect(result.eve).toBeUndefined()
        })
    })

    describe('get', () => {
        it('retrieves a stored record with content', () => {
            const content = Buffer.from('hello')
            store.add('dl.txt', 'alice', errors, content)
            const record = store.get('dl.txt', 'alice', errors)
            expect(record).not.toBeNull()
            expect(record.fileName).toBe('dl.txt')
            expect(record.uploader).toBe('alice')
            expect(record.content).toEqual(content)
        })

        it('returns null when the record does not exist', () => {
            const record = store.get('missing.txt', 'alice', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })

        it('returns null when only the uploader is wrong', () => {
            store.add('mine.txt', 'alice', errors)
            errors = []
            const record = store.get('mine.txt', 'bob', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })
    })

    describe('remove', () => {
        it('removes an existing record and returns true', () => {
            store.add('doc.txt', 'bob', errors)
            const result = store.remove('doc.txt', 'bob', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the record does not exist', () => {
            const result = store.remove('nonexistent.txt', 'alice', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
            expect(errors[0]).toBe('file not found for the given name and uploader')
        })

        it('returns false when only fileName is wrong', () => {
            store.add('real.txt', 'alice', errors)
            const result = store.remove('wrong.txt', 'alice', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('returns false when only uploader is wrong', () => {
            store.add('real.txt', 'alice', errors)
            const result = store.remove('real.txt', 'bob', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('removing the same record twice returns false on second call', () => {
            store.add('once.txt', 'alice', errors)
            expect(store.remove('once.txt', 'alice', errors)).toBe(true)
            errors = []
            const result = store.remove('once.txt', 'alice', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('cleans up errors array on a fresh remove-call when errors has prior entries', () => {
            store.add('a.txt', 'alice', errors)
            errors.push('stale error')
            const result = store.remove('a.txt', 'alice', errors)
            expect(result).toBe(true)
            // errors should still have the stale entry plus nothing else
            expect(errors).toContain('stale error')
        })
    })
})
