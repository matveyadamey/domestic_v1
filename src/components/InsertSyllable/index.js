import React, { useId, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  getSymbols, filterSymbolsByName, filterSymbolsByOptions, filterSymbolsByPitch,
  createOptionsList, createPitchList,
} from '../../actions'
import { KRUKI } from '../../res'
import EditorSelect from '../EditorSelect'
import './style.css'

export default function InsertSyllable() {
  const dispatch = useDispatch()
  const id = useId()
  const { options, pitchs } = useSelector(state => state.symbols)
  const [name, setName] = useState(null)
  const [modifiers, setModifiers] = useState([])
  const [pitch, setPitch] = useState(null)

  function changeOptions(items) {
    setModifiers(items)
    setPitch(null)
    dispatch(filterSymbolsByOptions(items.map(item => item.label)))
    dispatch(createPitchList())
  }

  function changeName(item) {
    setName(item)
    dispatch(getSymbols())
    dispatch(filterSymbolsByName(item.label))
    dispatch(createOptionsList(item.label))
    changeOptions([])
  }

  return (
    <div className="inputForm">
      <h4 className="text-left">Введите знамя</h4>
      <EditorSelect id={`${id}-name`} label="Крюк" value={name} options={KRUKI} onChange={changeName} />
      <EditorSelect id={`${id}-opts`} label="Опции" isMulti value={modifiers} options={options} onChange={changeOptions} />
      <EditorSelect id={`${id}-pitch`} label="Помета" value={pitch} options={pitchs || []} onChange={(item) => {
        setPitch(item)
        dispatch(filterSymbolsByPitch(item.label))
      }} />
    </div>
  )
}
