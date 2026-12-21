import type { ManualPage, Paragraph } from './documentFormat'

// Ranges always point into the *original* paragraph, never an edited copy.
export interface Fragment {
  paragraphIndex: number
  start: number
  end: number
}
export type Sheet = Fragment[]

export function firstSheet(page: ManualPage): Sheet {
  return page.map((paragraph, paragraphIndex) => ({ paragraphIndex, start: 0, end: paragraph.length }))
}

function isMelisma(item: Paragraph[number]) {
  return item.type === 'KRUK' && (!item.text || item.text === '-')
}

export function splitSheet(page: ManualPage, sheet: Sheet, paragraphIndex: number, index: number): [Sheet, Sheet] | null {
  const pos = sheet.findIndex(part => part.paragraphIndex === paragraphIndex)
  const part = sheet[pos]
  if (!part || index < part.start || index >= part.end) return null
  const paragraph = page[paragraphIndex]
  let cut = index
  if (isMelisma(paragraph[index])) {
    while (cut > part.start && isMelisma(paragraph[cut - 1])) cut -= 1
    if (cut > part.start && paragraph[cut - 1].type === 'KRUK') cut -= 1
  }
  // If the whole chant is taller than a sheet, split at the original visual row.
  if (!pos && cut === part.start) cut = index
  if (cut > part.start && paragraph[cut - 1].type === 'BUCVICA') cut -= 1
  if (!pos && cut === part.start) return null
  const head = sheet.slice(0, pos)
  if (cut > part.start) head.push({ ...part, end: cut })
  const tail = sheet.slice(pos)
  tail[0] = { ...part, start: cut }
  return [head, tail]
}

// Removing a physical sheet is an explicit content edit. A split paragraph
// retains both its prefix and suffix when the middle sheet is removed.
export function withoutSheet(page: ManualPage, sheet: Sheet): ManualPage {
  const remaining = page.slice()
  for (let i = sheet.length - 1; i >= 0; i -= 1) {
    const { paragraphIndex, start, end } = sheet[i]
    const paragraph = page[paragraphIndex]
    if (!start && end === paragraph.length) remaining.splice(paragraphIndex, 1)
    else remaining[paragraphIndex] = paragraph.slice(0, start).concat(paragraph.slice(end))
  }
  return remaining
}
