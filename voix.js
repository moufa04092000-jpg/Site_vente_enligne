export const parler = t => {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; u.rate = .95; speechSynthesis.speak(u) } catch {}
}
export const ecouteDispo = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition)
export function ecouter(onTexte, onFin) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!R) return false
  const r = new R()
  r.lang = 'fr-FR'; r.interimResults = false
  r.onresult = e => onTexte(e.results[0][0].transcript)
  r.onend = onFin; r.onerror = onFin
  r.start()
  return true
}
const NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 }
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function analyser(texte, produits) {
  const res = []
  norm(texte).split(/,| et | puis /).forEach(seg => {
    const mots = seg.split(/\s+/).filter(Boolean)
    let q = 1
    mots.forEach(m => { if (NB[m]) q = NB[m]; else if (/^\d+$/.test(m)) q = +m })
    const cles = mots.filter(m => m.length > 3 && !NB[m]).map(m => m.replace(/s$/, ''))
    let best = null, sc = 0
    produits.forEach(p => { const n = norm(p.titre); const s = cles.filter(k => n.includes(k)).length; if (s > sc) { sc = s; best = p } })
    if (best) res.push({ p: best, q })
  })
  return res
}
