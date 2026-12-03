/* global Buffer */
/**
 * 一次性生成 src/static/icons 下的 PNG 图标与插画。
 * 来源：原模板内联 SVG（小程序不支持 <svg>，image+svg data URI 部分真机也不渲染）。
 * 运行：node scripts/gen-icons.mjs
 */
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/static/icons/')

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 11.5L12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  mall: '<svg viewBox="0 0 24 24" fill="none"><path d="M5 8h14l-1 12H6L5 8z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8V7a3 3 0 0 1 6 0v1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M15 13h4v3h-4a1.5 1.5 0 1 1 0-3z" stroke="currentColor" stroke-width="1.6"/><path d="M3 10h18" stroke="currentColor" stroke-width="1.6"/></svg>',
  mine: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.2" stroke="currentColor" stroke-width="1.6"/><path d="M5 19c1.2-3.2 3.7-4.8 7-4.8s5.8 1.6 7 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none"><path d="M15 5L8 12l7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 9a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" stroke="currentColor" stroke-width="1.6"/><path d="M10 20a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.6"/></svg>',
  bellNav: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4a5 5 0 00-5 5v3.6L5.4 16h13.2L17 12.6V9a5 5 0 00-5-5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 19a2 2 0 004 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 7h15l-1.5 9h-12L6 7z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 7L5 4H3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="20" r="1.2" fill="currentColor"/><circle cx="18" cy="20" r="1.2" fill="currentColor"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/></svg>',
  circle: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.1" stroke="currentColor" stroke-width="1.6"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08A1.65 1.65 0 0 0 10 3.09V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  pay: '<svg viewBox="0 0 24 24" fill="none"><rect x="4" y="6" width="16" height="13" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 10h8" stroke="currentColor" stroke-width="1.6"/></svg>',
  ship: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16v11H4z" stroke="currentColor" stroke-width="1.6"/><path d="M8 7V5h8v2" stroke="currentColor" stroke-width="1.6"/></svg>',
  recv: '<svg viewBox="0 0 24 24" fill="none"><path d="M3 7h13v10H3z" stroke="currentColor" stroke-width="1.6"/><path d="M16 10h5l2 3v4h-7" stroke="currentColor" stroke-width="1.6"/><circle cx="7" cy="19" r="1.4" stroke="currentColor" stroke-width="1.4"/><circle cx="18" cy="19" r="1.4" stroke="currentColor" stroke-width="1.4"/></svg>',
  refund: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v5l3 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  invite: '<svg viewBox="0 0 24 24" fill="none"><circle cx="9" cy="8" r="3" stroke="currentColor" stroke-width="1.6"/><path d="M4 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5" stroke="currentColor" stroke-width="1.6"/><path d="M17 8h4M19 6v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none"><circle cx="8" cy="8" r="2.4" stroke="currentColor" stroke-width="1.6"/><circle cx="16" cy="8" r="2.4" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="14.5" r="2.4" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 19c.6-2.2 2-3.3 3.5-3.3M19.5 19c-.6-2.2-2-3.3-3.5-3.3M9 19c.6-2 1.8-3 3-3s2.4 1 3 3" stroke="currentColor" stroke-width="1.6"/></svg>',
  service: '<svg viewBox="0 0 24 24" fill="none"><path d="M5 11a7 7 0 0 1 14 0v6a2 2 0 0 1-2 2h-3v-5h5" stroke="currentColor" stroke-width="1.6"/><path d="M5 17h5v5H7a2 2 0 0 1-2-2v-3z" stroke="currentColor" stroke-width="1.6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 21s7-6.2 7-11.2A7 7 0 1 0 5 9.8C5 14.8 12 21 12 21z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="9.8" r="2.2" stroke="currentColor" stroke-width="1.6"/></svg>',
  bank: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 10h16v8H4z" stroke="currentColor" stroke-width="1.6"/><path d="M3 10l9-6 9 6" stroke="currentColor" stroke-width="1.6"/><path d="M8 18v-5M12 18v-5M16 18v-5" stroke="currentColor" stroke-width="1.6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 20h4l11-11-4-4L4 16v4z" stroke="currentColor" stroke-width="1.6"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="1.6"/></svg>',
  exchange: '<svg viewBox="0 0 24 24" fill="none"><path d="M7 8h10" stroke="currentColor" stroke-width="1.6"/><path d="M13 5l4 3-4 3" stroke="currentColor" stroke-width="1.6"/><path d="M17 16H7" stroke="currentColor" stroke-width="1.6"/><path d="M11 13l-4 3 4 3" stroke="currentColor" stroke-width="1.6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
}

const PALETTES = {
  olive: { a: '#1C3332', b: '#5E8F8A', c: '#C5D9D6', d: '#F2F6F6' },
  slate: { a: '#2A3A48', b: '#6A8A96', c: '#D0DCE3', d: '#F3F6F8' },
  linen: { a: '#2C3A34', b: '#6A8B7A', c: '#C9D6CE', d: '#F1F5F3' },
  sand: { a: '#2A3A40', b: '#7A9AA0', c: '#D2DEE0', d: '#F3F6F7' },
  forest: { a: '#1E322E', b: '#4E7A72', c: '#C5D6D2', d: '#F0F5F4' },
  terracotta: { a: '#2A3438', b: '#6E8B90', c: '#D0DCDE', d: '#F2F5F6' },
  navy: { a: '#1E2428', b: '#5A656C', c: '#C8CED2', d: '#F0F2F3' },
  stone: { a: '#3A4046', b: '#8A939A', c: '#D5DADE', d: '#F4F6F7' },
}

function productArtSvg(p) {
  return `<svg viewBox="0 0 300 300"><rect width="300" height="300" fill="${p.d}"/><circle cx="236" cy="48" r="86" fill="${p.c}" opacity="0.7"/><circle cx="40" cy="250" r="76" fill="${p.a}" opacity="0.1"/><circle cx="72" cy="72" r="26" fill="none" stroke="${p.a}" stroke-width="1.2" opacity="0.28"/><circle cx="72" cy="72" r="10" fill="${p.b}" opacity="0.35"/><rect x="128" y="62" width="44" height="18" rx="3" fill="${p.a}" opacity="0.55"/><path d="M136 80h28v12l7 9v92c0 11-9 20-21 20s-21-9-21-20V101l7-9V80z" fill="${p.b}" opacity="0.88"/><path d="M144 128h36v28H144z" fill="${p.c}" opacity="0.85"/><line x1="24" y1="200" x2="88" y2="200" stroke="${p.a}" stroke-width="1" opacity="0.25"/></svg>`
}

const ENTRY_ART = {
  welfare:
    '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#1E252C"/><circle cx="108" cy="104" r="52" fill="none" stroke="#5E8F8A" stroke-width="1.4"/><circle cx="108" cy="104" r="22" fill="#5E8F8A" opacity="0.9"/><circle cx="108" cy="104" r="8" fill="#C5D9D6"/></svg>',
  cofounder:
    '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#161A1F"/><polygon points="108,46 150,72 150,124 108,150 66,124 66,72" fill="none" stroke="#C5D9D6" stroke-width="1.3"/><circle cx="108" cy="98" r="16" fill="#5E8F8A" opacity="0.9"/><circle cx="84" cy="114" r="8" fill="#C5D9D6" opacity="0.8"/><circle cx="132" cy="114" r="8" fill="#C5D9D6" opacity="0.8"/><line x1="96" y1="106" x2="84" y2="114" stroke="#C5D9D6" stroke-width="1.2"/><line x1="120" y1="106" x2="132" y2="114" stroke="#C5D9D6" stroke-width="1.2"/></svg>',
  startup:
    '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#1C3332"/><rect x="86" y="48" width="44" height="16" rx="3" fill="#C5D9D6" opacity="0.8"/><path d="M94 64h28v10l8 8v78c0 12-8 20-22 20s-22-8-22-20V82l8-8V64z" fill="#5E8F8A"/><path d="M102 110h28v24H102z" fill="#C5D9D6" opacity="0.7"/></svg>',
}

/** 任务清单：[文件名, svg, 颜色, 输出像素]。图标一律 3 倍分辨率保证清晰。 */
const JOBS = [
  // TabBar：默认 muted #5e666d / 激活 gold-d #3f6b67
  ...['home', 'mall', 'wallet', 'mine'].flatMap((name) => [
    [`tab-${name}-m.png`, ICONS[name], '#5e666d', 72],
    [`tab-${name}-a.png`, ICONS[name], '#3f6b67', 72],
  ]),
  // NavBar：ink 底浅色 #f3f6f7
  ['nav-back-f.png', ICONS.back, '#f3f6f7', 66],
  ['nav-bell-f.png', ICONS.bellNav, '#f3f6f7', 60],
  ['nav-cart-f.png', ICONS.cart, '#f3f6f7', 60],
  ['nav-dots-f.png', ICONS.dots, '#f3f6f7', 54],
  ['nav-circle-f.png', ICONS.circle, '#f3f6f7', 42],
  // 我的页：设置齿轮（gold-l）
  ['mine-gear-l.png', ICONS.gear, '#c5d9d6', 60],
  // 订单宫格（ink）
  ...['pay', 'ship', 'recv', 'refund'].map((name) => [`mine-${name}-ink.png`, ICONS[name], '#1a1e23', 84]),
  // 会员服务宫格（gold-d）
  ...['invite', 'team', 'service', 'pin', 'bank', 'bell', 'edit', 'exchange'].map(
    (name) => [`mine-${name}-d.png`, ICONS[name], '#3f6b67', 60],
  ),
  // 锁定面板（gold）
  ['lock-a.png', ICONS.lock, '#5e8f8a', 84],
  // 商品插画：实际只用 olive / slate 两色调（其余 6 色从未被引用，不再生成）
  ...['olive', 'slate'].map((tone) => [`product-${tone}.png`, productArtSvg(PALETTES[tone]), '', 600]),
  // 专区插画
  ...Object.entries(ENTRY_ART).map(([kind, svg]) => [`entry-${kind}.png`, svg, '', 432]),
  // 邀请海报品牌标
  [
    'poster-mark.png',
    '<svg viewBox="0 0 120 120"><polygon points="60,14 98,36 98,80 60,102 22,80 22,36" fill="none" stroke="#5E8F8A" stroke-width="1.2"/><polygon points="60,30 86,45 86,75 60,90 34,75 34,45" fill="#5E8F8A" opacity="0.9"/></svg>',
    '',
    360,
  ],
]

await mkdir(OUT, { recursive: true })

let count = 0
for (const [file, svg, color, pixels] of JOBS) {
  const body = color ? svg.split('currentColor').join(color) : svg
  await sharp(Buffer.from(body), { density: 300 })
    .resize(pixels, pixels)
    // 调色板量化：插画/线条图标视觉无损，体积显著减小
    // （微信质量检查要求包内图片+音频总大小 ≤ 200K）
    .png({ palette: true, quality: 85, effort: 9 })
    .toFile(path.join(OUT, file))
  count += 1
  console.log('✓', file)
}
console.log(`DONE: ${count} files -> ${OUT}`)
