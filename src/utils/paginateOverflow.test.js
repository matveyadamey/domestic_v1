import {
  mergeMelismaParagraphs,
  prepareLoadedSyllables,
} from './paginateOverflow'

const kruk = (value, text = 'а') => ({ type: 'KRUK', value, text })
const dash = value => ({ type: 'KRUK', value, text: '-' })

describe('paginateOverflow', () => {
  describe('mergeMelismaParagraphs', () => {
    it('appends melisma-starting paragraph to previous', () => {
      const pages = [[
        [kruk('A', 'те')],
        [dash('B'), dash('C')],
      ]]
      const out = mergeMelismaParagraphs(pages)
      expect(out[0]).toHaveLength(1)
      expect(out[0][0].map(s => s.text)).toEqual(['те', '-', '-'])
    })

    it('leaves non-melisma paragraphs alone', () => {
      const pages = [[[kruk('A')], [kruk('B', 'бо')]]]
      expect(mergeMelismaParagraphs(pages)).toEqual(pages)
    })
  })

  describe('prepareLoadedSyllables', () => {
    it('preserves repeated glyphs, different lyrics, melismas and page boundaries', () => {
      const pages = [
        [[kruk('X', 'а'), dash('X')], [dash('X'), kruk('X', 'бо')]],
        [[kruk('X', 'го')]],
      ]
      expect(prepareLoadedSyllables(pages)).toEqual([
        [[kruk('X', 'а'), dash('X'), dash('X'), kruk('X', 'бо')]],
        [[kruk('X', 'го')]],
      ])
    })
  })
})
