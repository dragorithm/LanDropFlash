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

const { addFile } = require('../../logic/upload.cjs')
const { getFile } = require('../../logic/download.cjs')

describe('logic/download', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    describe('getFile', () => {
        it('retrieves a stored file via the logic layer', () => {
            const content = Buffer.from('file data')
            addFile('notes.txt', 'alice', errors, content)
            const record = getFile('notes.txt', 'alice', errors)
            expect(record).not.toBeNull()
            expect(record.fileName).toBe('notes.txt')
            expect(record.content).toEqual(content)
        })

        it('returns null when the file does not exist', () => {
            const record = getFile('ghost.txt', 'alice', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })

        it('returns null when only the uploader differs', () => {
            addFile('mine.txt', 'alice', errors)
            errors = []
            const record = getFile('mine.txt', 'bob', errors)
            expect(record).toBeNull()
            expect(errors).toHaveLength(1)
        })
    })
})