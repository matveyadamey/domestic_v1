import React, { PureComponent } from 'react'
import PropTypes from 'prop-types'
import { connect } from 'react-redux'
import ButtonRemove from '../../components/ButtonRemove'
import InsertCaret from '../../components/InsertCaret'
import { setInsertCaret, extendSelection } from '../../actions'

import './style.css'

class Text extends PureComponent {
  line = React.createRef()

  componentDidUpdate(prevProps) {
    if (prevProps.text !== this.props.text || prevProps.lineTextSize !== this.props.lineTextSize) {
      this.line.current.style.removeProperty('--fitted-title-size')
    }
  }

  placeCaret = (e) => {
    if (e.target.closest && e.target.closest('.text-remove-button')) return
    e.stopPropagation()
    e.preventDefault()
    const {
      setInsertCaret: setCaret,
      extendSelection: extendSel,
      pageIndex,
      paragraphIndex,
      index,
    } = this.props
    const nextCaret = index + 1
    if (e.shiftKey) {
      extendSel({ pageIndex, paragraphIndex, caretIndex: nextCaret })
      return
    }
    if (setCaret) {
      setCaret(pageIndex, paragraphIndex, nextCaret)
    }
  }

  render() {
    const {
      text, index, pageIndex, paragraphIndex, lineTextSize, showCaretBefore, selected,
    } = this.props
    const size = Number(lineTextSize) || 24
    return (
      <React.Fragment>
        <div
          className={`text-line${selected ? ' syllable--selected' : ''}`}
          ref={this.line}
          style={{ fontSize: `var(--fitted-title-size, ${size}pt)`, lineHeight: 1.25 }}
          data-paginate-item="1"
          data-page={pageIndex}
          data-paragraph={paragraphIndex}
          data-index={index}
          onClick={this.placeCaret}
        >
          {showCaretBefore ? <InsertCaret active /> : null}
          {text}
          <ButtonRemove index={index} pageIndex={pageIndex} paragraphIndex={paragraphIndex} className="text-remove-button" />
        </div>
      </React.Fragment>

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
    lineTextSize: state.paper.paperStyle.lineTextSize,
    selected,
  }
}

const mapDispatchToProps = {
  setInsertCaret,
  extendSelection,
}

export default connect(mapStateToProps, mapDispatchToProps)(Text)

Text.propTypes = {
  text: PropTypes.string,
  pageIndex: PropTypes.number,
  paragraphIndex: PropTypes.number,
  index: PropTypes.number,
  setInsertCaret: PropTypes.func,
  extendSelection: PropTypes.func,
  lineTextSize: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  showCaretBefore: PropTypes.bool,
  selected: PropTypes.bool,
}

Text.defaultProps = {
  showCaretBefore: false,
  selected: false,
}
