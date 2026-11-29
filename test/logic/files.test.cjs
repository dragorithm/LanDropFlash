const { addFile } = require('../../logic/upload.cjs')
const { listFiles } = require('../../logic/files.cjs')

describe('logic/files', () => {
    /** @type {string[]} */
    let errors

    beforeEach(() => {
        errors = []
    })

    describe('listFiles', () => {
        it('returns an object with uploader keys', () => {
            const result = listFiles()
            expect(result).toEqual(expect.any(Object))
        })

        it('groups files by uploader via the logic layer', () => {
            addFile('x.pdf', 'list-test-alice', errors)
            addFile('y.pdf', 'list-test-alice', errors)
            addFile('z.txt', 'list-test-bob', errors)

            const result = listFiles()
            expect(result['list-test-alice']).toEqual(['x.pdf', 'y.pdf'])
            expect(result['list-test-bob']).toEqual(['z.txt'])
        })
    })
})