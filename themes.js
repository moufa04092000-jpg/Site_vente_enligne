export const THEMES = [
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
export function appliquer(id) {
  const th = THEMES.find(x => x.id === id) || THEMES[0]
  const r = document.documentElement.style
  ;['i', 'o', 'bg', 't', 'c', 'l'].forEach(k => r.setProperty('--' + k, th[k]))
  r.setProperty('--x', th.x || '#ffffff'); r.setProperty('--y', th.y || '#ffffff')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', th.i)
  localStorage.setItem('theme', th.id)
  return th.id
}
