import React from 'react'
import { createRoot } from 'react-dom/client'
import Admin from './Admin.jsx'
import config from './config.js'
import { appliquer } from './themes.js'
import './styles.css'
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.installEvt = e; window.dispatchEvent(new Event('installpret')) })
document.title = config.nom + ' Gestion'
appliquer(localStorage.getItem('theme') || config.theme, false)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')
createRoot(document.getElementById('root')).render(<Admin />)
