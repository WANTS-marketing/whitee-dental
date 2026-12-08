/* ==========================================================================
   3D 디지털 시스템 공통 블록을 진료 페이지 HTML 에 미리 쓰기 (2026-12-08)
     node scripts/content/build-digital.js
   - 데이터·HTML 모양 = assets/js/site-data.js SITE.digitalSystem · SITE.digitalSystemHtml (화면의 pages.js 와 같은 함수)
   - treatment/*.html 의 <section ... data-dsys="진료 slug"> 안쪽을 다시 쓴다 (검색엔진·JS 없이도 보이게)
   - 넣을 페이지를 늘리려면 그 페이지에 빈 <section class="t-sec t-digital t-dsys" id="t-dsys" data-dsys="slug" aria-labelledby="t-dsys-title"></section> 을 두고 실행
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/site-data.js'), 'utf8'), ctx);
const SITE = ctx.window.SITE;

const dir = path.join(ROOT, 'treatment');
let n = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html'))) {
  const p = path.join(dir, f);
  const s = fs.readFileSync(p, 'utf8');
  const out = s.replace(/(<section\b[^>]*\bdata-dsys="([\w-]+)"[^>]*>)[\s\S]*?(<\/section>)/g, (m, open, slug, close) => { n++; return open + SITE.digitalSystemHtml(slug) + close; });
  if (out !== s) { fs.writeFileSync(p, out); console.log(`  ${f}`); }
}
console.log(`3D 디지털 시스템 블록 ${n}곳 확인 (바뀐 파일만 위에 표시)`);
