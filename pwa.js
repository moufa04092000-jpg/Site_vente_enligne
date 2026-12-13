import zlib from 'node:zlib'
import config from './config.js'

const SW = `const C='app-v3';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(d.titre||'Alerte',{body:d.corps||'',icon:'/icon-admin-192.png',badge:'/icon-admin-192.png',vibrate:[300,150,300,150,300],tag:'alerte',renotify:true}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.includes('/admin.html')&&'focus' in c)return c.focus()}return clients.openWindow('/admin.html')}))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(C).then(x=>x.put(r,c));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('/'))))});`

const crc = b => {
  const t = []
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c }
  let r = -1
  for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8)
  return (r ^ -1) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, cr])
}
const png = (s, bg, ring, dot) => {
  const w = s * 4 + 1
  const raw = Buffer.alloc(s * w)
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - s / 2, y - s / 2) / s
      const col = d < .14 ? dot : d > .24 && d < .31 ? ring : bg
      raw.set([...col, 255], y * w + 1 + x * 4)
    }
  }
  const h = Buffer.alloc(13)
  h.writeUInt32BE(s, 0); h.writeUInt32BE(s, 4); h.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const manifeste = (o, p, couleur) => JSON.stringify({
  id: o.start, name: o.nom, short_name: o.court, start_url: o.start, scope: o.start,
  display: 'standalone', display_override: ['fullscreen', 'standalone'], orientation: 'portrait',
  background_color: couleur, theme_color: couleur, lang: 'fr',
  icons: [
    { src: `/icon-${p}192.png`, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: `/icon-${p}512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
})
const VERT = [10, 138, 95], OR = [245, 185, 66], BLANC = [255, 255, 255], NOIR = [20, 20, 20]

export const fichiers = () => ({
  '/manifest.webmanifest': [manifeste({ start: '/', nom: config.nom, court: config.nom.slice(0, 12) }, '', '#0a8a5f'), 'application/manifest+json'],
  '/manifest-admin.webmanifest': [manifeste({ start: '/admin.html', nom: config.nom + ' Gestion', court: 'Gestion' }, 'admin-', '#141414'), 'application/manifest+json'],
  '/icon-192.png': [png(192, VERT, BLANC, OR), 'image/png'],
  '/icon-512.png': [png(512, VERT, BLANC, OR), 'image/png'],
  '/icon-admin-192.png': [png(192, NOIR, OR, VERT), 'image/png'],
  '/icon-admin-512.png': [png(512, NOIR, OR, VERT), 'image/png'],
  '/sw.js': [SW, 'text/javascript']
})

export const pwa = () => ({
  name: 'pwa',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const f = fichiers()[req.url.split('?')[0]]
      if (!f) return next()
      res.setHeader('Content-Type', f[1]); res.end(f[0])
    })
  },
  generateBundle() {
    for (const [k, [source]] of Object.entries(fichiers())) this.emitFile({ type: 'asset', fileName: k.slice(1), source })
  }
})
