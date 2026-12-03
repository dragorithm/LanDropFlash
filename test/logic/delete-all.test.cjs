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
const { listFiles } = require('../../logic/files.cjs')
const deleteAll = require('../../logic/delete-all.cjs')

describe('logic/delete-all', () => {
    it('removes every stored file and returns the count', () => {
        addFile('one.txt', 'all-dave', [])
        addFile('two.txt', 'all-erin', [])

        expect(deleteAll()).toBe(2)
        expect(listFiles()).toEqual({})
    })

    it('returns 0 when the store is already empty', () => {
        expect(deleteAll()).toBe(0)
    })
})
