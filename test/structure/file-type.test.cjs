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

const FileType = require('../../structure/file-type.cjs')

describe('file-type', () => {
    it('exposes the stored strings', () => {
        expect(FileType.file).toBe('File')
        expect(FileType.text).toBe('Text')
        expect(FileType.image).toBe('Image')
        expect(FileType.textImage).toBe('TextImage')
        expect(FileType.audio).toBe('Audio')
        expect(FileType.audioImage).toBe('AudioImage')
        expect(FileType.multimedia).toBe('Multimedia')
    })

    it('cannot be changed', () => {
        expect(Object.isFrozen(FileType)).toBe(true)
    })
})
