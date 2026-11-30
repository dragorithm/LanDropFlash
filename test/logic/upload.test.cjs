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

const { addFile, fillDetails, removeFile } = require('../../logic/upload.cjs')

describe('logic/upload', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    describe('addFile', () => {
        it('adds a file via the logic layer and returns true', () => {
            const result = addFile('report.pdf', 'charlie', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('overwrites an existing record silently (no error)', () => {
            addFile('report.pdf', 'charlie', errors)
            errors = []
            const result = addFile('report.pdf', 'charlie', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('accepts files with the same name from different uploaders', () => {
            expect(addFile('shared.txt', 'alice', errors)).toBe(true)
            expect(addFile('shared.txt', 'bob', errors)).toBe(true)
        })

        it('does not modify errors when successful', () => {
            errors.push('pre-existing')
            const result = addFile('clean.txt', 'alice', errors)
            expect(result).toBe(true)
            expect(errors).toEqual(['pre-existing'])
        })
    })

    describe('fillDetails', () => {
        it('stores the digest and size of a stored file', () => {
            const content = Buffer.from('abc')
            addFile('fill.txt', 'fill-ok', errors, content)

            expect(fillDetails('fill.txt', 'fill-ok', content, errors)).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the stored content was replaced meanwhile', () => {
            const first = Buffer.from('first')
            const second = Buffer.from('second')
            addFile('race.txt', 'fill-race', errors, first)
            addFile('race.txt', 'fill-race', errors, second)

            expect(fillDetails('race.txt', 'fill-race', first, errors)).toBe(false)
        })

        it('reports a missing file', () => {
            expect(fillDetails('ghost.txt', 'fill-missing', Buffer.from('x'), errors)).toBe(false)
            expect(errors).toHaveLength(1)
        })
    })

    describe('removeFile', () => {
        it('removes an existing file and returns true', () => {
            addFile('delete-me.txt', 'dave', errors)
            errors = []
            const result = removeFile('delete-me.txt', 'dave', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the file does not exist', () => {
            const result = removeFile('ghost.txt', 'dave', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
            expect(errors[0]).toBe('file not found for the given name and uploader')
        })

        it('returns false when only the uploader differs', () => {
            addFile('only-alice.txt', 'alice', errors)
            errors = []
            const result = removeFile('only-alice.txt', 'bob', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('returns false when removing a twice-removed record', () => {
            addFile('twice.txt', 'eve', errors)
            expect(removeFile('twice.txt', 'eve', errors)).toBe(true)
            errors = []
            expect(removeFile('twice.txt', 'eve', errors)).toBe(false)
        })
    })
})
