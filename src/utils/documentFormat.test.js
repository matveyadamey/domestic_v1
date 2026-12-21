import { COMPOSITIONS, KRUKI } from '../res'
import { DEFAULT_PAPER_STYLE, readScore } from './documentFormat'

const kruk = value => ({ type: 'KRUK', value, text: '-' })

describe('readScore', () => {
  it('preserves the glyphs and notes of every catalog symbol and composition', () => {
    const catalog = KRUKI.map(group => group.value.map(symbol => ({ ...symbol, type: 'KRUK' })))
    const compositions = []
    COMPOSITIONS.forEach(group => group.value.forEach((composition) => {
      compositions.push(composition.value.map((value, i) => ({
        ...kruk(value),
        name: composition.name,
        notes: composition.valueNotes[i],
        notesFixed: true,
      })))
    }))
    const pages = [catalog, compositions]
    expect(readScore(JSON.parse(JSON.stringify(pages))).syllables).toEqual(pages)
  })

  it('repairs only broken spans, keeping repeated signs, text and empty paragraphs and pages', () => {
    const value = "<span class='red'>ö</span><{4"
    const text = '<span<span < 2 & <img src=x>'
    const title = { type: 'TEXT', text }
    const first = { ...kruk(`<span ${value}`), text, name: null, pitch: null, opts: null }
    const second = kruk(`<span${value}`)
    const pages = [[], [[title, first], [], [second, second]]]
    expect(readScore(pages)).toEqual({
      syllables: [[], [[title, { ...first, value }], [], [kruk(value), kruk(value)]]],
      paperStyle: undefined,
      showPagination: undefined,
      showDvoeznamennik: undefined,
    })
    expect(first.value).toBe(`<span ${value}`)
    expect(first.text).toBe(text)
    expect(title.text).toBe(text)
  })

  it('keeps form strings, numeric settings and explicit false flags', () => {
    const score = {
      syllables: [[[{ type: 'BUCVICA', text: 'А' }, { type: 'BREAK' }]]],
      paperStyle: { ...DEFAULT_PAPER_STYLE, fontSize: '40.5', staffTextGap: 0 },
      showPagination: false,
      showDvoeznamennik: false,
    }
    expect(readScore(score)).toEqual(score)
    expect(readScore({ syllables: [[]], paperStyle: { textSize: '12' } }).paperStyle)
      .toEqual({ textSize: '12' })
  })

  it('rejects empty wrappers, malformed pages and bad fields instead of dropping them', () => {
    const invalid = [
      null, {}, [], { syllables: [] }, [{ syllables: [[]] }], [[], [null]], [[[]], [[null]]],
      [[[{}]]], [[[{ type: 'TEXT' }]]], [[[{ type: 'BUCVICA', text: {} }]]],
      [[[{ type: 'KRUK' }]]], [[[kruk(['X'])]]], [[[{ ...kruk('X'), opts: [{}] }]]],
      [[[{ ...kruk('X'), notes: [] }]]], [[[{ ...kruk('X'), notesFixed: 'true' }]]],
      { syllables: [[]], showPagination: 1 }, { syllables: [[]], showDvoeznamennik: 'false' },
      { syllables: [[]], paperStyle: [] }, { syllables: [[]], paperStyle: { textSize: '12px' } },
      { syllables: [[]], paperStyle: { fontSize: 81 } },
    ]
    invalid.forEach(value => expect(() => readScore(value)).toThrow(/[а-я]/i))
  })

  it('rejects foreign tags, extra attributes, unknown classes and unbalanced spans', () => {
    const unsafe = [
      '<img src=x onerror=alert(1)>', '<{4<SVG/onload=alert(1)>', 'X<!--comment-->',
      "<span <span class='red' onclick='alert(1)'>ö</span>",
      '<span class="red evil">ö</span>', '<span style="color:red">ö</span>',
      "<span class='red'><b>X</b></span>", "<span class='red'>ö", 'X</span>',
    ]
    unsafe.forEach(value => expect(() => readScore([[[kruk(value)]]])).toThrow(/разметка/))
  })
})
