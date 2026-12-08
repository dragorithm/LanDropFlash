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

const { add, fillDetails } = require('../../logic/upload.cjs')
const list = require('../../logic/files.cjs')

describe('logic/files', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    describe('list', () => {
        it('returns an object with uploader keys', () => {
            const result = list()
            expect(result).toEqual(expect.any(Object))
        })

        it('groups file summaries by uploader via the logic layer', () => {
            add('x.pdf', 'logic-list-alice', errors)
            add('y.pdf', 'logic-list-alice', errors)
            add('z.txt', 'logic-list-bob', errors)

            const result = list()
            expect(result['logic-list-alice']).toEqual([
                { name: 'x.pdf', date: expect.any(Number), type: 'File' },
                { name: 'y.pdf', date: expect.any(Number), type: 'File' },
            ])
            expect(result['logic-list-bob']).toEqual([{ name: 'z.txt', date: expect.any(Number), type: 'File' }])
        })

        it('exposes the digest and size once they are filled in', async () => {
            const content = Buffer.from('hello')
            add('hashed.txt', 'logic-hash', errors, content)
            expect(await fillDetails('hashed.txt', 'logic-hash', content, errors)).toBe(true)

            const [entry] = list()['logic-hash']
            expect(entry.hash).toHaveLength(64)
            expect(entry.size).toBe(content.length)
        })
    })
})
