import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import config from './config.js'
import './styles.css'
document.title = config.nom
document.documentElement.style.setProperty('--i', config.couleur)
createRoot(document.getElementById('root')).render(<App />)
