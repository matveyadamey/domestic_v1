import React, { PureComponent } from 'react'
import { connect } from 'react-redux'
import PropTypes from 'prop-types'
import { bindActionCreators } from 'redux'
import MusicStaff from '../../components/MusicStaff'
import InsertCaret from '../../components/InsertCaret'
import { shouldSuppressItemClick } from '../../utils/paperDragSelect'
import { syllableSizeStyle } from '../../utils/syllableSize'
import { oldSlavonicFromKeyEvent } from '../../utils/bucvicaLetters'
import {
  editText,
  changePage,
  changeParagraph,
  setInsertCaret,
  extendSelection,
  addSyllable,
} from '../../actions'

import './style.css'

function isPlaceholderDash(text) {
  const t = (text || '').trim()
  return t === '' || t === '-' || t === '–' || t === '—'
}

function placeCaretAtEnd(node) {
  if (!node || typeof window === 'undefined') return
  const range = document.createRange()
  const sel = window.getSelection()
  range.selectNodeContents(node)
  range.collapse(false)
  sel.removeAllRanges()
  sel.addRange(range)
}

class Syllable extends PureComponent {
  state = {
    editing: false,
  }

  editRef = null

  skipNextCommit = false

  componentDidUpdate(prevProps, prevState) {
    if (this.state.editing && !prevState.editing && this.editRef) {
      // Melisma placeholder «-» is not real text — start empty so typing replaces it
      const plain = this.props.text || ''
      this.editRef.textContent = isPlaceholderDash(plain) ? '' : plain
      this.editRef.focus()
      placeCaretAtEnd(this.editRef)
    }
  }

  startEdit = (e) => {
    if (this.state.editing) return
    e.stopPropagation()
    e.preventDefault()
    const { actions, index, pageIndex, paragraphIndex } = this.props
    // Mark this underlay as insert position (bucvica goes before this kruk)
    actions.setInsertCaret(pageIndex, paragraphIndex, index)
    this.setState({ editing: true })
  }

  readDraft = () => {
    if (!this.editRef) return ''
    return (this.editRef.textContent || '').replace(/\u00a0/g, ' ')
  }

  commitEdit = () => {
    if (this.skipNextCommit) {
      this.skipNextCommit = false
      return
    }
    if (!this.state.editing) return
    const { actions, index, pageIndex, paragraphIndex, text } = this.props
    let draft = this.readDraft().trim()
    const prev = text || ''
    // Cleared underlay → melisma placeholder «-»
    if (draft === '') {
      draft = '-'
    }
    this.setState({ editing: false })
    if (draft === prev || (isPlaceholderDash(draft) && isPlaceholderDash(prev))) return
    actions.editText({
      text: draft,
      index,
      pageIndex,
      paragraphIndex,
    })
  }

  cancelEdit = () => {
    if (!this.state.editing) return
    this.skipNextCommit = true
    this.setState({ editing: false })
  }

  /**
   * Insert drop capital before this kruk from the letter typed in underlay.
   * Single letter + Enter, or Ctrl/Cmd+Enter while editing.
   */
  insertBucvicaFromUnderlay = () => {
    const { actions, index, pageIndex, paragraphIndex } = this.props
    const draft = this.readDraft().trim()
    if (!draft) return
    const letter = draft.charAt(0).toUpperCase()
    const rest = draft.slice(1).trim()
    this.skipNextCommit = true
    this.setState({ editing: false })
    actions.addSyllable(
      { value: '', text: letter, type: 'BUCVICA' },
      { pageIndex, paragraphIndex, caretIndex: index },
    )
    // After bucvica insert, this kruk shifts to index+1; keep remaining letters or «-»
    actions.editText({
      text: rest || '-',
      index: index + 1,
      pageIndex,
      paragraphIndex,
    })
  }

  onEditKeyDown = (e) => {
    // Alt + letter → Old Slavonic letter for a drop capital (Alt + И → Ї)
    const oldLetter = oldSlavonicFromKeyEvent(e)
    if (oldLetter) {
      e.preventDefault()
      e.stopPropagation()
      if (this.editRef && isPlaceholderDash(this.editRef.textContent)) {
        this.editRef.textContent = ''
        placeCaretAtEnd(this.editRef)
      }
      document.execCommand('insertText', false, oldLetter)
      return
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      e.stopPropagation()
      this.insertBucvicaFromUnderlay()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      // One letter in the underlay → drop capital (common insert path)
      const draft = this.readDraft().trim()
      if (draft.length === 1) {
        this.insertBucvicaFromUnderlay()
        return
      }
      this.commitEdit()
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      this.cancelEdit()
      return
    }
    // If a dash somehow remained, first typed character replaces it
    if (
      this.editRef
      && isPlaceholderDash(this.editRef.textContent)
      && e.key.length === 1
      && !e.ctrlKey
      && !e.metaKey
      && !e.altKey
    ) {
      this.editRef.textContent = ''
      placeCaretAtEnd(this.editRef)
    }
  }

  placeCaret = (e) => {
    if (shouldSuppressItemClick()) return
    if (e.target.closest && e.target.closest('.text')) return
    e.stopPropagation()
    e.preventDefault()
    const {
      actions, index, pageIndex, paragraphIndex,
    } = this.props
    const nextCaret = index + 1
    if (e.shiftKey) {
      actions.extendSelection({ pageIndex, paragraphIndex, caretIndex: nextCaret })
      return
    }
    actions.setInsertCaret(pageIndex, paragraphIndex, nextCaret)
  }

  render() {
    const {
      values, value, text, index, pageIndex, paragraphIndex, notesData, showCaretBefore, selected,
    } = this.props
    const { showDvoeznamennik } = this.props
    const wideNotes = showDvoeznamennik && notesData.length >= 2
    const fontSize = (values && values.fontSize) || 40
    const textSize = (values && values.textSize) || 16
    const { editing } = this.state

    return (
      <div
        className={`syllable${wideNotes ? ' syllable--wide-notes' : ''}${selected ? ' syllable--selected' : ''}`}
        data-paginate-item="1"
        data-page={pageIndex}
        data-paragraph={paragraphIndex}
        data-index={index}
        onClick={this.placeCaret}
        style={syllableSizeStyle(fontSize, textSize)}
      >
        {showCaretBefore && !editing ? <InsertCaret active /> : null}
        <div className="symbol" dangerouslySetInnerHTML={{ __html: value }} />
        {showDvoeznamennik ? (
          <MusicStaff notesData={notesData} />
        ) : null}
        <div
          className={`text${editing ? ' text--editing' : ''}`}
          onClick={this.startEdit}
          title="Клик — править текст; одна буква + Enter — буквица"
        >
          {editing ? (
            <span
              ref={(el) => { this.editRef = el }}
              className="syllable-text-edit"
              contentEditable
              suppressContentEditableWarning
              onKeyDown={this.onEditKeyDown}
              onBlur={this.commitEdit}
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span>{text}</span>
          )}
        </div>
      </div>
    )
  }
}

const mapStateToProps = (state, ownProps) => {
  const sel = state.paper.selection
  const selected = !!(
    sel
    && sel.pageIndex === ownProps.pageIndex
    && sel.paragraphIndex === ownProps.paragraphIndex
    && ownProps.index >= sel.start
    && ownProps.index < sel.end
  )
  return {
    values: state.paper.paperStyle,
    showDvoeznamennik: state.paper.showDvoeznamennik,
    selected,
  }
}

const mapDispatchToProps = dispatch => (
  { actions: bindActionCreators({
    editText,
    changePage,
    changeParagraph,
    setInsertCaret,
    extendSelection,
    addSyllable,
  }, dispatch) }
)

export default connect(mapStateToProps, mapDispatchToProps)(Syllable)

Syllable.propTypes = {
  values: PropTypes.object,
  actions: PropTypes.object,
  value: PropTypes.string,
  text: PropTypes.string,
  index: PropTypes.number,
  pageIndex: PropTypes.number,
  paragraphIndex: PropTypes.number,
  notesData: PropTypes.array,
  showDvoeznamennik: PropTypes.bool,
  showCaretBefore: PropTypes.bool,
  selected: PropTypes.bool,
}
