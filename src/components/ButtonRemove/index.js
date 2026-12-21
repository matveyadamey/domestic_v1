import React, { Component } from 'react'
import { connect } from 'react-redux'
import PropTypes from 'prop-types'
import { bindActionCreators } from 'redux'
import { removeSyllablebyIndex } from '../../actions'

class ButtonRemove extends Component {
  removeSyllable(e) {
    e.stopPropagation()
    const { actions, index, pageIndex, paragraphIndex } = this.props
    actions.removeSyllablebyIndex({ index, pageIndex, paragraphIndex })
  }
  render() {
    const { index, className } = this.props
    return (
      <button name={index} onClick={e => this.removeSyllable(e)} className={className}><i className="icon-bin" /></button>
    )
  }
}

const mapDispatchToProps = dispatch => (
  { actions: bindActionCreators({
    removeSyllablebyIndex,
  }, dispatch) }
)

export default connect(() => ({ }), mapDispatchToProps)(ButtonRemove)

ButtonRemove.propTypes = {
  actions: PropTypes.object,
  index: PropTypes.number,
  paragraphIndex: PropTypes.number,
  pageIndex: PropTypes.number,
  className: PropTypes.string,
}
