import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
// Playwright is only needed to redraw the icons; it is not a dependency of the app.
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright')
const wing = 'M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191Z'
const shield = 'M610.5 63L729 134C716 208 676 262 610.5 303C545 262 505 208 492 134Z'
const eye = 'M523 160C556 110 665 110 698 160C665 210 556 210 523 160Z'
const L1='M533.2 65 523.8 69 521.2 74.5 517 73.8 509.5 77 504.8 81 502.5 87 496.5 88.8 489.5 94 490.2 99.2 498.2 110.8 501.5 111.2 505.8 106.5 506.5 95.8 515.2 101.8 518 99.5 517.8 94.2 520 91.5 523 91.2 527.2 94.8 540.8 86 542.5 81.5Z'
const L2='M503.2 30Q499 28 496.8 29.8L484.8 39.8 489.8 48.2 497.5 46.8Q503 50 502 59.5L491.8 67.8 488 60.5 481.5 60.2 472.8 49.2 461.2 57.5 463.5 62.5 480.8 86.8 484.2 89.2 500.5 79.8 505.2 72.8 515.5 65.5Q520 44 503.2 30Z'
const R1='M682.5 62.2 677.5 69.8 673.5 78.8 682 89 688.8 86.5 692.5 91.8 699 87.4 698.5 97 704 99 715.8 108.8 723.8 96.5 723.5 92.2 713.2 85 708.8 77.8 698.8 73 686.8 63.2Z'
const R2='M709 23.5 703.8 29.8 707.8 36.5 703.8 40.5 697.2 37.8 688.2 51.2 687.5 55.5 700 67 709.8 71.8 714.5 78.2 730 88.8 733.2 88.2 752.5 61.8 754 57 743.5 48.5 738.5 52.2 729.2 65 717.5 57.5 715.5 53.8 717.8 49.2 725 45 728.5 37.8 719.5 29.2 714.5 30.5Z'
export const parts = { wing, shield, eye, letters: [L1, L2, R1, R2] }
const defs = `<linearGradient id="w" x1="0" y1="86" x2="0" y2="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0b120c"/><stop offset=".16" stop-color="#12401c"/><stop offset=".42" stop-color="#23803a"/><stop offset="1" stop-color="#2f9b45"/></linearGradient>`
const half = `<path d="${wing}" fill="url(#w)" stroke="#111411" stroke-width="10" stroke-linejoin="round"/>`
const core = (ink = '#111411', face = '#fbf9f6') => `<path d="${shield}" fill="${face}" stroke="${ink}" stroke-width="12.5" stroke-linejoin="miter"/><path d="${eye}" fill="${face}" stroke="${ink}" stroke-width="10" stroke-linejoin="miter"/><ellipse cx="610.5" cy="160" rx="25" ry="37" fill="#2a8f41" stroke="${ink}" stroke-width="9"/><ellipse cx="610.5" cy="160" rx="7" ry="23" fill="${ink}"/>`
const letters = `<g fill="#2a8f41" stroke="#111411" stroke-width="2.6" stroke-linejoin="round">${[L1, L2, R1, R2].map((d) => `<path d="${d}"/>`).join('')}</g>`
const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="104 16 1013 308"><defs>${defs}</defs>${half}<g transform="matrix(-1 0 0 1 1221 0)">${half}</g>${core()}${letters}</svg>`
// The icon is the app's own and not the team's: a tick whose long arm is a feather, light ("קל") and done. Another team
// has the same one in its own colour, so on a phone with two of them each is known at once.
const icon = ([from, to], ink = '#fff') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="a" x1="60" y1="0" x2="452" y2="512" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
<mask id="m" maskUnits="userSpaceOnUse" x="-200" y="-400" width="400" height="500"><rect x="-200" y="-400" width="400" height="500" fill="#fff"/><g fill="none" stroke="#000" stroke-width="13" stroke-linecap="round"><path d="M-1 -84C-3 -140 -1 -186 9 -250"/><path d="M-1 -104L84 -164M1 -168L-84 -228"/></g></mask></defs>
<rect width="512" height="512" fill="url(#a)"/><g transform="translate(-4 8)"><path d="M120 266L208 362" stroke="${ink}" stroke-width="50" stroke-linecap="round"/><g transform="translate(208 362) rotate(40)"><path d="M0 0V-22" stroke="${ink}" stroke-width="50" stroke-linecap="round"/><path d="M-25 -4C-78 -84 -76 -204 16 -338C82 -250 90 -104 25 -4Z" fill="${ink}" stroke="${ink}" stroke-width="8" stroke-linejoin="round" mask="url(#m)"/></g></g></svg>`
const out = process.argv[2] ?? 'public'
writeFileSync(`${out}/logo.svg`, full)
const b = await chromium.launch(); const p = await b.newPage()
const shot = async (svg, w, h, file, bg = 'transparent') => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<body style="margin:0;background:${bg}">${svg.replace('<svg', `<svg width="${w}" height="${h}"`)}`); await p.screenshot({ path: file, omitBackground: true }) }
const TEAMS = { 5: [['#43c46b', '#0b6b32']], 1: [['#ffffff', '#dcd8d0'], '#1c1e1c'], 2: [['#ae6dee', '#5e2b9a']], 3: [['#4c99f8', '#154aa0']], 4: [['#f4514f', '#9b0f1b']], 6: [['#ffd93b', '#e6a700'], '#2c2407'], 7: [['#9aa7b3', '#4a5661']] }
for (const [n, look] of Object.entries(TEAMS)) {
  const folder = n === '5' ? out : `${out}/${n}`
  mkdirSync(folder, { recursive: true })
  for (const s of [180, 192, 512]) await shot(icon(...look), s, s, `${folder}/${s === 180 ? 'apple-touch-icon' : `icon-${s}`}.png`)
}
await b.close()
