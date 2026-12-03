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

const { addFile, fillDetails, detectType } = require('../../logic/upload.cjs')
const { listFiles } = require('../../logic/files.cjs')

describe('logic/upload', () => {
    describe('detectType', () => {
        it('returns Text for a text file', () => {
            expect(detectType('notes.txt', Buffer.from('hello'))).toBe('Text')
        })

        it('returns TextImage for a text SVG, whatever the suffix case', () => {
            const content = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
            expect(detectType('drawing.svg', content)).toBe('TextImage')
            expect(detectType('DRAWING.SVG', content)).toBe('TextImage')
        })

        it('returns Image for an image media type', () => {
            expect(detectType('photo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe('Image')
        })

        it('returns File when neither text nor an image type applies', () => {
            expect(detectType('blob.unknownext', Buffer.from([0x00, 0xff]))).toBe('File')
        })
    })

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
        it('stores the digest and size of a stored file', async () => {
            const content = Buffer.from('abc')
            addFile('fill.txt', 'fill-ok', errors, content)

            expect(await fillDetails('fill.txt', 'fill-ok', content, errors)).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the stored content was replaced meanwhile', async () => {
            const first = Buffer.from('first')
            const second = Buffer.from('second')
            addFile('race.txt', 'fill-race', errors, first)
            addFile('race.txt', 'fill-race', errors, second)

            expect(await fillDetails('race.txt', 'fill-race', first, errors)).toBe(false)
        })

        it('reports a missing file', async () => {
            expect(await fillDetails('ghost.txt', 'fill-missing', Buffer.from('x'), errors)).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('classifies text content as Text', async () => {
            const content = Buffer.from('hello world')
            addFile('note.txt', 'type-text', errors, content)
            await fillDetails('note.txt', 'type-text', content, errors)

            expect(listFiles()['type-text'][0].type).toBe('Text')
        })

        it('classifies binary content as File', async () => {
            const content = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0xff])
            addFile('blob.bin', 'type-binary', errors, content)
            await fillDetails('blob.bin', 'type-binary', content, errors)

            expect(listFiles()['type-binary'][0].type).toBe('File')
        })

        it('classifies an armoured .sig as Text', async () => {
            const content = Buffer.from(
                '-----BEGIN PGP SIGNATURE-----\n\niQIzBAABCAAdFiEE\n-----END PGP SIGNATURE-----\n'
            )
            addFile('armoured.sig', 'type-armoured-sig', errors, content)
            await fillDetails('armoured.sig', 'type-armoured-sig', content, errors)

            expect(listFiles()['type-armoured-sig'][0].type).toBe('Text')
        })

        it('classifies a binary .sig as File', async () => {
            const content = Buffer.from([0x89, 0x01, 0x0d, 0x03, 0x00, 0xff])
            addFile('binary.sig', 'type-binary-sig', errors, content)
            await fillDetails('binary.sig', 'type-binary-sig', content, errors)

            expect(listFiles()['type-binary-sig'][0].type).toBe('File')
        })

        it('classifies an image media type as Image', async () => {
            const content = Buffer.from([0x89, 0x50, 0x4e, 0x47])
            addFile('photo.png', 'type-image', errors, content)
            await fillDetails('photo.png', 'type-image', content, errors)

            expect(listFiles()['type-image'][0].type).toBe('Image')
        })

        it('classifies a text SVG as TextImage', async () => {
            const content = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
            addFile('drawing.svg', 'type-svg', errors, content)
            await fillDetails('drawing.svg', 'type-svg', content, errors)

            expect(listFiles()['type-svg'][0].type).toBe('TextImage')
        })

        it('recognises the SVG suffix regardless of case', async () => {
            const content = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
            addFile('DRAWING.SVG', 'type-svg-case', errors, content)
            await fillDetails('DRAWING.SVG', 'type-svg-case', content, errors)

            expect(listFiles()['type-svg-case'][0].type).toBe('TextImage')
        })

        it('keeps an unknown suffix as File', async () => {
            const content = Buffer.from([0x00, 0x01, 0xff])
            addFile('blob.unknownext', 'type-unknown', errors, content)
            await fillDetails('blob.unknownext', 'type-unknown', content, errors)

            expect(listFiles()['type-unknown'][0].type).toBe('File')
        })
    })
})
