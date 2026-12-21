import React, { Component } from 'react'
import PropTypes from 'prop-types'
import { bindActionCreators } from 'redux'
import { connect } from 'react-redux'
import { Button, Modal, ModalHeader, ModalBody, ModalFooter } from 'reactstrap'  

import { hideModalEditText, editText } from '../../actions'

class EditText extends Component {  

  handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()

      const { actions, indexOfEditableText } = this.props
      actions.editText({
        text: e.target.value,
        index: indexOfEditableText,
      })
    }
  }

  cancel = () => {
    const { actions } = this.props
    actions.hideModalEditText()
  }

  render() {
    const { showModalEditText } = this.props
    return (
      <Modal isOpen={showModalEditText}>
        <ModalHeader toggle={this.cancel}>Изменить текст</ModalHeader>
        <ModalBody>
          <p>Введите новый текст и нажмите Enter</p>
          <form onKeyPress={this.handleKeyPress}> { }
            <input
              type="text"
              name="name"
              className="inputTextUCS form-control"
            />
          </form>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={this.cancel}>Отмена</Button>
        </ModalFooter>
      </Modal>
    )
  }
}

const mapStateToProps = state => ({
  indexOfEditableText: state.paper.indexOfEditableText,
  showModalEditText: state.paper.showModalEditText,
})

const mapDispatchToProps = dispatch => ({
  actions: bindActionCreators({
    hideModalEditText,
    editText,
  }, dispatch) })

export default connect(mapStateToProps, mapDispatchToProps)(EditText)

EditText.propTypes = {
  showModalEditText: PropTypes.bool,
  indexOfEditableText: PropTypes.number,
  actions: PropTypes.object,
}
