/* ==========================================================================
   파비콘 · 홈 화면 아이콘 만들기 (2026-12-07)
     node scripts/build-icons.js
   원본: assets/images/favicon-source.png (정사각에 가까운 투명 PNG, 512px 이상 권장 · 8bit RGB/RGBA)
   만드는 파일
     favicon.ico                        16·32·48 (투명 배경, 여백 없음) — 브라우저 탭
     apple-touch-icon.png               180×180 (흰 배경 + 여백) — 아이폰 '홈 화면에 추가'
     assets/images/icons/icon-192.png   192×192 (흰 배경 + 여백) — 안드로이드 홈 화면
     assets/images/icons/icon-512.png   512×512 (흰 배경 + 여백)
     site.webmanifest                   이름 · 아이콘 · 색
   페이지 <head> 링크는 각 페이지에 직접 있음 (favicon.ico · icon-192 · apple-touch-icon · manifest)
   다른 프로그램 없이 Node 만으로 동작 (PNG 읽기·줄이기·쓰기를 이 파일 안에서 처리)
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'assets/images/favicon-source.png');
const BG = [255, 255, 255]; // 홈 화면 아이콘 배경
const INNER = 0.75; // 홈 화면 아이콘에서 심볼이 차지하는 비율 (나머지는 여백 — 안드로이드·iOS 가 모서리를 둥글게 잘라도 심볼이 안 잘리게)
const MANIFEST = {
  name: '화이트e치과',
  short_name: '화이트e치과',
  icons: [
    { src: 'assets/images/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'assets/images/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
  start_url: './',
  display: 'browser',
  theme_color: '#16233F',
  background_color: '#FFFFFF',
};

/* ---------- PNG 읽기 (8bit, 인터레이스 없음, 그레이·RGB·RGBA·팔레트) → RGBA ---------- */
function readPng(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('PNG 파일이 아닙니다');
  let pos = 8; let w; let h; let depth; let type; let interlace; let plte; let trns;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos); const name = buf.toString('ascii', pos + 4, pos + 8); const data = buf.slice(pos + 8, pos + 8 + len);
    if (name === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
    else if (name === 'PLTE') plte = data;
    else if (name === 'tRNS') trns = data;
    else if (name === 'IDAT') idat.push(data);
    else if (name === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || interlace) throw new Error(`지원하지 않는 PNG 형식(비트 ${depth}, 인터레이스 ${interlace}) — 8bit 일반 PNG 로 저장해 주세요`);
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!ch) throw new Error(`지원하지 않는 색 형식 ${type}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y += 1) {
    const f = raw[y * (stride + 1)]; const row = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= ch ? px[y * stride + x - ch] : 0; const b = y ? px[(y - 1) * stride + x] : 0; const c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0;
      let p;
      if (f === 0) p = 0; else if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else { const q = a + b - c; const pa = Math.abs(q - a); const pb = Math.abs(q - b); const pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = (row[x] + p) & 255;
    }
  }
  const out = new Float64Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    let r; let g; let bl; let al = 255;
    if (type === 6) { [r, g, bl, al] = px.slice(i * 4, i * 4 + 4); }
    else if (type === 2) { [r, g, bl] = px.slice(i * 3, i * 3 + 3); }
    else if (type === 4) { r = g = bl = px[i * 2]; al = px[i * 2 + 1]; }
    else if (type === 0) { r = g = bl = px[i]; }
    else { const k = px[i]; [r, g, bl] = plte.slice(k * 3, k * 3 + 3); al = trns && k < trns.length ? trns[k] : 255; }
    out.set([r, g, bl, al], i * 4);
  }
  return { w, h, px: out };
}

/* ---------- 정사각으로 (투명 여백, 가운데) ---------- */
function square(img) {
  const s = Math.max(img.w, img.h); const ox = Math.floor((s - img.w) / 2); const oy = Math.floor((s - img.h) / 2);
  const px = new Float64Array(s * s * 4);
  for (let y = 0; y < img.h; y += 1) px.set(img.px.subarray(y * img.w * 4, (y + 1) * img.w * 4), ((y + oy) * s + ox) * 4);
  return { w: s, h: s, px };
}

/* ---------- 줄이기 (면적 평균, 투명도 반영) ---------- */
function resize(img, W, H) {
  const out = new Float64Array(W * H * 4); const sx = img.w / W; const sy = img.h / H;
  for (let Y = 0; Y < H; Y += 1) {
    const y0 = Y * sy; const y1 = y0 + sy;
    for (let X = 0; X < W; X += 1) {
      const x0 = X * sx; const x1 = x0 + sx; let r = 0; let g = 0; let b = 0; let a = 0; let area = 0;
      for (let y = Math.floor(y0); y < Math.ceil(y1); y += 1) {
        const wy = Math.min(y + 1, y1) - Math.max(y, y0);
        for (let x = Math.floor(x0); x < Math.ceil(x1); x += 1) {
          const wt = wy * (Math.min(x + 1, x1) - Math.max(x, x0)); const i = (y * img.w + x) * 4; const al = img.px[i + 3] / 255;
          r += img.px[i] * al * wt; g += img.px[i + 1] * al * wt; b += img.px[i + 2] * al * wt; a += al * wt; area += wt;
        }
      }
      const o = (Y * W + X) * 4;
      if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
      out[o + 3] = (a / area) * 255;
    }
  }
  return { w: W, h: H, px: out };
}

/* ---------- 배경 위에 가운데 놓기 ---------- */
function onBackground(img, size) {
  const inner = Math.round(size * INNER); const logo = resize(img, inner, inner); const off = Math.floor((size - inner) / 2);
  const px = new Float64Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) px.set([...BG, 255], i * 4);
  for (let y = 0; y < inner; y += 1) for (let x = 0; x < inner; x += 1) {
    const s = (y * inner + x) * 4; const d = ((y + off) * size + x + off) * 4; const a = logo.px[s + 3] / 255;
    for (let c = 0; c < 3; c += 1) px[d + c] = logo.px[s + c] * a + px[d + c] * (1 - a);
  }
  return { w: size, h: size, px };
}

/* ---------- PNG 쓰기 ---------- */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(name, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(name, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function writePng(img, alpha) {
  const ch = alpha ? 4 : 3; const raw = Buffer.alloc((img.w * ch + 1) * img.h);
  for (let y = 0; y < img.h; y += 1) for (let x = 0; x < img.w; x += 1) for (let c = 0; c < ch; c += 1) {
    raw[y * (img.w * ch + 1) + 1 + x * ch + c] = Math.max(0, Math.min(255, Math.round(img.px[(y * img.w + x) * 4 + c])));
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- ICO (안에 PNG 여러 장) ---------- */
function writeIco(pngs) {
  const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = 6 + 16 * pngs.length;
  const dirs = pngs.map(([s, b]) => { const d = Buffer.alloc(16); d[0] = s; d[1] = s; d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6); d.writeUInt32LE(b.length, 8); d.writeUInt32LE(off, 12); off += b.length; return d; });
  return Buffer.concat([head, ...dirs, ...pngs.map((x) => x[1])]);
}

/* ---------- 실행 ---------- */
if (!fs.existsSync(SRC)) { console.error(`원본이 없습니다: ${path.relative(ROOT, SRC)}`); process.exit(1); }
const src = square(readPng(SRC));
if (src.w < 512) console.warn(`⚠ 원본이 ${src.w}px — 512px 이상이면 512 아이콘이 더 선명합니다`);
const files = {
  'favicon.ico': writeIco([16, 32, 48].map((s) => [s, writePng(resize(src, s, s), true)])),
  'apple-touch-icon.png': writePng(onBackground(src, 180), false),
  'assets/images/icons/icon-192.png': writePng(onBackground(src, 192), false),
  'assets/images/icons/icon-512.png': writePng(onBackground(src, 512), false),
  'site.webmanifest': `${JSON.stringify(MANIFEST, null, 2)}\n`,
};
for (const [rel, data] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, rel), data);
  console.log(`  ${rel} (${(Buffer.byteLength(data) / 1024).toFixed(1)}KB)`);
}
console.log('아이콘 생성 완료');
