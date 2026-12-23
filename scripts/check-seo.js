/* ==========================================================================
   메타태그 · JSON-LD · 사이트맵 검사 (2026-12-23) — build-all.js 가 마지막에 실행, 문제가 있으면 멈춤
     node scripts/check-seo.js
   - 모든 페이지의 JSON-LD 가 JSON 으로 읽히는지 · @id 참조 · 별점·후기 없음 · FAQPage 는 FAQ 페이지만
   - 제목 형식 · 설명 80~120자 · 같은 제목·설명 · 필수 메타태그 · canonical 이 SITE_URL 인지 · noindex 가 목록과 같은지
   - 정식 주소(canonical · og:url · BreadcrumbList · DefinedTerm · sitemap)가 모두 PAGE_EXT(.php) 인지 · 상담·회원 페이지는 Organization 만
   - 상담·회원 데이터(이름 · 연락처 · 글)와 휴대폰 번호가 메타태그 · JSON-LD · sitemap · RSS 에 없는지
   - 페이지에 시안 주소(github.io 등)가 남아 있지 않은지 · sitemap · rss
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const S = require('./lib/seo.js');

const problems = [];
const EXT = S.config.PAGE_EXT;
const bad = (file, msg) => problems.push(`${file}: ${msg}`);
const files = ['.', 'about', 'treatment', 'community', 'faq', 'encyclopedia', 'member', 'admin']
  .flatMap((d) => fs.readdirSync(path.join(S.ROOT, d)).filter((f) => f.endsWith('.html')).map((f) => (d === '.' ? f : `${d}/${f}`)));
const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
const isView = (f) => /^community\/\w+-view\.html$/.test(f);
const seen = { title: new Map(), desc: new Map() };
const ids = new Set();
const refs = [];
const types = {};
let blocks = 0;
let publicPages = 0;

/* 개인정보 — 상담·회원 데이터의 이름·연락처·글 */
const people = ['inquiries', 'members'].flatMap((n) => JSON.parse(S.read(`assets/data/${n}.json`)));
const staff = new Set(S.SITE.doctors.map((d) => d.name));
const secrets = new Set(people.flatMap((p) => [p.name, p.phone, p.email, p.loginId, p.title, p.content, p.answer]).filter((v) => typeof v === 'string' && v.length > 1 && !staff.has(v)));
function personal(file, text) {
  for (const v of secrets) if (text.includes(v) || text.includes(S.esc(v))) bad(file, `상담·회원 데이터가 들어 있음: ${v.slice(0, 12)}…`);
  if (/01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/.test(text)) bad(file, '휴대폰 번호로 보이는 값이 있음');
}
for (const f of ['sitemap.xml', 'rss.xml']) personal(f, S.read(f));

for (const file of files) {
  const html = S.read(file);
  const head = html.slice(0, html.indexOf('</head>'));
  const get = (re) => { const m = head.match(re); return m ? unesc(m[1]) : null; };
  const noindex = /<meta name="robots" content="noindex, nofollow">/.test(head);
  personal(file, `${head.replace(/<script(?! type="application\/ld\+json")[\s\S]*?<\/script>/g, '')}`);
  if (noindex !== S.isNoindex(file)) bad(file, noindex ? 'noindex 인데 site.config.js ALWAYS_BLOCKED 목록에 없음' : 'ALWAYS_BLOCKED 목록에 있는데 noindex, nofollow 가 없음');
  if (/(?:href|content)="https?:\/\/[^"]*(?:github\.io|dnpgram)/.test(html)) bad(file, '시안 주소가 남아 있음');

  /* JSON-LD */
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    blocks += 1;
    let data;
    try { data = JSON.parse(m[1]); } catch (e) { bad(file, `JSON-LD 를 읽을 수 없음 — ${e.message}`); continue; }
    if (data['@context'] !== 'https://schema.org') bad(file, 'JSON-LD @context 가 없음');
    (function walk(o) {
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (!o || typeof o !== 'object') return;
      const t = [].concat(o['@type'] || []);
      t.forEach((x) => { types[x] = (types[x] || 0) + 1; });
      if (t.some((x) => /^(AggregateRating|Review|Rating)$/.test(x)) || o.aggregateRating || o.review) bad(file, '별점·후기 데이터가 있음');
      if (/^(member\/|faq\/contact)/.test(file) && t.some((x) => !/^(Organization|ImageObject)$/.test(x))) bad(file, `상담·회원 페이지에 ${t} 스키마가 있음`);
      if (t.includes('FAQPage') && file !== 'faq/index.html') bad(file, 'FAQPage 는 FAQ 페이지에만');
      if (o['@id']) { if (Object.keys(o).length === 1) refs.push([file, o['@id']]); else ids.add(o['@id']); }
      for (const [k, v] of Object.entries(o)) {
        if (v === '' || v == null) bad(file, `JSON-LD 빈 값: ${k}`);
        if (typeof v === 'string' && v.startsWith(S.SITE_URL) && /\.html(?=$|[?#])/.test(v)) bad(file, `정식 주소가 ${EXT} 가 아님: ${v}`);
        walk(v);
      }
    })(data);
  }

  if (noindex) continue;
  publicPages += 1;

  /* 메타태그 */
  const title = get(/<title>([\s\S]*?)<\/title>/);
  const desc = get(/<meta name="description" content="([^"]*)"/);
  if (file === 'index.html' ? title !== '화이트e치과 | 창원 상남동·마산 석전동 치과' : !title?.endsWith(` | ${S.TITLE_TAIL}`)) bad(file, `제목 형식: ${title}`);
  if (!desc || desc.length < 80 || desc.length > 120) bad(file, `설명 ${desc ? desc.length : 0}자 (80~120자)`);
  for (const [k, v] of [['title', title], ['desc', desc]]) {
    if (seen[k].has(v)) bad(file, `${k === 'title' ? '제목' : '설명'}이 ${seen[k].get(v)} 와 같음`); else seen[k].set(v, file);
  }
  const og = (p) => get(new RegExp(`<meta property="og:${p}" content="([^"]*)"`));
  if (!isView(file) && get(/<link rel="canonical" href="([^"]*)"/) !== S.urlOf(file)) bad(file, 'canonical 이 정식 주소와 다름');
  if (og('url') !== S.urlOf(file)) bad(file, 'og:url 이 정식 주소와 다름');
  if (og('title') !== title || og('description') !== desc) bad(file, 'og 제목·설명이 페이지와 다름');
  if (!og('image')?.startsWith(`${S.SITE_URL}/`)) bad(file, 'og:image 주소');
  for (const p of ['type', 'image:width', 'image:height', 'image:alt', 'site_name']) if (!og(p)) bad(file, `og:${p} 없음`);
  if (og('locale') !== 'ko_KR') bad(file, 'og:locale');
  if (get(/<meta name="twitter:card" content="([^"]*)"/) !== 'summary_large_image') bad(file, 'twitter:card');
  if ((head.match(/<title>/g) || []).length !== 1 || (head.match(/name="description"/g) || []).length !== 1) bad(file, '제목·설명 태그가 두 번');
  if (file !== 'index.html' && !html.includes('"BreadcrumbList"')) bad(file, 'BreadcrumbList 없음');
}
for (const [file, id] of refs) if (!ids.has(id)) bad(file, `JSON-LD 가 없는 @id 를 가리킴: ${id}`);

/* sitemap · rss */
const locs = [...S.read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/g)].map((m) => unesc(m[1]));
if (new Set(locs).size !== locs.length) bad('sitemap.xml', '같은 주소가 두 번');
for (const u of locs) {
  if (/\.html/.test(u)) bad('sitemap.xml', `${EXT} 주소가 아님: ${u}`);
  const f = u.startsWith(`${S.SITE_URL}/`) ? u.slice(S.SITE_URL.length + 1).split('?')[0].replace(EXT, '.html') || 'index.html' : null;
  if (!f || !files.includes(f)) bad('sitemap.xml', `없는 페이지: ${u}`);
  else if (S.isNoindex(f)) bad('sitemap.xml', `검색 차단 페이지: ${u}`);
}
for (const f of files) if (!S.isNoindex(f) && !isView(f) && !locs.includes(S.urlOf(f))) bad('sitemap.xml', `빠진 페이지: ${f}`);
for (const [, u] of S.read('rss.xml').matchAll(/<link>([^<]*)<\/link>/g)) if (u !== `${S.SITE_URL}/` && !new RegExp(`/community/(news|notice)-view\\${EXT}\\?id=`).test(u)) bad('rss.xml', `공지·소식이 아닌 글: ${u}`);
if (/\[더미\]/.test(S.read('rss.xml'))) bad('rss.xml', '더미 글이 들어 있음');

if (problems.length) { console.error(`✖ 검색 정보 검사 ${problems.length}건\n  - ${problems.join('\n  - ')}`); process.exit(1); }
console.log(`검색 정보 검사 통과 — 공개 페이지 ${publicPages}개(제목·설명 중복 0, 설명 80~120자) · 항상 차단 ${files.length - publicPages}개 · JSON-LD ${blocks}개 모두 JSON 으로 읽힘 · sitemap ${locs.length}개`);
console.log(`  JSON-LD 종류: ${Object.entries(types).filter(([t]) => !/^(ListItem|Question|Answer|PostalAddress|GeoCoordinates|OpeningHoursSpecification|ImageObject)$/.test(t)).map(([t, n]) => `${t} ${n}`).join(' · ')}`);
