export function manifestePour(ent, couleur, admin = false) {
  const o = location.origin
  const logo = ent.logo
  const type = logo && /\.png($|\?)/i.test(logo) ? 'image/png' : 'image/jpeg'
  const src = logo || o + (admin ? '/icon-admin-192.png' : '/icon-192.png')
  const src5 = logo || o + (admin ? '/icon-admin-512.png' : '/icon-512.png')
  const t = logo ? type : 'image/png'
  const depart = admin ? o + '/admin.html' : o + '/?e=' + ent.slug
  const m = {
    id: admin ? o + '/admin.html?e=' + ent.slug : depart,
    name: admin ? ent.nom + ' Gestion' : ent.nom,
    short_name: admin ? 'Gestion' : ent.nom.slice(0, 12),
    start_url: depart, scope: admin ? depart : o + '/',
    display: 'standalone', display_override: ['fullscreen', 'standalone'], orientation: 'portrait',
    background_color: couleur, theme_color: couleur, lang: 'fr',
    icons: [{ src, sizes: '192x192', type: t, purpose: 'any' }, { src: src5, sizes: '512x512', type: t, purpose: 'any' }]
  }
  let l = document.querySelector('link[rel=manifest]')
  if (!l) { l = document.createElement('link'); l.rel = 'manifest'; document.head.appendChild(l) }
  l.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }))
  document.querySelector('link[rel=apple-touch-icon]')?.setAttribute('href', src)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', couleur)
}
