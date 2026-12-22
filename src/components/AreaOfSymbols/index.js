import React, { Component } from 'react'
import PropTypes from 'prop-types'
import { bindActionCreators } from 'redux'
import { connect } from 'react-redux'
import { Button } from 'reactstrap'

import {
  moveSyllable,
  hideModal,
  changePage,
  removePage,
  addPage,
  removeSyllablebyIndex,
  setSyllables,
  setInsertCaret,
  addSyllable,
  setSelection,
  clearSelection,
  extendSelection,
  deleteSelection,
} from '../../actions'

import { getPageNum } from '../../utils'
import { findSpillElement } from '../../utils/paginateOverflow'
import { firstSheet, splitSheet } from '../../utils/sheetLayout'
import ScoreFragment from './ScoreFragment'
import {
  countFittingSyllables,
  remainingWidthOnLastRow,
  syllableLayoutWidth,
  findParagraphElement,
} from '../../utils/pullToPreviousLine'
import {
  paginateItemFromPoint,
  parsePaginateItem,
} from '../../utils/paperDragSelect'

import { RemovePageButton } from '../'

import './style.css'

class AreaOfSymbols extends Component {
  state = { layouts: [], rowEnd: null }
  activeSheet = React.createRef()

  static getDerivedStateFromProps(props, previous) {
    const { syllables, paperStyle, showDvoeznamennik } = props
    const restyle = previous.paperStyle !== paperStyle || previous.showDvoeznamennik !== showDvoeznamennik
    if (!restyle && previous.syllables === syllables) {
      const { rowEnd } = previous
      if (rowEnd && (props.currentPageNum !== rowEnd.pageIndex || props.currentParagraphNum !== rowEnd.paragraphIndex
        || props.caretIndex !== rowEnd.index)) return { rowEnd: null }
      return null
    }
    const layouts = syllables.map((page, index) => (
      !restyle && previous.syllables[index] === page ? previous.layouts[index] : [firstSheet(page)]
    ))
    return { layouts, syllables, paperStyle, showDvoeznamennik, rowEnd: null }
  }

  componentDidMount() {
    this.schedulePaginate()
    // Capture phase: bottom-panel inputs otherwise eat Ctrl+Z / Ctrl+C/V
    window.addEventListener('keydown', this.handlePaperKeyDown, true)
  }

  componentDidUpdate(prevProps, prevState) {
    if (prevProps.syllables !== this.props.syllables || prevProps.paperStyle !== this.props.paperStyle
      || prevProps.showDvoeznamennik !== this.props.showDvoeznamennik) {
      this.schedulePaginate()
    }
    if (document.activeElement === this.paperAreaEl && (prevProps.caretIndex !== this.props.caretIndex
      || prevProps.currentParagraphNum !== this.props.currentParagraphNum
      || prevProps.currentPageNum !== this.props.currentPageNum || prevState.layouts !== this.state.layouts)) {
      this.activeSheet.current?.querySelector('.insert-caret')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }

  componentWillUnmount() {
    window.removeEventListener('keydown', this.handlePaperKeyDown, true)
    document.removeEventListener('mousemove', this.handlePointerSelectMove)
    document.removeEventListener('mouseup', this.handlePointerSelectEnd)
  }

  /** Drag across syllables to select a range (same paragraph). */
  handlePaperMouseDown = (e) => {
    if (e.button !== 0) return
    this.suppressDragClick = false
    if (e.target.closest && (
      e.target.closest('.bucvica-button')
      || e.target.closest('.text-remove-button')
      || e.target.closest('.syllable-text-edit')
    )) return
    // Plain click on underlay text still opens inline edit
    if (e.target.closest && e.target.closest('.syllable .text') && !e.shiftKey) return

    const item = e.target.closest('[data-paginate-item="1"]')
    if (!item) return

    const start = parsePaginateItem(item)
    if (!start) return

    e.preventDefault()

    this.paperAreaEl.classList.add('is-drag-selecting')
    this.pointerSelect = {
      pageIndex: start.pageIndex,
      paragraphIndex: start.paragraphIndex,
      startIndex: start.index,
      moved: false,
    }
    document.addEventListener('mousemove', this.handlePointerSelectMove)
    document.addEventListener('mouseup', this.handlePointerSelectEnd)
  }

  handlePointerSelectMove = (e) => {
    const ps = this.pointerSelect
    if (!ps) return

    const hover = paginateItemFromPoint(e.clientX, e.clientY)
    if (!hover
      || hover.pageIndex !== ps.pageIndex
      || hover.paragraphIndex !== ps.paragraphIndex) return

    if (!ps.moved && hover.index === ps.startIndex) return
    if (hover.index === ps.lastIndex) return
    ps.moved = true
    ps.lastIndex = hover.index
    const lo = Math.min(ps.startIndex, hover.index)
    const hi = Math.max(ps.startIndex, hover.index)
    this.props.actions.extendSelection({
      pageIndex: ps.pageIndex,
      paragraphIndex: ps.paragraphIndex,
      anchor: lo,
      caretIndex: hi + 1,
    })
  }

  handlePointerSelectEnd = () => {
    document.removeEventListener('mousemove', this.handlePointerSelectMove)
    document.removeEventListener('mouseup', this.handlePointerSelectEnd)

    const ps = this.pointerSelect
    this.pointerSelect = null

    if (this.paperAreaEl) {
      this.paperAreaEl.classList.remove('is-drag-selecting')
    }

    this.suppressDragClick = ps?.moved
  }

  // A drag can end on a different child: the following click targets their
  // common ancestor, not necessarily a syllable. Catch it before bubbling.
  handlePaperClickCapture = (event) => {
    if (!this.suppressDragClick) return
    this.suppressDragClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  handleLineClick = (event) => {
    event.stopPropagation()
    const { clientX, clientY, currentTarget } = event
    let target
    for (const slot of currentTarget.children) {
      const { top, left } = slot.getBoundingClientRect()
      if (top > clientY) break
      if (left <= clientX) target = slot
    }
    if (!target) return
    const { pageIndex, paragraphIndex, index } = parsePaginateItem(target)
    const atEnd = target.classList.contains('insert-caret-end')
    const position = atEnd ? index : index + 1
    // A soft wrap has two visual positions for the same insertion index.
    const next = target.nextElementSibling
    const rowEnd = target.hasAttribute('data-soft-end') || (!atEnd && (!next || next.getBoundingClientRect().top > clientY))
      ? { pageIndex, paragraphIndex, index: position } : null
    this.setState({ rowEnd })
    this.props.actions.setInsertCaret(pageIndex, paragraphIndex, position)
  }

  isTypingTarget = (el) => {
    if (!el || !el.tagName) return false
    const tag = el.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (el.isContentEditable) return true
    if (el.closest && (
      el.closest('[contenteditable="true"]')
      || el.closest('.modal')
      || el.closest('.app-menu-panel')
      || el.closest('.app-settings-panel')
    )) return true
    return false
  }

  /** Block paper nav keys only while editing underlay / modal / settings. */
  shouldIgnorePaperNav = (el) => {
    if (!el || !el.closest) return false
    if (el.closest('.syllable-text-edit')) return true
    if (el.closest('.modal')) return true
    if (el.closest('.app-menu-panel')) return true
    if (el.closest('.app-settings-panel')) return true
    return false
  }

  // Follow actual flex rows, including wraps and continuations on another sheet.
  moveVertically = (step) => {
    const current = this.activeSheet.current?.querySelector('.insert-caret')?.closest('[data-index]')
    if (!current) return
    // Walk outward from the caret. Skip glyphs, staff lines and controls,
    // crossing paragraph and sheet boundaries only when necessary.
    const walker = document.createTreeWalker(this.paperAreaEl, NodeFilter.SHOW_ELEMENT, (node) => {
      if (node.hasAttribute('data-index')) return NodeFilter.FILTER_ACCEPT
      return node.matches('.a4, .page, .paragraphWrapper, .paragraph, .score-line')
        ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_REJECT
    })
    walker.currentNode = current
    const advance = step < 0 ? 'previousNode' : 'nextNode'
    const origin = current.getBoundingClientRect()
    let nearest
    let rowTop
    let distance = Infinity
    for (let slot = walker[advance](); slot; slot = walker[advance]()) {
      const { top, left } = slot.getBoundingClientRect()
      if (Math.abs(top - origin.top) < 1) continue
      if (rowTop == null) rowTop = top
      if (Math.abs(top - rowTop) >= 1) break
      const dx = Math.abs(left - origin.left)
      if (dx < distance) {
        nearest = slot
        distance = dx
      }
    }
    if (nearest) {
      const { pageIndex, paragraphIndex, index } = parsePaginateItem(nearest)
      if (this.state.rowEnd) this.setState({ rowEnd: null })
      this.props.actions.setInsertCaret(pageIndex, paragraphIndex, index)
    }
  }

  focusPaperArea = () => {
    if (this.paperAreaEl && typeof this.paperAreaEl.focus === 'function') {
      this.paperAreaEl.focus({ preventScroll: true })
    }
  }

  handlePaperKeyDown = (e) => {
    if (this.shouldIgnorePaperNav(e.target)) return
    // Undo / copy / cut / paste / Esc — PaperKeyboard (global, capture phase)

    const key = e.key
    const {
      syllables, currentPageNum, currentParagraphNum, caretIndex, selection, actions,
    } = this.props

    // Arrows / Backspace / Enter: don't steal from form fields
    if (this.isTypingTarget(e.target)) return

    const isArrow = key === 'ArrowLeft' || key === 'ArrowRight'
      || key === 'ArrowUp' || key === 'ArrowDown'
    const isDelete = key === 'Backspace' || key === 'Delete'
    const isEnter = key === 'Enter'
    if (!isArrow && !isDelete && !isEnter) return

    const page = syllables && syllables[currentPageNum]
    if (!page || !page.length) return
    const paragraph = page[currentParagraphNum]
    if (!Array.isArray(paragraph)) return

    const caret = Math.max(0, Math.min(caretIndex ?? paragraph.length, paragraph.length))

    if (isEnter) {
      e.preventDefault()
      actions.addSyllable(
        { value: '', text: '', type: 'BREAK' },
        {
          pageIndex: currentPageNum,
          paragraphIndex: currentParagraphNum,
          caretIndex: caret,
        },
      )
      return
    }

    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault()
      const nextCaret = key === 'ArrowLeft'
        ? Math.max(0, caret - 1)
        : Math.min(paragraph.length, caret + 1)
      if (e.shiftKey) {
        const anchor = (selection
          && selection.pageIndex === currentPageNum
          && selection.paragraphIndex === currentParagraphNum
          && selection.anchor != null)
          ? selection.anchor
          : caret
        actions.extendSelection({
          pageIndex: currentPageNum,
          paragraphIndex: currentParagraphNum,
          caretIndex: nextCaret,
          anchor,
        })
      } else {
        actions.setInsertCaret(currentPageNum, currentParagraphNum, nextCaret)
      }
      return
    }

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault()
      this.moveVertically(key === 'ArrowUp' ? -1 : 1)
      return
    }

    if (key === 'Backspace' || key === 'Delete') {
      e.preventDefault()
      if (selection) {
        actions.deleteSelection()
        return
      }
      if (key === 'Backspace') {
        if (caret <= 0) {
          this.pullSyllablesToPreviousLine()
          return
        }
        actions.removeSyllablebyIndex({
          index: caret - 1,
          pageIndex: currentPageNum,
          paragraphIndex: currentParagraphNum,
        })
        return
      }
      if (caret >= paragraph.length) return
      actions.removeSyllablebyIndex({
        index: caret,
        pageIndex: currentPageNum,
        paragraphIndex: currentParagraphNum,
      })
    }
  }

  /**
   * Backspace at start of a line/paragraph: move as many syllables as fit
   * onto the previous paragraph's last visual row.
   */
  pullSyllablesToPreviousLine = () => {
    const { syllables, currentPageNum, currentParagraphNum } = this.props
    if (!syllables || !syllables[currentPageNum]) return

    let prevPageIdx = currentPageNum
    let prevParaIdx = currentParagraphNum - 1
    if (prevParaIdx < 0) {
      if (currentPageNum <= 0) return
      prevPageIdx = currentPageNum - 1
      const prevPage = syllables[prevPageIdx]
      if (!prevPage || !prevPage.length) return
      prevParaIdx = prevPage.length - 1
    }

    const prevPara = syllables[prevPageIdx][prevParaIdx]
    const curPara = syllables[currentPageNum][currentParagraphNum]
    if (!Array.isArray(prevPara) || !Array.isArray(curPara)) return
    if (!curPara.length) {
      this.applyPullMove(prevPageIdx, prevParaIdx, currentPageNum, currentParagraphNum, 0)
      return
    }

    const prevEl = findParagraphElement(prevPageIdx, prevParaIdx, true)
    const curEl = findParagraphElement(currentPageNum, currentParagraphNum)
    if (!prevEl || !curEl) {
      // DOM not ready — merge one syllable as fallback
      this.applyPullMove(prevPageIdx, prevParaIdx, currentPageNum, currentParagraphNum, 1)
      return
    }

    const free = remainingWidthOnLastRow(prevEl)
    const firstLine = curEl.querySelector('.score-line')
    const widths = Array.from(firstLine.querySelectorAll('.syllable, .text-line'), syllableLayoutWidth)
    let moveCount = countFittingSyllables(widths, free)

    // Last visual row is full — pack a new row into the previous paragraph
    if (moveCount === 0) {
      const style = window.getComputedStyle(prevEl)
      const padL = parseFloat(style.paddingLeft) || 0
      const padR = parseFloat(style.paddingRight) || 0
      const full = Math.max(0, prevEl.clientWidth - padL - padR)
      moveCount = countFittingSyllables(widths, full)
    }

    this.applyPullMove(prevPageIdx, prevParaIdx, currentPageNum, currentParagraphNum, moveCount)
  }

  applyPullMove = (prevPageIdx, prevParaIdx, curPageIdx, curParaIdx, moveCount) => {
    const { syllables, actions } = this.props
    const pages = syllables.slice()
    pages[prevPageIdx] = syllables[prevPageIdx].slice()
    if (prevPageIdx !== curPageIdx) pages[curPageIdx] = syllables[curPageIdx].slice()
    const prevPara = pages[prevPageIdx][prevParaIdx]
    const curPara = pages[curPageIdx][curParaIdx].slice()
    if (!Array.isArray(prevPara) || !Array.isArray(curPara)) return

    const joinAt = prevPara.length
    const n = !curPara.length || curPara[0].type === 'BREAK' ? 0 : Math.max(1, moveCount)
    const moved = curPara.splice(0, n)
    pages[prevPageIdx][prevParaIdx] = prevPara.concat(moved)

    if (curPara.length === 0) {
      pages[curPageIdx].splice(curParaIdx, 1)
      // Drop empty page if needed (keep at least one page)
      if (pages[curPageIdx].length === 0 && pages.length > 1) {
        pages.splice(curPageIdx, 1)
      }
    } else {
      // The remaining paragraph boundary replaces the break after the pulled line.
      if (curPara[0].type === 'BREAK') curPara.shift()
      pages[curPageIdx][curParaIdx] = curPara
    }

    actions.setSyllables(pages)
    actions.setInsertCaret(prevPageIdx, prevParaIdx, joinAt)
  }

  // A new physical sheet requires another React commit before measuring it.
  // This promise covers every pass, including edits arriving during layout.
  schedulePaginate = () => {
    this.dirty = true
    if (!this.pendingLayout) {
      this.pendingLayout = this.measureSheets().finally(() => { this.pendingLayout = null })
    }
  }

  waitForLayout = async () => {
    await this.pendingLayout
  }

  measureSheets = async () => {
    while (this.dirty && this.paperAreaEl) {
      await new Promise(resolve => window.requestAnimationFrame(resolve))
      await document.fonts?.ready
      if (!this.paperAreaEl) return
      this.dirty = false
      const { layouts, syllables } = this.state
      const next = layouts.slice()
      for (const element of this.paperAreaEl.querySelectorAll('.a4')) {
        const part = findSpillElement(element)
        if (!part) continue
        const pageIndex = Number(element.dataset.page)
        const sheetIndex = Number(element.dataset.sheet)
        const sheets = layouts[pageIndex]
        const split = splitSheet(syllables[pageIndex], sheets[sheetIndex],
          Number(part.dataset.paragraph), Number(part.dataset.index))
        if (!split) continue
        next[pageIndex] = sheets.slice()
        next[pageIndex].splice(sheetIndex, 1, ...split)
        this.dirty = true
        break
      }
      if (this.dirty) {
        await new Promise(resolve => this.setState(
          current => current.layouts === layouts ? { layouts: next } : null,
          resolve,
        ))
      }
    }
  }

  renderPages = () => {
    const { syllables, actions, showPagination, currentPageNum, currentParagraphNum, caretIndex,
      showDvoeznamennik, paperStyle } = this.props
    let number = 0
    return this.state.layouts.map((sheets, pageIndex) => sheets.map((sheet, sheetIndex) => {
      const page = syllables[pageIndex]
      const caret = caretIndex ?? page[currentParagraphNum]?.length ?? 0
      const visualIndex = this.state.rowEnd ? caret - 1 : caret
      const active = pageIndex === currentPageNum && (
        !page[currentParagraphNum] ? sheetIndex === sheets.length - 1 : sheet.some(part => (
          part.paragraphIndex === currentParagraphNum && visualIndex >= part.start
          && (visualIndex < part.end || !part.continues)
        ))
      )
      const last = sheet[sheet.length - 1]
      return (
        <div key={`${pageIndex}:${sheetIndex}`} className={active ? 'a4 activePage' : 'a4'}
          data-page={pageIndex} data-sheet={sheetIndex}
          ref={active ? this.activeSheet : null}
          onClick={() => last
            ? actions.setInsertCaret(pageIndex, last.paragraphIndex, last.end)
            : actions.changePage(pageIndex)}>
          <RemovePageButton pageIndex={pageIndex} sheet={sheets.length > 1 ? sheet : null} />
          <div className="page">
            {sheet.map(part => (
              <ScoreFragment
                key={part.paragraphIndex}
                {...part}
                pageIndex={pageIndex}
                paragraph={page[part.paragraphIndex]}
                caret={active && part.paragraphIndex === currentParagraphNum ? caret : null}
                caretAtRowEnd={active && part.paragraphIndex === currentParagraphNum && !!this.state.rowEnd}
                onLineClick={this.handleLineClick}
                actions={actions}
                staff={showDvoeznamennik}
                style={paperStyle}
              />
            ))}
          </div>
          <span className="pagination" style={{ display: showPagination ? 'inline' : 'none' }}
            dangerouslySetInnerHTML={{ __html: getPageNum(number++) }} />
        </div>
      )
    }))
  }

  render() {
    const { paperStyle, actions } = this.props
    const notesScale = Number(paperStyle.notesSize) / 100
    const gap = Number(paperStyle.staffTextGap)
    const titleGap = Number(paperStyle.titleBannersGap)

    return (
      <div
        className="paperArea"
        onClickCapture={this.handlePaperClickCapture}
        tabIndex={-1}
        ref={(el) => { this.paperAreaEl = el }}
        onMouseDown={(e) => {
          this.handlePaperMouseDown(e)
          if (this.isTypingTarget(e.target)) return
          if (e.target.closest && e.target.closest('.bucvica-button')) return
          this.focusPaperArea()
        }}
        style={{
          '--notes-scale': notesScale,
          '--staff-text-gap': gap,
          '--title-banners-gap': titleGap,
        }}
      >
          <div className="areaOfSymbols mx-auto">
            <div className="paperMargin" >
              {this.renderPages()}
              <Button
                color="primary"
                className="add-page"
                onClick={() => actions.addPage()}
              >
                Добавить страницу
              </Button>
            </div>
          </div>
      </div>
    )
  }
}

AreaOfSymbols.propTypes = {
  syllables: PropTypes.array,
  paperStyle: PropTypes.object.isRequired,
  actions: PropTypes.object,
  showPagination: PropTypes.bool,
  showDvoeznamennik: PropTypes.bool,
  caretIndex: PropTypes.number,
  currentPageNum: PropTypes.number,
  currentParagraphNum: PropTypes.number,
  selection: PropTypes.object,
}

const mapDispatchToProps = dispatch => (
  { actions: bindActionCreators({
    moveSyllable,
    hideModal,
    changePage,
    removePage,
    addPage,
    removeSyllablebyIndex,
    setSyllables,
    setInsertCaret,
    addSyllable,
    setSelection,
    clearSelection,
    extendSelection,
    deleteSelection,
  }, dispatch) }
)

const mapStateToProps = state => ({
  syllables: state.paper.syllables,
  paperStyle: state.paper.paperStyle,
  showModalEdit: state.paper.showModalEdit,
  showModalEditText: state.paper.showModalEditText,
  currentPageNum: state.paper.currentPageNum,
  currentParagraphNum: state.paper.currentParagraphNum,
  showPagination: state.paper.showPagination,
  showDvoeznamennik: state.paper.showDvoeznamennik,
  caretIndex: state.paper.caretIndex,
  selection: state.paper.selection,
})

export default connect(mapStateToProps, mapDispatchToProps, null, { forwardRef: true })(AreaOfSymbols)