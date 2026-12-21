import React, { memo } from 'react'
import { Bucvica, Syllable, Text } from '../../containers'
import { Paragraph, RemoveParagraphButton, InsertCaret } from '../index'
import { resolveParagraphMusic } from '../../utils/resolveNotes'

// Positions refer to the logical paragraph, including when a sheet starts
// inside an equality chain or a composition. Resolve the whole paragraph once.
function ScoreFragment({ paragraph, pageIndex, paragraphIndex, start, end, caret, actions, staff, style }) {
  const music = staff ? resolveParagraphMusic(paragraph) : null
  const nodes = []
  let titles = 0
  let beforeFirstKruk = true
  for (let index = start; index < end; index += 1) {
    const { type, text, value } = paragraph[index]
    const position = { pageIndex, paragraphIndex, index, showCaretBefore: caret === index }
    if (type === 'TEXT') {
      if (beforeFirstKruk) titles += 1
      nodes.push(<Text key={index} {...position} text={text} />)
    } else if (type === 'BUCVICA') {
      // A capital floats in the gutter, below all leading title rows.
      let rows = titles
      if (beforeFirstKruk) {
        for (let i = index + 1; i < end && paragraph[i].type !== 'KRUK'; i += 1) {
          if (paragraph[i].type === 'TEXT') rows += 1
        }
      }
      const topOffset = rows ? `calc(${rows * style.lineTextSize * 1.25}pt + ${rows * style.titleBannersGap}px)` : ''
      nodes.push(<Bucvica key={index} {...position} text={text} topOffset={topOffset} />)
    } else if (type === 'KRUK') {
      beforeFirstKruk = false
      nodes.push(<Syllable key={index} {...position} text={text} value={value} notesData={music?.[index]} />)
    } else if (type === 'BREAK') {
      nodes.push(
        <div className="break-wrap" key={index} data-page={pageIndex} data-paragraph={paragraphIndex}
          data-index={index} data-paginate-item="1" onClick={(event) => {
            event.stopPropagation()
            actions.setInsertCaret(pageIndex, paragraphIndex, index + 1)
          }}>
          {caret === index && <InsertCaret active />}
          <hr className="break" />
        </div>,
      )
    }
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
        {nodes}
        {caret === end && <span className="insert-caret-end"><InsertCaret active /></span>}
      </Paragraph>
    </div>
  )
}

export default memo(ScoreFragment)
