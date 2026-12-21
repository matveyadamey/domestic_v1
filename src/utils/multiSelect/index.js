import Select from 'react-select'
import React from 'react'

import './style.css'

const multiSelect = (field) => {
  return (
    <div>
      <Select
        name={field.name}
        {...field.input}
        className="field"
        isMulti
        options={field.options}
      />
    </div>
  )
}

export default multiSelect
