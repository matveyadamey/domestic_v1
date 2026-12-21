import React from 'react'
import Select from 'react-select'

const styles = { menuPortal: base => ({ ...base, zIndex: 10000 }) }

export default function EditorSelect({ label, id, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select
        inputId={id}
        className="input"
        menuPortalTarget={document.body}
        menuPosition="fixed"
        maxMenuHeight={220}
        styles={styles}
        getOptionValue={item => item.label}
        placeholder="Выберите…"
        noOptionsMessage={() => 'Нет вариантов'}
        {...props}
      />
    </div>
  )
}
