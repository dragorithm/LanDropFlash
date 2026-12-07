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

const hash = require('../../algorithm/blake3.cjs')
const hashAsync = require('../../algorithm/hash-async.cjs')

describe('algorithm/hash-async', () => {
    it('hashes a small buffer on the worker', async () => {
        const content = Buffer.from('hello world')

        expect(await hashAsync(content)).toEqual({
            hash: hash(content),
            size: content.length,
        })
    })

    it('matches the one-shot digest when the input spans several chunks', async () => {
        const content = Buffer.alloc(9 * 1024 * 1024, 0x5a)

        expect(await hashAsync(content)).toEqual({
            hash: hash(content),
            size: content.length,
        })
    })

    it('hashes empty content', async () => {
        const content = Buffer.alloc(0)

        expect(await hashAsync(content)).toEqual({
            hash: hash(content),
            size: 0,
        })
    })

    it('serves several jobs queued at once', async () => {
        const first = Buffer.from('first')
        const second = Buffer.alloc(10 * 1024 * 1024, 0x2a)

        expect(await Promise.all([hashAsync(first), hashAsync(second)])).toEqual([
            { hash: hash(first), size: first.length },
            { hash: hash(second), size: second.length },
        ])
    })

    it('leaves the hashed content in place for downloads', async () => {
        const content = Buffer.from('keep me')

        await hashAsync(content)

        expect(content.toString()).toBe('keep me')
        expect(content.byteLength).toBe(7)
    })
})
