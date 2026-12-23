import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
// Playwright is only needed to redraw the icons; it is not a dependency of the app.
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright')
const wing = 'M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191Z'
const struts = 'M286 95V267M356 86V290'
const shield = 'M610.5 63L729 134C716 208 676 262 610.5 303C545 262 505 208 492 134Z'
const eye = 'M523 160C556 110 665 110 698 160C665 210 556 210 523 160Z'
const L1='M533.2 65 523.8 69 521.2 74.5 517 73.8 509.5 77 504.8 81 502.5 87 496.5 88.8 489.5 94 490.2 99.2 498.2 110.8 501.5 111.2 505.8 106.5 506.5 95.8 515.2 101.8 518 99.5 517.8 94.2 520 91.5 523 91.2 527.2 94.8 540.8 86 542.5 81.5Z'
const L2='M503.2 30Q499 28 496.8 29.8L484.8 39.8 489.8 48.2 497.5 46.8Q503 50 502 59.5L491.8 67.8 488 60.5 481.5 60.2 472.8 49.2 461.2 57.5 463.5 62.5 480.8 86.8 484.2 89.2 500.5 79.8 505.2 72.8 515.5 65.5Q520 44 503.2 30Z'
const R1='M682.5 62.2 677.5 69.8 673.5 78.8 682 89 688.8 86.5 692.5 91.8 699 87.4 698.5 97 704 99 715.8 108.8 723.8 96.5 723.5 92.2 713.2 85 708.8 77.8 698.8 73 686.8 63.2Z'
const R2='M709 23.5 703.8 29.8 707.8 36.5 703.8 40.5 697.2 37.8 688.2 51.2 687.5 55.5 700 67 709.8 71.8 714.5 78.2 730 88.8 733.2 88.2 752.5 61.8 754 57 743.5 48.5 738.5 52.2 729.2 65 717.5 57.5 715.5 53.8 717.8 49.2 725 45 728.5 37.8 719.5 29.2 714.5 30.5Z'
export const parts = { wing, struts, shield, eye, letters: [L1, L2, R1, R2] }
const defs = `<linearGradient id="w" x1="0" y1="86" x2="0" y2="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0b120c"/><stop offset=".16" stop-color="#12401c"/><stop offset=".42" stop-color="#23803a"/><stop offset="1" stop-color="#2f9b45"/></linearGradient>`
const half = `<path d="${wing}" fill="url(#w)" stroke="#111411" stroke-width="10" stroke-linejoin="round"/><path d="${struts}" stroke="#111411" stroke-width="10" fill="none"/>`
const core = (ink = '#111411', face = '#fbf9f6') => `<path d="${shield}" fill="${face}" stroke="${ink}" stroke-width="12.5" stroke-linejoin="miter"/><path d="${eye}" fill="${face}" stroke="${ink}" stroke-width="10" stroke-linejoin="miter"/><ellipse cx="610.5" cy="160" rx="25" ry="37" fill="#2a8f41" stroke="${ink}" stroke-width="9"/><ellipse cx="610.5" cy="160" rx="7" ry="23" fill="${ink}"/>`
const letters = `<g fill="#2a8f41" stroke="#111411" stroke-width="2.6" stroke-linejoin="round">${[L1, L2, R1, R2].map((d) => `<path d="${d}"/>`).join('')}</g>`
const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="104 16 1013 300"><defs>${defs}</defs>${half}<g transform="matrix(-1 0 0 1 1221 0)">${half}</g>${core()}${letters}</svg>`
// The icon is the team's whole emblem as it is on the door, with the team's name under it.
const bold = (x) => x.replaceAll('stroke-width="10"', 'stroke-width="15"').replaceAll('stroke-width="12.5"', 'stroke-width="17"')
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${defs}</defs><rect width="512" height="512" fill="#ece8e3"/><path d="M0 0H128L0 74Z M512 0H384L512 74Z M0 512V424L112 512Z M512 512V424L400 512Z" fill="#2a8f41"/><g transform="translate(256 208) scale(.475) translate(-610.5 -166)">${bold(`${half}<g transform="matrix(-1 0 0 1 1221 0)">${half}</g>${core()}`)}${letters}</g><text x="256" y="424" text-anchor="middle" direction="rtl" font-family="Wordmark0, Wordmark1" font-weight="900" font-size="122" fill="#111411">צוות 5</text></svg>`
// WORDMARK_FONTS: the font's Hebrew and Latin (digits) files, separated by a comma.
const faces = process.env.WORDMARK_FONTS.split(',').map((f, i) => `@font-face{font-family:Wordmark${i};src:url(data:font/woff2;base64,${readFileSync(f).toString('base64')});font-weight:100 900}`).join('')
const out = process.argv[2] ?? 'public'
writeFileSync(`${out}/logo.svg`, full)
const b = await chromium.launch(); const p = await b.newPage()
const shot = async (svg, w, h, file, bg = 'transparent') => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>${faces}</style><body style="margin:0;background:${bg}">${svg.replace('<svg', `<svg width="${w}" height="${h}"`)}`); await p.evaluate(() => Promise.all([document.fonts.load('900 20px Wordmark0', 'צוות'), document.fonts.load('900 20px Wordmark1', '5')])); await p.screenshot({ path: file, omitBackground: true }) }
for (const s of [180, 192, 512]) await shot(icon, s, s, `${out}/${s === 180 ? 'apple-touch-icon' : `icon-${s}`}.png`)
await b.close()
