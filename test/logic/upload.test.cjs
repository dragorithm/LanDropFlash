const { addFile, removeFile } = require('../../logic/upload.cjs')

describe('logic/upload', () => {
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

    describe('removeFile', () => {
        it('removes an existing file and returns true', () => {
            addFile('delete-me.txt', 'dave', errors)
            errors = []
            const result = removeFile('delete-me.txt', 'dave', errors)
            expect(result).toBe(true)
            expect(errors).toHaveLength(0)
        })

        it('returns false when the file does not exist', () => {
            const result = removeFile('ghost.txt', 'dave', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
            expect(errors[0]).toBe('file not found for the given name and uploader')
        })

        it('returns false when only the uploader differs', () => {
            addFile('only-alice.txt', 'alice', errors)
            errors = []
            const result = removeFile('only-alice.txt', 'bob', errors)
            expect(result).toBe(false)
            expect(errors).toHaveLength(1)
        })

        it('returns false when removing a twice-removed record', () => {
            addFile('twice.txt', 'eve', errors)
            expect(removeFile('twice.txt', 'eve', errors)).toBe(true)
            errors = []
            expect(removeFile('twice.txt', 'eve', errors)).toBe(false)
        })
    })
})