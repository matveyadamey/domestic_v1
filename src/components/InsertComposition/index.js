import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import { addComposition } from '../../actions'
import { COMPOSITIONS } from '../../res'
import EditorSelect from '../EditorSelect'
import './style.css'

export default function InsertComposition() {
  const dispatch = useDispatch()
  const [group, setGroup] = useState(null)
  const [tone, setTone] = useState(null)
  const tones = group ? group.value.map(item => ({ label: item.tone, value: item })) : []

  return (
    <div className="insertComposition text-left">
      <h4 className="text-left">Вставить попевку</h4>
      <EditorSelect id="composition" label="Название" options={COMPOSITIONS} value={group} onChange={(item) => {
        setGroup(item)
        setTone(null)
      }} />
      <EditorSelect id="composition-tone" label="Глас" blurInputOnSelect options={tones} value={tone} onChange={(item) => {
        setTone(item)
        dispatch(addComposition(item.value))
      }} />
    </div>
  )
}
