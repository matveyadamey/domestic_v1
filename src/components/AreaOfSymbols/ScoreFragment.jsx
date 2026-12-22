import React, { memo } from 'react'
import { Bucvica, Syllable, Text } from '../../containers'
import { Paragraph, RemoveParagraphButton, InsertCaret } from '../index'
import { resolveParagraphMusic } from '../../utils/resolveNotes'

// A BREAK ends a flex container, not a row of its own. Its insertion slot
// belongs to the preceding line; the next slot starts at the left margin.
function ScoreFragment({ paragraph, pageIndex, paragraphIndex, start, end, continues, caret, caretAtRowEnd,
  onLineClick, actions, staff, style }) {
  const music = staff ? resolveParagraphMusic(paragraph) : null
  const lines = []
  let lineStart = start
  for (let stop = start; stop <= end; stop += 1) {
    const hasBreak = stop < end
    if (hasBreak && paragraph[stop].type !== 'BREAK') continue
    // The following line already starts on the next physical sheet.
    if (!hasBreak && lineStart === end && continues) break

    const nodes = []
    let titleRows
    let standaloneInitial = false
    for (let index = lineStart; index < stop; index += 1) {
      const { type, text, value } = paragraph[index]
      const position = { pageIndex, paragraphIndex, index, showCaretBefore: !caretAtRowEnd && caret === index }
      if (type === 'TEXT') {
        nodes.push(<Text key={index} {...position} text={text} />)
      } else if (type === 'BUCVICA') {
        if (titleRows == null) {
          titleRows = 0
          let i = lineStart
          for (; i < stop && paragraph[i].type !== 'KRUK'; i += 1) {
            if (paragraph[i].type === 'TEXT') titleRows += 1
          }
          standaloneInitial = i === stop
        }
        const topOffset = titleRows && !standaloneInitial
          ? `calc(${titleRows * style.lineTextSize * 1.25}pt + ${titleRows * style.titleBannersGap}px)` : ''
        nodes.push(<Bucvica key={index} {...position} text={text} topOffset={topOffset} />)
      } else if (type === 'KRUK') {
        nodes.push(<Syllable key={index} {...position} text={text} value={value} notesData={music?.[index]} />)
      }
      if (caretAtRowEnd && caret === index + 1) {
        nodes.push(
          <div key="row-end" className="insert-caret-end" data-soft-end data-page={pageIndex} data-paragraph={paragraphIndex}
            data-index={caret}><InsertCaret active /></div>,
        )
      }
    }
    lines.push(
      <div className={standaloneInitial ? 'score-line score-line--initial' : 'score-line'} key={lineStart} onClick={onLineClick}>
        {nodes}
        {(hasBreak || !continues) && (
          <div className="insert-caret-end" data-page={pageIndex} data-paragraph={paragraphIndex}
            data-index={stop} data-paginate-item={lineStart === stop ? '1' : undefined}>
            {!caretAtRowEnd && caret === stop && <InsertCaret active />}
          </div>
        )}
      </div>,
    )
    lineStart = stop + 1
  }
  return (
    <div className="paragraphWrapper" data-page={pageIndex} data-paragraph={paragraphIndex}>
      {start === 0 && <RemoveParagraphButton paragraphIndex={paragraphIndex} pageIndex={pageIndex} />}
      <Paragraph
        className={caret == null ? 'paragraph' : 'paragraph activeParagraph'}
        onClick={(event) => {
          event.stopPropagation()
          actions.setInsertCaret(pageIndex, paragraphIndex, end)
        }}
        showDvoeznamennik={staff}
      >
        {lines}
      </Paragraph>
    </div>
  )
}

export default memo(ScoreFragment)
