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

// Expected digests were produced with b3sum, the reference implementation.
describe('algorithm/blake3', () => {
    describe('default digest', () => {
        it('hashes the empty input', () => {
            expect(hash('')).toBe('af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262')
        })

        it('hashes a short string', () => {
            expect(hash('abc')).toBe('6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85')
        })

        it('matches the reference across chunk boundaries', () => {
            expect(hash(Buffer.alloc(1024, 0x61))).toBe('5a1c9e5d85d9898297037e8e24f69bb0e604a84c91c3b3ef4784a374812900d9')
            expect(hash(Buffer.alloc(1025, 0x61))).toBe('c59d2e12583df14d951e757a42f1734d355c8c5b1db6b6a33ab2bfabeed40c7d')
            expect(hash(Buffer.alloc(3000, 0x62))).toBe('e5fb50ba8ea1fcffb7d9877ede5e78f73ecd1c7572e5b4e898ffae236cc996b1')
        })

        it('treats a string and its UTF-8 bytes alike', () => {
            expect(hash('abc')).toBe(hash(Buffer.from('abc')))
            expect(hash('文件')).toBe(hash(Buffer.from('文件')))
        })
    })

    describe('options', () => {
        it('extends the digest to the requested length', () => {
            expect(hash('abc', { length: 64 })).toBe(
                '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85' +
                '1fb250ae7393f5d02813b65d521a0d492d9ba09cf7ce7f4cffd900f23374bf0b'
            )
        })

        it('derives a key from a context string', () => {
            expect(hash('abc', { context: 'LanDropFlash test' })).toBe(
                '754813328d7d057a19210719cb52bc1b63662f2a9b946b0fba702a3d747f8741'
            )
        })

        it('keys the hash as a MAC', () => {
            const key = Buffer.from([...Array(32).keys()])
            expect(hash('abc', { key })).toBe('6da54495d8152f2bcba87bd7282df70901cdb66b4448ed5f4c7bd2852b8b5532')
        })

        it('returns the digest in the requested encoding', () => {
            const hex = hash('abc')
            const base64 = hash('abc', { encoding: 'base64' })
            const buffer = hash('abc', { encoding: 'buffer' })

            expect(base64).toBe('ZDezrDhGUTP/tjt1JzqNtUjFWEZdedsD/TWcbNW9nYU=')
            expect(Buffer.isBuffer(buffer)).toBe(true)
            expect(buffer.toString('hex')).toBe(hex)
        })
    })

    describe('validation', () => {
        it('rejects an unsupported input type', () => {
            expect(() => hash(42)).toThrow(TypeError)
        })

        it('rejects a key that is not 32 bytes', () => {
            expect(() => hash('abc', { key: Buffer.alloc(16) })).toThrow(TypeError)
        })

        it('rejects a key that is not bytes', () => {
            expect(() => hash('abc', { key: 'x'.repeat(32) })).toThrow(TypeError)
        })

        it('rejects key and context together', () => {
            expect(() => hash('abc', { key: Buffer.alloc(32), context: 'x' })).toThrow(TypeError)
        })

        it('rejects a non-positive digest length', () => {
            expect(() => hash('abc', { length: 0 })).toThrow(TypeError)
            expect(() => hash('abc', { length: 1.5 })).toThrow(TypeError)
        })

        it('rejects a digest longer than the implementation supports', () => {
            expect(() => hash('abc', { length: 65537 })).toThrow(TypeError)
        })

        it('rejects a context that is not a string', () => {
            expect(() => hash('abc', { context: Buffer.from('ctx') })).toThrow(TypeError)
        })

        it('rejects an unknown encoding', () => {
            expect(() => hash('abc', { encoding: 'binary' })).toThrow(TypeError)
        })
    })
})
