import type { ManualPage, Paragraph } from './documentFormat'

// Ranges always point into the *original* paragraph, never an edited copy.
export interface Fragment {
  paragraphIndex: number
  start: number
  end: number
  // The slot at end belongs to the next sheet, even for a trailing empty line.
  continues?: boolean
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
  if (!part || index < part.start || index > part.end) return null
  const paragraph = page[paragraphIndex]
  if (index === part.end && (part.continues || (index > 0 && paragraph[index - 1].type !== 'BREAK'))) return null
  let cut = index
  if (index < part.end && isMelisma(paragraph[index])) {
    while (cut > part.start && isMelisma(paragraph[cut - 1])) cut -= 1
    if (cut > part.start && paragraph[cut - 1].type === 'KRUK') cut -= 1
  }
  // If the whole chant is taller than a sheet, split at the original visual row.
  if (!pos && cut === part.start) cut = index
  if (cut > part.start && paragraph[cut - 1].type === 'BUCVICA') cut -= 1
  if (!pos && cut === part.start) return null
  const head = sheet.slice(0, pos)
  if (cut > part.start) head.push({ ...part, end: cut, continues: true })
  const tail = sheet.slice(pos)
  tail[0] = { ...part, start: cut }
  return [head, tail]
}

// Removing a physical sheet is an explicit content edit. A split paragraph
// retains both its prefix and suffix when the middle sheet is removed.
export function withoutSheet(page: ManualPage, sheet: Sheet): ManualPage {
  const remaining = page.slice()
  for (let i = sheet.length - 1; i >= 0; i -= 1) {
    const { paragraphIndex, start, end, continues } = sheet[i]
    const paragraph = page[paragraphIndex]
    if (!start && end === paragraph.length && !continues) {
      remaining.splice(paragraphIndex, 1)
    } else {
      // Removing the final line also removes the break that introduced it.
      const from = end === paragraph.length && !continues && paragraph[start - 1]?.type === 'BREAK' ? start - 1 : start
      remaining[paragraphIndex] = paragraph.slice(0, from).concat(paragraph.slice(end))
    }
  }
  return remaining
}
