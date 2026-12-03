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

const { classifyStreams } = require('../../algorithm/ffprobe.cjs')

describe('algorithm/ffprobe', () => {
    describe('classifyStreams', () => {
        it('classifies an audio-only stream list as Audio', () => {
            expect(classifyStreams([{ codec_type: 'audio' }])).toBe('Audio')
        })

        it('classifies any video stream as Multimedia', () => {
            expect(classifyStreams([{ codec_type: 'video' }])).toBe('Multimedia')
        })

        it('classifies audio with attached cover art as AudioImage', () => {
            const streams = [
                { codec_type: 'audio' },
                { codec_type: 'video', disposition: { attached_pic: 1 } },
            ]
            expect(classifyStreams(streams)).toBe('AudioImage')
        })

        it('keeps a real video track as Multimedia', () => {
            const streams = [
                { codec_type: 'audio' },
                { codec_type: 'video', disposition: { attached_pic: 0 } },
            ]
            expect(classifyStreams(streams)).toBe('Multimedia')
        })

        it('prefers Multimedia when cover art and a real video both exist', () => {
            const streams = [
                { codec_type: 'audio' },
                { codec_type: 'video', disposition: { attached_pic: 1 } },
                { codec_type: 'video', disposition: { attached_pic: 0 } },
            ]
            expect(classifyStreams(streams)).toBe('Multimedia')
        })

        it('ignores subtitle-only streams', () => {
            expect(classifyStreams([{ codec_type: 'subtitle' }])).toBeNull()
        })

        it('returns null when the stream list is missing', () => {
            expect(classifyStreams(undefined)).toBeNull()
        })
    })
})
