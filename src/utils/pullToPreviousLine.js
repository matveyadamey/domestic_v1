/**
 * How many leading syllables fit into freeWidth (px), given their layout widths.
 */
export function countFittingSyllables(widths, freeWidth) {
  if (!Array.isArray(widths) || freeWidth == null || freeWidth <= 0) return 0
  let left = freeWidth
  let n = 0
  for (let i = 0; i < widths.length; i += 1) {
    const w = Number(widths[i]) || 0
    if (w <= left + 0.5) {
      left -= w
      n += 1
    } else {
      break
    }
  }
  return n
}

/**
 * Free px on the last visual row of a .paragraph element.
 */
export function remainingWidthOnLastRow(paraEl) {
  if (!paraEl) return 0
  const end = paraEl.querySelector('.score-line:last-child > .insert-caret-end')
  if (!end) return 0
  return Math.max(0, end.parentElement.getBoundingClientRect().right - end.getBoundingClientRect().left)
}

/**
 * Outer width of a syllable column including horizontal margin.
 */
export function syllableLayoutWidth(el) {
  if (!el) return 0
  const style = window.getComputedStyle(el)
  const ml = parseFloat(style.marginLeft) || 0
  const mr = parseFloat(style.marginRight) || 0
  return el.getBoundingClientRect().width + ml + mr
}

/**
 * Find .paragraph DOM node for page/paragraph indices.
 */
export function findParagraphElement(pageIndex, paragraphIndex, last = false) {
  const parts = document.querySelectorAll(
    `.paragraphWrapper[data-page="${pageIndex}"][data-paragraph="${paragraphIndex}"] > .paragraph`,
  )
  return parts[last ? parts.length - 1 : 0] || null
}
