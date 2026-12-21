/* eslint react/no-multi-comp: 0, react/prop-types: 0 */

import React from 'react'
import { Button, Modal, ModalHeader, ModalBody, ModalFooter } from 'reactstrap'

class Attention extends React.Component {
  constructor(props) {
    super(props)
    let visited = false
    try {
      visited = !!localStorage.getItem('visited')
    } catch (error) {
      // Storage can be disabled independently of the editor.
    }
    this.state = { modal: !visited }
  }

  toggle = () => {
    this.setState({
      modal: !this.state.modal,
    })
    try {
      localStorage.setItem('visited', 'true')
    } catch (error) {
      // A full or disabled store must not prevent closing the notice.
    }
  }

  render() {
    return (
      <div>
        <Modal isOpen={this.state.modal} toggle={this.toggle} className={this.props.className}>
          <ModalHeader toggle={this.toggle}>Предупреждение</ModalHeader>
          <ModalBody>
            { }
            <h5>Здравствуйте!</h5><br /> Программа &quot;Доместикос&quot; находится в стадии тестирования, поэтому разработчик не отвечает за последствия работы приложения. <br /><br /> Не рекомендуется набирать большие тексты (если вы потратите на это много времени, а из-за ошибки что-то пойдет не так, это будет печально). <br /><br />В любом случае прошу прощения за возможные недоразумения, и прошу все замеченные ошибки присылать по адресу <b>gladishevvasiliy@gmail.com</b> или <b>matveyadamey@yandex.ru</b>. <br /><br />Благодарю за внимание!
          </ModalBody>
          <ModalFooter>
            <Button color="primary" onClick={this.toggle}>Я понял</Button>
          </ModalFooter>
        </Modal>
      </div>
    )
  }
}

export default Attention
