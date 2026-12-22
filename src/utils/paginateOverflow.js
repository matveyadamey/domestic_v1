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
// Flex-start aligns tops exactly; a short empty line is still a separate row.
const ROW_TOP_TOLERANCE_PX = 1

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

function fitTitle(item, limit) {
  let high = parseFloat(window.getComputedStyle(item).fontSize)
  let low = 0
  while (high - low > 0.1) {
    const size = (low + high) / 2
    item.style.setProperty('--fitted-title-size', `${size}px`)
    if (item.getBoundingClientRect().bottom > limit) high = size
    else low = size
  }
  item.style.setProperty('--fitted-title-size', `${low}px`)
}

export function findSpillElement(pageEl) {
  if (!pageEl) return null

  const items = pageEl.querySelectorAll('[data-paginate-item="1"]')
  if (!items.length) return null
  const limit = pageContentLimit(pageEl) + OVERFLOW_TOLERANCE_PX
  // Flex rows follow source order. Stop at the first overflow, without
  // sorting or re-measuring the rest of a long paragraph.
  let firstRow
  let row
  let rowTop
  for (const item of items) {
    if (item.classList.contains('bucvica') && !item.parentElement.classList.contains('score-line--initial')) continue
    const { top, bottom } = item.getBoundingClientRect()
    if (!row || Math.abs(top - rowTop) >= ROW_TOP_TOLERANCE_PX) {
      row = item
      rowTop = top
      firstRow ??= row
    }
    if (bottom <= limit) continue
    if (row !== firstRow) return row
    // An indivisible first row cannot spill to another empty sheet. Fit a
    // multiline title to A4, then keep looking for the next row to move.
    if (item.classList.contains('text-line')) fitTitle(item, limit)
  }

  return null
}
