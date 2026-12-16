export const FILE = 'file_ventes'
const ouvrir = () => new Promise((ok, ko) => {
  const r = indexedDB.open('boutique', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => ko(r.error)
})
export const lire = async cle => {
  try {
    const db = await ouvrir()
    return await new Promise(ok => { const q = db.transaction('kv').objectStore('kv').get(cle); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null) })
  } catch { return null }
}
export const ecrire = async (cle, val) => {
  try {
    const db = await ouvrir()
    await new Promise((ok, ko) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(val, cle); t.oncomplete = ok; t.onerror = () => ko(t.error) })
  } catch {}
}
export const protegerStockage = () => { try { navigator.storage?.persist?.() } catch {} }
export const nouveauId = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) })
export const refLocale = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')

export async function synchroniserFile(sb) {
  const f = (await lire(FILE)) || []
  let envoyees = 0, erreurs = 0
  if (!f.length || !navigator.onLine) return { envoyees, erreurs, restantes: f.length }
  const reste = []
  for (const v of f) {
    if (v.etat === 'refusee') { reste.push(v); continue }
    try {
      const { error } = await sb.rpc('vendre_en_boutique', { p_entreprise: v.entreprise_id, p_synchro: v.synchro, p_reference: v.reference, p_nom: v.nom, p_tel: v.tel, p_paiement: v.paiement, p_lignes: v.lignes.map(l => ({ produit_id: l.produit_id, quantite: l.quantite, texte: l.texte })), p_date: v.date })
      if (!error) { envoyees++; continue }
      erreurs++
      if (/jwt|token|fetch|network|failed|connexion requise/i.test(error.message || '')) reste.push(v)
      else reste.push({ ...v, etat: 'refusee', message: error.message })
    } catch { erreurs++; reste.push(v) }
  }
  await ecrire(FILE, reste)
  return { envoyees, erreurs, restantes: reste.length }
}
