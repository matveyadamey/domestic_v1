import React from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import rootReducer from './reducers'
import { autosave } from './utils/documentSession'
import { Paper } from './components'
import './App.css'
import './res/icons/style.css'


export const store = configureStore({
  reducer: rootReducer,
  middleware: getDefaultMiddleware => getDefaultMiddleware().concat(autosave),
})

const App = () => (
  <Provider store={store}>
    <div className="App"><Paper /></div>
  </Provider>
)

export default App
