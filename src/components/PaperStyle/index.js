import React from 'react'
import PropTypes from 'prop-types'
import { connect } from 'react-redux'
import { setPaperStyle, toggleShowPagination } from '../../actions'
import { STYLE_RANGES } from '../../utils/documentFormat'
import './style.css'

const fields = [
  ['fontSize', 'Размер знамен'],
  ['textSize', 'Размер текста под крюками'],
  ['lineTextSize', 'Размер текстовых строк'],
  ['notesSize', 'Размер нот и нотного стана'],
  ['staffTextGap', 'Расстояние между станом и текстом'],
  ['titleBannersGap', 'Расстояние между заголовком и знаменами'],
  ['sizeOfBucvica', 'Размер буквицы'],
]

const PaperStyle = ({ style, showPagination, changeStyle, togglePagination }) => (
  <div className="paperStyle text-left">
    <h4>Настройки</h4>
    {fields.map(([name, label]) => {
      const [min, max] = STYLE_RANGES[name]
      const id = name === 'fontSize' ? 'fontRange' : name
      return (
        <React.Fragment key={name}>
          <label htmlFor={id}>{label}</label>
          <input
            id={id}
            className="custom-range"
            name={name}
            type="range"
            min={min}
            max={max}
            step="0.1"
            value={style[name]}
            onChange={event => changeStyle(name, Number(event.target.value))}
          />
        </React.Fragment>
      )
    })}
    <div className="toggleShowPagination custom-control custom-checkbox">
      <input
        type="checkbox"
        className="custom-control-input"
        id="showPagination"
        checked={!!showPagination}
        onChange={() => togglePagination()}
      />
      <label
        className="custom-control-label"
        htmlFor="showPagination"
      >
        Отображать номера страниц
      </label>
    </div>
  </div>
)

PaperStyle.propTypes = {
  style: PropTypes.object.isRequired,
  showPagination: PropTypes.bool,
  changeStyle: PropTypes.func.isRequired,
  togglePagination: PropTypes.func.isRequired,
}

export default connect(state => ({
  style: state.paper.paperStyle,
  showPagination: state.paper.showPagination,
}), { changeStyle: setPaperStyle, togglePagination: toggleShowPagination })(PaperStyle)
