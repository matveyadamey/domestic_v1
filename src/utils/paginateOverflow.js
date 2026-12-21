/**
 * Auto-paginate A4 sheets after layout (staff makes hook-only JSON taller).
 *
 * - Cut only on visual row boundaries (never mid-line).
 * - Spill the first row whose bottom exceeds the page content limit.
 * - Position, not glyph equality, determines which items move.
 */
import { applyCompositionNotesToParagraph } from './resolveNotes'

const FOOTER_RESERVE_PX = 44
const OVERFLOW_TOLERANCE_PX = 24
/** Cluster syllables on the same flex wrap row (tops align under flex-start). */
const ROW_TOP_TOLERANCE_PX = 28

function pageContentLimit(pageEl) {
  const pageRect = pageEl.getBoundingClientRect()
  const padBottom = parseFloat(window.getComputedStyle(pageEl).paddingBottom) || 0
  return pageRect.bottom - padBottom - FOOTER_RESERVE_PX
}

function isDashText(text) {
  return text === '-' || text === '' || text == null
}


/** Only legacy imports need missing composition notes filled in. */
export function prepareLoadedSyllables(syllables) {
  return mergeMelismaParagraphs(syllables)
    .map(page => page.map(applyCompositionNotesToParagraph))
}

/**
 * If a paragraph starts with textless melisma («-»), append it to the
 * previous paragraph so «тЕ» and the following chant stay on one flex row.
 */
export function mergeMelismaParagraphs(syllables) {
  const pages = syllables.map(page => page.slice())

  pages.forEach((page) => {
    if (!Array.isArray(page)) return
    let i = 0
    while (i < page.length - 1) {
      const cur = page[i]
      const next = page[i + 1]
      if (!Array.isArray(cur) || !cur.length || !Array.isArray(next) || !next.length) {
        i += 1
        continue
      }
      const first = next[0]
      const nextStartsMelisma = first
        && first.type === 'KRUK'
        && isDashText(first.text)
      if (nextStartsMelisma) {
        page[i] = cur.concat(next)
        page.splice(i + 1, 1)
        continue
      }
      i += 1
    }
  })

  return pages
}

export function findSpillElement(pageEl) {
  if (!pageEl) return null

  const items = pageEl.querySelectorAll('[data-paginate-item="1"]')
  if (items.length < 2) return null
  const limit = pageContentLimit(pageEl) + OVERFLOW_TOLERANCE_PX
  // Flex rows follow source order. Stop at the first overflow, without
  // sorting or re-measuring the rest of a long paragraph.
  let row
  let rowTop
  for (const item of items) {
    const { top, bottom } = item.getBoundingClientRect()
    if (!row || Math.abs(top - rowTop) >= ROW_TOP_TOLERANCE_PX) {
      row = item
      rowTop = top
    }
    if (bottom > limit) return row === items[0] ? null : row
  }

  return null
}
