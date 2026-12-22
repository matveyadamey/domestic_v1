import { firstSheet, splitSheet, withoutSheet } from './sheetLayout'

const sign = text => ({ type: 'KRUK', value: 'X', text })
const read = (page, sheets) => sheets.flatMap(sheet => sheet.flatMap(({ paragraphIndex, start, end }) => page[paragraphIndex].slice(start, end)))

it('keeps repeated signs and logical coordinates through multiple visual breaks', () => {
  const page = [[sign('А'), sign('Б'), sign('Б'), sign('Б'), sign('В')], [sign('Б')]]
  const [a, tail] = splitSheet(page, firstSheet(page), 0, 1)
  const [b, c] = splitSheet(page, tail, 0, 3)
  expect(read(page, [a, b, c])).toEqual(page.flat())
  expect(withoutSheet(page, b)).toEqual([[sign('А'), sign('Б'), sign('В')], [sign('Б')]])
  expect(page[0]).toHaveLength(5)
})

it('moves the lead with a melisma, but permits an oversized chant to span sheets', () => {
  const page = [[sign('А'), sign('Б'), sign('-'), sign('-'), sign('-')]]
  const [first, rest] = splitSheet(page, firstSheet(page), 0, 2)
  expect(read(page, [first])).toEqual([sign('А')])
  const [mid, last] = splitSheet(page, rest, 0, 4)
  expect(read(page, [mid, last])).toEqual(page[0].slice(1))
  expect(read(page, [last])).toEqual([sign('-')])
})

it('moves the last empty line to the next sheet without duplicating or losing the break', () => {
  const br = { type: 'BREAK' }
  const page = [[sign('А'), br, br]]
  const [head, tail] = splitSheet(page, firstSheet(page), 0, 3)
  expect(read(page, [head, tail])).toEqual(page[0])
  expect(splitSheet(page, head, 0, 3)).toBeNull()
  expect(splitSheet(page, tail, 0, 3)).toBeNull()
  expect(withoutSheet(page, tail)).toEqual([[sign('А'), br]])
  expect(withoutSheet(page, head)).toEqual([[]])
})

it('allows an empty paragraph on the next sheet, but not a phantom row after a sign', () => {
  const page = [[sign('А')], []]
  expect(splitSheet(page, firstSheet(page), 0, 1)).toBeNull()
  const [, tail] = splitSheet(page, firstSheet(page), 1, 0)
  expect(withoutSheet(page, tail)).toEqual([[sign('А')]])
})

it('never strands a drop capital or creates an infinite chain of empty sheets', () => {
  const initial = { type: 'BUCVICA', text: 'Б' }
  const page = [[initial, sign('ог'), initial, sign('а')]]
  expect(splitSheet(page, firstSheet(page), 0, 1)).toBeNull()
  const [first, last] = splitSheet(page, firstSheet(page), 0, 3)
  expect(read(page, [first])).toEqual([initial, sign('ог')])
  expect(read(page, [last])).toEqual([initial, sign('а')])
})
