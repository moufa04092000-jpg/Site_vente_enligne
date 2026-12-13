export const THEMES = [
  { id: 'pharma', nom: 'Vert Pharmacie', scene: 'foret', i: '#0a8a5f', o: '#f5b942', y: '#2a1d00', bg: '#bfe8d0', g: 'linear-gradient(180deg,#f3fbf6 0%,#bfe8d0 50%,#8fd1ad 100%)', t: '#0b2e21', c: '#ffffff', l: '#c2e5d1' },
  { id: 'menthe', nom: 'Menthe fraîche', i: '#0d9488', o: '#f97316', bg: '#e6faf5', g: 'linear-gradient(180deg,#f0fffb,#c8f3e8)', t: '#0b2e2a', c: '#ffffff', l: '#bfe9df' },
  { id: 'emeraude', nom: 'Émeraude de nuit', scene: 'foret', i: '#34d399', x: '#052e1f', o: '#fbbf24', y: '#2a1d00', bg: '#0b3d2c', g: 'linear-gradient(180deg,#06231a,#0b3d2c)', t: '#e6fff3', c: '#0f3326', l: '#1d5a42' },
  { id: 'foret', nom: 'Forêt vivante', scene: 'foret', i: '#0b7a55', o: '#f5b942', y: '#2a1d00', bg: '#d9f2e4', g: 'linear-gradient(180deg,#e8f8ee 0%,#b9e6cb 55%,#7fc9a0 100%)', t: '#0e2a1f', c: '#ffffff', l: '#bfe3cf' },
  { id: 'savane', nom: 'Savane', scene: 'savane', i: '#b45309', o: '#15803d', bg: '#fde9b8', g: 'linear-gradient(180deg,#ffd98a 0%,#ffb35c 45%,#f5e0a3 100%)', t: '#3a1f06', c: '#fffaf0', l: '#f0d29a' },
  { id: 'desert', nom: 'Désert du Niger', scene: 'desert', i: '#9a4d1c', o: '#0e7490', bg: '#f2c98a', g: 'linear-gradient(180deg,#fbe6c2,#f2c98a 60%,#e8b574)', t: '#3b2210', c: '#fffaf2', l: '#ecd3a8' },
  { id: 'etoiles', nom: 'Nuit étoilée', scene: 'etoiles', i: '#a78bfa', x: '#10091f', o: '#fbbf24', y: '#2a1d00', bg: '#1b1f4a', g: 'linear-gradient(180deg,#0b1026,#1b1f4a 60%,#2d2a6e)', t: '#eef0ff', c: '#171a3a', l: '#2f3470' },
  { id: 'ocean', nom: 'Océan', scene: 'ocean', i: '#0369a1', o: '#f97316', bg: '#bfe6fa', g: 'linear-gradient(180deg,#d9f1ff,#8fd3f4 70%,#4fb3e8)', t: '#08273a', c: '#ffffff', l: '#b5dcf0' },
  { id: 'indigo', nom: 'Indigo', i: '#1b2f5e', o: '#c1272d', bg: '#f8f7f3', t: '#171a2b', c: '#ffffff', l: '#dedde8' },
  { id: 'vert', nom: 'Vert', i: '#0f6b4a', o: '#e8a317', y: '#2a1d00', bg: '#f3f8f4', t: '#12251c', c: '#ffffff', l: '#d3e5da' },
  { id: 'rouge', nom: 'Rouge', i: '#a61e2a', o: '#1b2f5e', bg: '#faf5f4', t: '#2a1517', c: '#ffffff', l: '#ecd9d8' },
  { id: 'violet', nom: 'Violet', i: '#5b2a86', o: '#f0a020', y: '#2a1d00', bg: '#f7f4fb', t: '#1e1228', c: '#ffffff', l: '#e2d8ee' },
  { id: 'orange', nom: 'Orange', i: '#d9631a', o: '#1b2f5e', bg: '#fbf6f1', t: '#2b1a0e', c: '#ffffff', l: '#ecdccf' },
  { id: 'turquoise', nom: 'Turquoise', i: '#0e7490', o: '#e11d48', bg: '#f1f8fa', t: '#0f2229', c: '#ffffff', l: '#d2e6ec' },
  { id: 'rose', nom: 'Rose', i: '#be2f78', o: '#0f6b4a', bg: '#fbf4f8', t: '#2a1220', c: '#ffffff', l: '#eed9e5' },
  { id: 'marron', nom: 'Marron', i: '#6b4226', o: '#d4a017', y: '#2a1d00', bg: '#f8f4ef', t: '#25170d', c: '#ffffff', l: '#e5d9cc' },
  { id: 'nuit', nom: 'Nuit', i: '#7c9cff', x: '#0b1020', o: '#ff6b6b', y: '#1a0707', bg: '#10131f', t: '#eef0fa', c: '#1a1f33', l: '#2b3150' },
  { id: 'noir-or', nom: 'Noir et or', i: '#e0b44c', x: '#111111', o: '#e0b44c', y: '#111111', bg: '#0d0d0d', t: '#f4efe2', c: '#1a1a1a', l: '#333333' }
]
export function appliquer(id, garder = true) {
  const th = THEMES.find(x => x.id === id) || THEMES[0]
  const r = document.documentElement.style
  ;['i', 'o', 'bg', 't', 'c', 'l'].forEach(k => r.setProperty('--' + k, th[k]))
  r.setProperty('--g', th.g || th.bg)
  r.setProperty('--x', th.x || '#ffffff'); r.setProperty('--y', th.y || '#ffffff')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', th.i)
  if (garder) localStorage.setItem('theme', th.id)
  return th.id
}
