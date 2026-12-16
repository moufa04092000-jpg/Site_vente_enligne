import { nouveauId } from './hors-ligne.js'

export const idAppareil = () => {
  let id = localStorage.getItem('appareil_id')
  if (!id) { id = nouveauId(); localStorage.setItem('appareil_id', id) }
  return id
}
const MARQUES = [[/iphone|ipad|ipod/i, 'Apple'], [/\bSM-|\bGT-|samsung/i, 'Samsung'], [/tecno/i, 'Tecno'], [/infinix/i, 'Infinix'], [/itel/i, 'Itel'], [/redmi|xiaomi|poco|\bMI \d|\b2\d{3}[A-Z]{2,}\d?\b/i, 'Xiaomi'], [/\bCPH\d|oppo/i, 'Oppo'], [/\bvivo|\bV2\d{3}/i, 'Vivo'], [/\bRMX\d|realme/i, 'Realme'], [/huawei|honor|\bJKM|\bLLD|\bYAL/i, 'Huawei / Honor'], [/nokia/i, 'Nokia'], [/moto|motorola/i, 'Motorola'], [/pixel/i, 'Google Pixel'], [/windows/i, 'Ordinateur Windows'], [/macintosh|mac os/i, 'Mac'], [/linux/i, 'Ordinateur Linux']]
export const marqueDe = t => (MARQUES.find(([re]) => re.test(t)) || [0, 'Autre'])[1]

export async function infosAppareil() {
  const ua = navigator.userAgent
  let modele = '', os = '', navigateur = ''
  try {
    const u = navigator.userAgentData
    if (u) {
      const h = await u.getHighEntropyValues(['model', 'platformVersion'])
      modele = h.model || ''
      os = ((u.platform || '') + ' ' + (h.platformVersion || '')).trim()
      navigateur = (u.brands || []).filter(b => !/not.?a.?brand/i.test(b.brand)).map(b => b.brand + ' ' + b.version).slice(-1)[0] || ''
    }
  } catch {}
  if (!os) os = /Android [\d.]+/.exec(ua)?.[0] || (/iPhone OS [\d_]+/.exec(ua)?.[0] || '').replace(/_/g, '.') || (/Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '')
  if (!modele) modele = /Android[^;]*;\s*([^;)]+)/.exec(ua)?.[1]?.trim() || (/iPhone/.test(ua) ? 'iPhone' : '')
  if (!navigateur) navigateur = (/(Edg|OPR|Chrome|Firefox|Safari)\/([\d.]+)/.exec(ua) || []).slice(1, 3).join(' ')
  let est = {}
  try { est = await navigator.storage.estimate() } catch {}
  return {
    appareil_id: idAppareil(), marque: marqueDe(modele + ' ' + ua), modele: modele.slice(0, 60), os: os.slice(0, 40), navigateur: navigateur.slice(0, 40),
    memoire_go: navigator.deviceMemory ?? null, coeurs: navigator.hardwareConcurrency ?? null, ecran: `${screen.width}x${screen.height}`,
    langue: navigator.language, reseau: navigator.connection?.effectiveType || '',
    stockage_utilise: est.usage ? Math.round(est.usage / 1048576) : null, stockage_quota: est.quota ? Math.round(est.quota / 1048576) : null,
    tas_js: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    installe: matchMedia('(display-mode: standalone)').matches
  }
}
