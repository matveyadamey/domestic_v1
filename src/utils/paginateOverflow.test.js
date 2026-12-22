import {
  findSpillElement,
  mergeMelismaParagraphs,
  prepareLoadedSyllables,
} from './paginateOverflow'

const kruk = (value, text = 'а') => ({ type: 'KRUK', value, text })
const dash = value => ({ type: 'KRUK', value, text: '-' })

describe('paginateOverflow', () => {
  describe('findSpillElement', () => {
    function box(parent, top, bottom, className = '') {
      const node = document.createElement('div')
      node.className = className
      node.getBoundingClientRect = () => ({ top, bottom })
      if (parent) {
        node.dataset.paginateItem = '1'
        parent.appendChild(node)
      }
      return node
    }

    it('keeps an oversized first row intact but moves every following row', () => {
      const sheet = box(null, 0, 1000)
      box(sheet, 10, 1120)
      box(sheet, 10, 1050)
      expect(findSpillElement(sheet)).toBeNull()
      const next = box(sheet, 1130, 1260)
      box(sheet, 1130, 1250)
      expect(findSpillElement(sheet)).toBe(next)
    })

    it('counts an isolated initial but not a gutter initial attached to a sign', () => {
      const sheet = box(null, 0, 1000)
      box(sheet, 10, 900)
      box(sheet, 910, 1020, 'syllable bucvica')
      const sign = box(sheet, 910, 1070, 'syllable')
      expect(findSpillElement(sheet)).toBe(sign)
      const line = sheet.appendChild(document.createElement('div'))
      line.className = 'score-line score-line--initial'
      sign.remove()
      const initial = box(line, 910, 1040, 'syllable bucvica')
      expect(findSpillElement(sheet)).toBe(initial)
    })
  })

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
