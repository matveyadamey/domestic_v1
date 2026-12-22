import React, { Component } from 'react'

import {
  InsertSyllable,
  AreaOfSymbols,
  InsertComposition,
  CurrentSymbols,
  InsertText,
  EditSyllable,
  EditText,
  RemoveParagraph,
  RemovePageModal,
} from '../'
import PaperKeyboard from '../PaperKeyboard'

import { Attention } from '../../containers/'

import { Header } from '../../utils'

import '../../res/bootstrap/css/bootstrap.min.css'
import './style.css'

export default class Paper extends Component {
  area = React.createRef()

  waitForLayout = () => this.area.current.waitForLayout()
  focusPaper = () => this.area.current.focusPaperArea()

  render() {
    return (
      <div className="paperLayout">
        <Attention />
        <Header waitForLayout={this.waitForLayout} />
        <PaperKeyboard />
        <div className="Paper">
          <AreaOfSymbols ref={this.area} />
          <div className="control">
            <div className="InputSymbol control-block">
              <InsertSyllable />
            </div>
            <div className="control-block">
              <CurrentSymbols />
            </div>
            <div className="control-block">
              <InsertComposition />
            </div>
            <div className="control-block control-block-last control-block-fit">
              <InsertText focusPaper={this.focusPaper} />
            </div>
          </div>
        </div>
        <div className="paper-modals">
          <EditSyllable />
          <EditText />
          <RemoveParagraph />
          <RemovePageModal />
        </div>
      </div>
    )
  }
}


