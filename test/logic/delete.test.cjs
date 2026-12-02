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
const removeFile = require('../../logic/delete.cjs')

describe('logic/delete', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    it('removes an existing file and returns true', () => {
        addFile('delete-me.txt', 'delete-dave', errors)
        const result = removeFile('delete-me.txt', 'delete-dave', errors)
        expect(result).toBe(true)
        expect(errors).toHaveLength(0)
    })

    it('returns false when the file does not exist', () => {
        const result = removeFile('ghost.txt', 'delete-dave', errors)
        expect(result).toBe(false)
        expect(errors).toHaveLength(1)
        expect(errors[0]).toBe('file not found for the given name and uploader')
    })

    it('returns false when only the uploader differs', () => {
        addFile('only-alice.txt', 'delete-alice', errors)
        const result = removeFile('only-alice.txt', 'delete-bob', errors)
        expect(result).toBe(false)
        expect(errors).toHaveLength(1)
    })

    it('returns false when removing a twice-removed record', () => {
        addFile('twice.txt', 'delete-eve', errors)
        expect(removeFile('twice.txt', 'delete-eve', errors)).toBe(true)
        expect(removeFile('twice.txt', 'delete-eve', errors)).toBe(false)
    })
})
