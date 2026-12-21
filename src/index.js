import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App, { store } from './App'
import { restoreDocument } from './utils/documentSession'
import Loading from './utils/Loading'
import { initPreventOverscroll } from './utils/preventOverscroll'

initPreventOverscroll()

const root = createRoot(document.getElementById('root'))
root.render(<Loading />)
restoreDocument(store).then(() => root.render(<App />))
