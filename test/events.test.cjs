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

const events = require('../events.cjs')

/**
 * Build a fake response with the surface that events.cjs uses.
 *
 * @param {(frame: string) => void} [write] - Overrides the default recorder
 * @returns {object} Fake response
 */
function fakeStream(write) {
    return {
        destroyed: false,
        writableEnded: false,
        written: [],
        on() {},
        write(frame) {
            if (write) {
                write(frame)
                return
            }
            this.written.push(frame)
        },
    }
}

describe('events', () => {
    it('writes the files notification to every subscriber', () => {
        const first = fakeStream()
        const second = fakeStream()
        events.subscribe(first)
        events.subscribe(second)

        events.broadcast()

        expect(first.written).toContain('event: files\ndata: {}\n\n')
        expect(second.written).toContain('event: files\ndata: {}\n\n')
    })

    it('drops a stream whose write throws and keeps notifying the rest', () => {
        const broken = fakeStream(() => {
            throw new Error('stream is gone')
        })
        const healthy = fakeStream()
        events.subscribe(broken)
        events.subscribe(healthy)

        const before = events.size()
        expect(() => events.broadcast()).not.toThrow()

        expect(healthy.written).toContain('event: files\ndata: {}\n\n')
        expect(events.size()).toBe(before - 1)
    })

    it('removes a destroyed stream without writing to it', () => {
        const dead = fakeStream()
        dead.destroyed = true
        const healthy = fakeStream()
        events.subscribe(dead)
        events.subscribe(healthy)

        events.broadcast()

        expect(dead.written).toHaveLength(0)
        expect(healthy.written).toContain('event: files\ndata: {}\n\n')
    })
})
