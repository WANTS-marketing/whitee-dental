/* ==========================================================================
   치과 백과사전 — 데이터(assets/data/encyclopedia.json) → 페이지 (2026-12-23)
     node scripts/content/build-encyclopedia.js             원본 대조 → encyclopedia/index.html · encyclopedia/{slug}.html 120개 · sitemap.xml
     node scripts/content/build-encyclopedia.js --extract   원본(docs/content/encyclopedia-source.html)에서 데이터·그림을 처음부터 다시 뽑기 (데이터를 직접 고친 내용은 지워짐)
   - 데이터는 encyclopedia.json 한 곳. 페이지는 모두 자동 생성 — encyclopedia/*.html 을 직접 고치지 말 것 (데이터에 없는 페이지는 지움)
   - 원본은 내용 출처·대조용 (사이트에 올리지 않음). 원본의 '의료진 검수 전 초안입니다…' 문장은 옮기지 않음 (병원 제공 오픈용 원고)
   빠짐 검사 (매번) — 하나라도 다르면 페이지를 만들지 않고 멈춤
     1) 용어 수 120 · 분류별 수(COUNTS)
     2) 용어마다 원본과 데이터의 모든 칸(이름 · 영문 · 관련 검색어 · 정의 · 개념도 · 섹션 · 질문 · 관련 용어 · 관련 진료 · 참고자료) 개수와 문장
        병원 요청으로 문장을 고친 용어는 데이터에 "edited": true 를 넣으면 문장 차이는 알림만 하고 계속 (개수가 다르면 그래도 멈춤)
     3) 관련 용어가 없는 slug 를 가리키면 목록으로 알리고 멈춤
     4) 만든 페이지 HTML 에 그 용어의 문장이 모두 들어 있는지
   날짜(sitemap lastmod) = 데이터의 updated — 내용을 고치면 같이 고칠 것
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const SITE_URL = 'https://wants-marketing.github.io/whitee-dental';
const SRC = path.join(ROOT, 'docs/content/encyclopedia-source.html');
const DATA = path.join(ROOT, 'assets/data/encyclopedia.json');
const OUT = path.join(ROOT, 'encyclopedia');
const IMG = 'assets/images/encyclopedia';
const SITEMAP = path.join(ROOT, 'sitemap.xml');
const TOTAL = 120;
// 분류 (필터 순서) — [주소 ?cat= 키, 이름, 용어 수]
const CATS = [
  ['implant', '임플란트', 15], ['orthodontics', '치아교정', 15], ['aesthetic', '심미치료', 8], ['endodontics', '충치·신경치료', 12],
  ['periodontics', '잇몸치료', 10], ['scaling', '스케일링·예방', 8], ['wisdom-tooth', '사랑니·발치', 10], ['prosthodontics', '보철치료', 10],
  ['pediatric', '소아치과', 8], ['tmj', '턱관절', 6], ['anatomy', '치아 구조', 8], ['diagnosis', '검사·증상', 10],
];
const INITIALS = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', 'A–Z'];
const DRAFT = '의료진 검수 전 초안입니다. 참고자료는 분야별 기본 자료이며, 세부 용어별 추가 근거 확인 및 의료진 검수가 필요합니다.';
// 원본 그림(18개 용어가 4장을 나눠 씀) → 파일 이름. 순서 = 원본에 나오는 순서와 무관하게 설명·병소 표시로 구분
const figureId = (svg) => (/골유착/.test(svg) ? 'osseointegration' : /지대주/.test(svg) ? 'implant-structure' : /우식 병소/.test(svg) ? 'tooth-caries' : 'tooth-structure');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
const fail = (title, list) => { console.error(`✖ ${title}\n  - ${list.join('\n  - ')}`); process.exit(1); };
const write = (file, s) => { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== s) fs.writeFileSync(file, s); };

/* ---------- 원본 읽기 ---------- */
function parseSource() {
  const html = fs.readFileSync(SRC, 'utf8');
  const articles = JSON.parse(html.match(/<script id="article-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const figures = {};
  const terms = [...html.matchAll(/<a class="term" data-cat="([^"]*)" data-initial="([^"]*)"[^>]* href="#([^"]*)">.*?<p>(.*?)<\/p>/g)].map((m) => {
    const slug = m[3];
    const a = articles[slug];
    if (!a) fail('원본 오류', [`${slug}: 목록에는 있는데 본문이 없음`]);
    let rest = a; // 읽은 부분을 지워 나가, 끝에 남는 내용이 있으면 '읽지 못한 내용'으로 멈춤
    const take = (re, optional) => {
      const x = rest.match(re);
      if (!x) { if (optional) return null; fail('원본 읽기 실패', [`${slug}: ${re}`]); }
      rest = rest.replace(x[0], '');
      return x.slice(1).map((v) => unesc(v ?? ''));
    };
    const all = (s, re) => [...s.matchAll(re)].map((x) => x.slice(1).map(unesc));
    take(/<a class="back muted" href="#">[^<]*<\/a>/);
    const [cat] = take(/<div class="label">치과 백과사전 \/ ([^<]*)<\/div>/);
    if (cat !== unesc(m[1])) fail('원본 오류', [`${slug}: 목록 분류(${m[1]})와 본문 분류(${cat})가 다름`]);
    const [title] = take(/<h1>([^<]*)<\/h1>/);
    const [en] = take(/<div class="en">([^<]*)<\/div>/);
    const [syn] = take(/<p class="muted">관련 검색어: ([^<]*)<\/p>/);
    const [defTitle, definition] = take(/<div class="definition"><strong>([^<]*)<\/strong><p>([^<]*)<\/p><\/div>/);
    const svg = rest.match(/<svg[\s\S]*?<\/svg>/)?.[0];
    if (svg) { rest = rest.replace(svg, ''); figures[figureId(svg)] = svg; }
    const steps = all(rest, /<div class="node">([^<]*)<\/div>/g).flat();
    const [conceptTitle, , caption] = take(/<figure class="concept"><h2>([^<]*)<\/h2>(<div class="flow">(?:<div class="node">[^<]*<\/div>|<span class="arrow"[^>]*>→<\/span>)*<\/div>)<figcaption>([^<]*)<\/figcaption><\/figure>/);
    const faq = [];
    for (let q; (q = take(/<section class="qa"><h2>자주 묻는 질문<\/h2><p><strong>([^<]*)<\/strong><\/p><p>([^<]*)<\/p><\/section>/, true));) faq.push({ question: q[0], answer: q[1] });
    const rel = rest.match(/<section><h2>관련 용어<\/h2><div class="related">(.*?)<\/div><\/section>/);
    if (rel) rest = rest.replace(rel[0], '');
    const related = rel ? all(rel[1], /<a class="chip" href="#([^"]*)">([^<]*)<\/a>/g).map(([s]) => s) : [];
    const cta = take(/<div class="cta"><div><strong>([^<]*)<\/strong><div class="muted">([^<]*)<\/div><\/div><a href="([^"]*)"[^>]*>([^<]*)<\/a><\/div>/, true);
    const src = rest.match(/<div class="sources"><strong>([^<]*)<\/strong>((?:<div><a [^>]*>[^<]*<\/a><\/div>)*)<p>([^<]*)<\/p><\/div>/);
    if (!src || src[3] !== DRAFT) fail('원본 읽기 실패', [`${slug}: 참고자료`]);
    rest = rest.replace(src[0], '');
    const sources = all(src[2], /<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g).map(([url, name]) => ({ name, url }));
    const sections = [];
    for (let s; (s = take(/<section><h2>([^<]*)<\/h2><p>([^<]*)<\/p><\/section>/, true));) sections.push({ title: s[0], text: s[1] });
    const left = rest.replace(/<[^>]*>/g, '').trim();
    if (left) fail('원본에 읽지 못한 내용이 있음', [`${slug}: ${left.slice(0, 80)}`]);
    return {
      slug, category: cat, initial: m[2], title, en, synonyms: syn.split(' · '), summary: unesc(m[4]),
      definition: { title: defTitle, text: definition },
      concept: { title: conceptTitle, ...(svg ? { figure: figureId(svg) } : {}), steps, caption },
      sections, faq, related,
      treatment: cta ? { title: cta[0], text: cta[1], href: `../${cta[2].replace(`${SITE_URL}/`, '')}`, label: cta[3] } : null,
      sources: { title: unesc(src[1]), items: sources },
    };
  });
  const orphan = Object.keys(articles).filter((k) => !terms.some((t) => t.slug === k));
  if (orphan.length) fail('원본 오류', orphan.map((k) => `${k}: 본문은 있는데 목록에 없음`));
  return { terms, figures };
}

const source = parseSource();

if (process.argv.includes('--extract')) {
  const alt = (svg) => svg.match(/aria-label="([^"]*)"/)[1];
  fs.mkdirSync(path.join(ROOT, IMG), { recursive: true });
  // 그림 글자(13~14)는 모바일에서 너무 작아 20 으로 키움 — 그림·문구는 그대로
  for (const [id, svg] of Object.entries(source.figures)) write(path.join(ROOT, IMG, `${id}.svg`), `${svg.replace(/font-size="1[34]"/g, 'font-size="20"')}\n`);
  const data = {
    updated: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10),
    figures: Object.fromEntries(Object.entries(source.figures).map(([id, svg]) => [id, { file: `${id}.svg`, alt: alt(svg) }])),
    terms: source.terms,
  };
  fs.writeFileSync(DATA, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`원본에서 데이터를 새로 뽑음 — 용어 ${data.terms.length}개 · 그림 ${Object.keys(data.figures).length}장`);
}

/* ---------- 빠짐 검사 ---------- */
const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const { terms, figures } = data;
const bySlug = new Map(terms.map((t) => [t.slug, t]));
{
  const bad = [];
  const edits = [];
  if (bySlug.size !== terms.length) bad.push('데이터에 같은 slug 가 두 번 있음');
  if (terms.length !== TOTAL) bad.push(`용어 수: 데이터 ${terms.length} / 기준 ${TOTAL}`);
  if (source.terms.length !== TOTAL) bad.push(`용어 수: 원본 ${source.terms.length} / 기준 ${TOTAL}`);
  for (const [, name, n] of CATS) {
    const d = terms.filter((t) => t.category === name).length;
    const s = source.terms.filter((t) => t.category === name).length;
    if (d !== n || s !== n) bad.push(`분류 '${name}' 용어 수: 데이터 ${d} / 원본 ${s} / 기준 ${n}`);
  }
  for (const t of terms) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug) || t.slug === 'index') bad.push(`${t.slug}: 주소로 쓸 수 없는 slug`);
    if (!CATS.some(([, n]) => n === t.category)) bad.push(`${t.title}(${t.slug}): 모르는 분류 '${t.category}'`);
    if (!INITIALS.includes(/^[A-Z]$/i.test(t.initial) ? 'A–Z' : t.initial)) bad.push(`${t.title}(${t.slug}): 모르는 초성 '${t.initial}'`);
    if (!source.terms.some((s) => s.slug === t.slug)) bad.push(`${t.title}(${t.slug}): 원본에 없는 용어`);
    if (t.concept.figure && !(figures[t.concept.figure] && fs.existsSync(path.join(ROOT, IMG, figures[t.concept.figure].file)))) bad.push(`${t.title}(${t.slug}): 개념도 그림 파일 없음 — ${t.concept.figure}`);
    if (t.treatment && !fs.existsSync(path.join(OUT, t.treatment.href))) bad.push(`${t.title}(${t.slug}): 관련 진료 페이지 없음 — ${t.treatment.href}`);
  }
  const NAMES = { category: '분류', initial: '초성', title: '한글명', en: '영문명', synonyms: '관련 검색어', summary: '요약', definition: '정의', concept: '개념도', sections: '섹션', faq: '자주 묻는 질문', related: '관련 용어', treatment: '관련 진료', sources: '참고자료' };
  const LISTS = { 관련검색어: (t) => t.synonyms, '개념도 단계': (t) => t.concept.steps, 섹션: (t) => t.sections, 질문: (t) => t.faq, '관련 용어': (t) => t.related, 참고자료: (t) => t.sources.items };
  for (const s of source.terms) {
    const t = bySlug.get(s.slug);
    const who = `${s.title}(${s.slug})`;
    if (!t) { bad.push(`${who}: 데이터에 없음`); continue; }
    let counted = false;
    for (const [name, get] of Object.entries(LISTS)) {
      if (get(s).length !== get(t).length) { counted = true; bad.push(`${who} ${name} 개수: 원본 ${get(s).length} / 데이터 ${get(t).length}`); }
    }
    if (!counted) {
      const diff = Object.keys(NAMES).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(t[k])).map((k) => NAMES[k]);
      if (diff.length) (t.edited ? edits : bad).push(`${who} 문장이 원본과 다름: ${diff.join(', ')}`);
    }
  }
  const dead = terms.flatMap((t) => t.related.filter((r) => !bySlug.has(r)).map((r) => `${t.title}(${t.slug}) → ${r}`));
  if (dead.length) console.error(`✖ 관련 용어가 없는 slug 를 가리킴 ${dead.length}건\n  - ${dead.join('\n  - ')}`);
  if (bad.length) fail(`원본과 다름 ${bad.length}건 — 페이지를 만들지 않음 (병원 요청으로 고친 문장이면 그 용어에 "edited": true)`, bad);
  if (dead.length) process.exit(1);

  console.log(`원본 대조 통과 — 용어 ${terms.length}개`);
  console.log(`  분류별: ${CATS.map(([, n, c]) => `${n} ${c}`).join(' · ')}`);
  console.log('  용어별 (섹션/질문/관련 용어/참고자료)');
  for (const [, name] of CATS) console.log(`    [${name}] ${terms.filter((t) => t.category === name).map((t) => `${t.title} ${t.sections.length}/${t.faq.length}/${t.related.length}/${t.sources.items.length}`).join(' · ')}`);
  const sum = (f) => terms.reduce((n, t) => n + f(t), 0);
  console.log(`  합계: 섹션 ${sum((t) => t.sections.length)} · 질문 ${sum((t) => t.faq.length)} · 관련 용어 ${sum((t) => t.related.length)} (없는 slug 0) · 관련 진료 ${sum((t) => (t.treatment ? 1 : 0))} · 참고자료 ${sum((t) => t.sources.items.length)} · 개념도 그림 ${sum((t) => (t.concept.figure ? 1 : 0))}`);
  if (edits.length) console.log(`  문장을 고친 용어 (edited) ${edits.length}개\n    ${edits.join('\n    ')}`);
}

/* ---------- 페이지 ---------- */
const catKey = (name) => CATS.find(([, n]) => n === name)[0];
const ICON_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9v11h13V9"/></svg>';
const ICON_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
const SET = { '@type': 'DefinedTermSet', '@id': `${SITE_URL}/encyclopedia/index.html`, name: '화이트e치과 치과 백과사전', url: `${SITE_URL}/encyclopedia/index.html`, inLanguage: 'ko' };

function page({ file, title, desc, ogType, ld, dataPage, crumbs, h1, h1Desc, body }) {
  const url = `${SITE_URL}/encyclopedia/${file}`;
  return `<!DOCTYPE html>
<html lang="ko" data-root="..">
<!-- 자동 생성 — 직접 고치지 말 것 (데이터 assets/data/encyclopedia.json → node scripts/content/build-encyclopedia.js) -->
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="naver-site-verification" content="9bc82b586e6aa173ce4c34f00fa7825fdf2832b1">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="화이트e치과">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE_URL}/assets/images/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="화이트e치과 창원점·마산점">
  <meta property="og:locale" content="ko_KR">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="../assets/images/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="../apple-touch-icon.png">
  <link rel="manifest" href="../site.webmanifest">
  <meta name="theme-color" content="#16233F">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="../assets/css/variables.css">
  <link rel="stylesheet" href="../assets/css/common.css">
  <link rel="stylesheet" href="../assets/css/sub.css">
  <script src="../assets/js/config.js" defer></script>
  <script src="../assets/js/site-data.js" defer></script>
  <script src="../assets/js/api.js" defer></script>
  <script src="../assets/js/include.js" defer></script>
  <script src="../assets/js/common.js" defer></script>
  <script src="../assets/js/pages.js" defer></script>
  <script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', ...ld }, null, 2).replace(/</g, '\\u003c').replace(/^/gm, '  ')}
  </script>
</head>
<body class="is-sub has-subnav" data-page="${dataPage}">
  <div data-include="header"></div>

  <main id="main">
    <div class="sub-layout container">
      <div class="sub-body">
        <div class="sub-head">
          <ol class="breadcrumb" aria-label="현재 위치">
            <li><a class="breadcrumb__home" href="../index.html" aria-label="홈">${ICON_HOME}</a></li>
            <li><a href="../faq/index.html">FAQ</a></li>
${crumbs}
          </ol>
          <h1 class="sub-head__title">${esc(h1)}</h1>
          <p class="sub-head__desc">${esc(h1Desc)}</p>
        </div>
        <nav class="sub-tabs" aria-label="FAQ 하위 메뉴" data-group="FAQ">
          <ul class="sub-tabs__list">
            <li><a href="../faq/index.html">자주 묻는 질문</a></li>
            <li><a href="index.html" aria-current="page">치과 백과사전</a></li>
            <li><a href="../faq/contact.html">상담문의</a></li>
          </ul>
        </nav>

${body}
      </div>
    </div>
  </main>

  <div class="quick quick--float" data-include="quick" data-keep></div>
  <div data-include="footer"></div>
</body>
</html>
`;
}

/* 목록 — 카드 120개를 HTML 에 모두 넣고, 검색·필터는 pages.js initEncyclopedia 가 카드를 숨기고 보여 준다 */
function listPage() {
  const chip = (attr, key, name, n) => `            <li><button type="button" class="board-cats__btn" ${attr}="${esc(key)}" aria-pressed="${key === ''}">${esc(name)}${n === undefined ? '' : ` <span class="board-cats__n">${n}</span>`}</button></li>`;
  const card = (t) => `          <li class="ency-grid__item" data-cat="${catKey(t.category)}" data-initial="${/^[A-Z]$/i.test(t.initial) ? 'A–Z' : esc(t.initial)}" data-names="${esc([t.title, ...t.synonyms].join('|'))}">
            <a class="point-card ency-card" href="${t.slug}.html">
              <span class="point-card__no">${esc(t.category)}</span>
              <h2 class="point-card__title">${esc(t.title)}</h2>
              <span class="ency-card__en" lang="en">${esc(t.en)}</span>
              <p class="point-card__text">${esc(t.summary)}</p>
              <span class="ency-card__more" aria-hidden="true">자세히 보기 →</span>
            </a>
          </li>`;
  const body = `    <section class="sub-content">
      <div class="container ency">
        <p class="page-hint"><a class="page-hint__link" href="../faq/index.html">FAQ 바로가기 <span aria-hidden="true">→</span></a></p>
        <form class="board-search ency-search" role="search" data-ency-search>
          <input class="board-search__input" type="search" name="q" placeholder="용어 검색 (예: 골유착, 충치, ㅅㄱㅊㄹ)" aria-label="용어 검색 — 한글, 영문, 동의어, 초성" autocomplete="off" enterkeyhint="search">
          <button class="board-search__btn" type="submit" aria-label="검색">${ICON_SEARCH}</button>
        </form>
        <h2 class="ency-filter__title" id="ency-cats-title">진료별로 찾아보기</h2>
        <nav class="board-cats faq-cats ency-cats" aria-labelledby="ency-cats-title" data-ency-chips="cat">
          <ul class="board-cats__list">
${[chip('data-value', '', '전체', terms.length), ...CATS.map(([k, name, n]) => chip('data-value', k, name, n))].join('\n')}
          </ul>
        </nav>
        <h2 class="ency-filter__title" id="ency-initials-title">가나다순으로 찾아보기</h2>
        <nav class="board-cats faq-cats ency-cats" aria-labelledby="ency-initials-title" data-ency-chips="initial">
          <ul class="board-cats__list">
${[chip('data-value', '', '전체'), ...INITIALS.map((k) => chip('data-value', k, k))].join('\n')}
          </ul>
        </nav>
        <div class="board-tools ency-tools">
          <p class="board-tools__count"><span data-ency-count aria-live="polite">총 <b>${terms.length}</b>개 용어</span><button type="button" class="board-tools__clear" data-ency-reset hidden>검색 초기화</button></p>
        </div>
        <ul class="ency-grid" data-ency-list>
${terms.map(card).join('\n')}
        </ul>
        <p class="faq-list__empty" data-ency-empty hidden>검색 결과가 없습니다. 다른 용어를 검색해 주세요.</p>
      </div>
    </section>`;
  return page({
    file: 'index.html', title: '치과 백과사전 | 화이트e치과 | 창원치과 | 마산치과', ogType: 'website', dataPage: 'encyclopedia',
    desc: `치과 전문용어 ${terms.length}개를 한글, 영문, 동의어 및 진료별로 검색하는 치과 백과사전입니다.`,
    ld: SET, crumbs: '            <li aria-current="page">치과 백과사전</li>',
    h1: '치과 백과사전', h1Desc: '치과 진료에서 만나는 다양한 용어를 알기 쉽게 설명합니다.', body,
  });
}

function termPage(t) {
  const faqItem = (f, i) => `            <li class="accordion__item">
              <button class="accordion__btn" type="button" id="ency-q${i}" aria-expanded="${i === 0}" aria-controls="ency-a${i}"><span class="accordion__no" aria-hidden="true">Q</span><span class="accordion__q">${esc(f.question)}</span><span class="accordion__icon" aria-hidden="true"></span></button>
              <div class="accordion__panel" id="ency-a${i}" role="region" aria-labelledby="ency-q${i}"${i === 0 ? ' style="height: auto"' : ''}><p class="accordion__a">${esc(f.answer)}</p></div>
            </li>`;
  const fig = t.concept.figure && figures[t.concept.figure];
  const body = `    <article class="sub-content ency-term">
        <div class="ency-meta">
          <a class="ency-meta__cat" href="index.html?cat=${catKey(t.category)}">${esc(t.category)}</a>
          <p class="ency-meta__syn">관련 검색어: ${esc(t.synonyms.join(' · '))}</p>
        </div>
        <section class="ency-def">
          <h2 class="ency-def__title">${esc(t.definition.title)}</h2>
          <p class="ency-def__text">${esc(t.definition.text)}</p>
        </section>
        <figure class="ency-concept">
          <h2 class="ency-concept__title">${esc(t.concept.title)}</h2>
${fig ? `          <img class="ency-concept__img" src="../${IMG}/${fig.file}" alt="${esc(fig.alt)}" width="640" height="260" loading="lazy">\n` : ''}          <ol class="ency-flow">
${t.concept.steps.map((s) => `            <li class="ency-flow__step"><span class="ency-flow__box">${esc(s)}</span></li>`).join(`\n            <li class="ency-flow__arrow" aria-hidden="true">${ICON_ARROW}</li>\n`)}
          </ol>
          <figcaption class="ency-concept__caption">${esc(t.concept.caption)}</figcaption>
        </figure>
${t.sections.map((s) => `        <section class="ency-sec">
          <h2 class="ency-sec__title">${esc(s.title)}</h2>
          <p class="ency-sec__text">${esc(s.text)}</p>
        </section>`).join('\n')}
        <section class="ency-sec t-faq">
          <h2 class="ency-sec__title">자주 묻는 질문</h2>
          <ul class="accordion" data-ency-faq>
${t.faq.map(faqItem).join('\n')}
          </ul>
        </section>
        <section class="ency-sec">
          <h2 class="ency-sec__title">관련 용어</h2>
          <ul class="ency-related">
${t.related.map((r) => `            <li><a class="board-cats__btn" href="${r}.html">${esc(bySlug.get(r).title)}</a></li>`).join('\n')}
          </ul>
        </section>
${t.treatment ? `        <section class="ency-treat">
          <div>
            <h2 class="ency-treat__title">${esc(t.treatment.title)}</h2>
            <p class="ency-treat__text">${esc(t.treatment.text)}</p>
          </div>
          <a class="btn btn--line" href="${esc(t.treatment.href)}">${esc(t.treatment.label)}</a>
        </section>
` : ''}        <section class="ency-src">
          <h2 class="ency-src__title">${esc(t.sources.title)}</h2>
          <ul class="ency-src__list">
${t.sources.items.map((s) => `            <li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}<span class="sr-only"> (새 탭)</span></a></li>`).join('\n')}
          </ul>
        </section>
        <p class="ency-back"><a class="btn btn--dark" href="index.html">백과사전 목록</a></p>
    </article>`;
  return page({
    file: `${t.slug}.html`, title: `${t.title}(${t.en}) | 치과 백과사전 | 화이트e치과`, desc: t.summary, ogType: 'article', dataPage: 'encyclopedia-term',
    ld: { '@type': 'DefinedTerm', '@id': `${SITE_URL}/encyclopedia/${t.slug}.html`, name: t.title, alternateName: [t.en, ...t.synonyms], description: t.definition.text, url: `${SITE_URL}/encyclopedia/${t.slug}.html`, inLanguage: 'ko', inDefinedTermSet: SET },
    crumbs: `            <li><a href="index.html">치과 백과사전</a></li>\n            <li aria-current="page">${esc(t.title)}</li>`,
    h1: t.title, h1Desc: t.en, body,
  });
}

const pages = new Map([['index.html', listPage()], ...terms.map((t) => [`${t.slug}.html`, termPage(t)])]);

// 만든 HTML 에 데이터의 문장이 모두 들어 있는지
{
  const list = pages.get('index.html');
  const missing = [];
  for (const t of terms) {
    const main = pages.get(`${t.slug}.html`).split('<main id="main">')[1];
    const strings = [t.category, t.title, t.en, t.synonyms.join(' · '), t.definition.title, t.definition.text, t.concept.title, t.concept.caption, ...t.concept.steps,
      ...t.sections.flatMap((s) => [s.title, s.text]), ...t.faq.flatMap((f) => [f.question, f.answer]), ...t.related.map((r) => `${r}.html`),
      ...(t.treatment ? Object.values(t.treatment) : []), t.sources.title, ...t.sources.items.flatMap((s) => [s.name, s.url])];
    strings.filter((s) => !main.includes(esc(s))).forEach((s) => missing.push(`${t.title}(${t.slug}): ${s}`));
    if (![t.title, t.en, t.summary, `href="${t.slug}.html"`].every((s) => list.includes(s.startsWith('href') ? s : esc(s)))) missing.push(`목록 카드: ${t.title}(${t.slug})`);
  }
  if (missing.length) fail('만든 페이지에 빠진 내용이 있음', missing);
  if ([...pages.values()].some((h) => h.includes('검수 전 초안'))) fail('만든 페이지 오류', ["'의료진 검수 전 초안입니다…' 문장이 들어 있음"]);
}

fs.mkdirSync(OUT, { recursive: true });
const stale = fs.readdirSync(OUT).filter((f) => f.endsWith('.html') && !pages.has(f));
stale.forEach((f) => fs.unlinkSync(path.join(OUT, f)));
for (const [f, html] of pages) write(path.join(OUT, f), html);

/* ---------- 사이트맵 ---------- */
{
  const re = /(<!-- encyclopedia:sitemap -->)[\s\S]*?(\n {2}<!-- \/encyclopedia:sitemap -->)/;
  const xml = fs.readFileSync(SITEMAP, 'utf8');
  if (!re.test(xml)) fail('sitemap.xml', ['<!-- encyclopedia:sitemap --> 표시가 없음']);
  const urls = [...pages.keys()].map((f) => `\n  <url><loc>${SITE_URL}/encyclopedia/${f}</loc><lastmod>${data.updated}</lastmod></url>`).join('');
  write(SITEMAP, xml.replace(re, (m, a, b) => `${a}${urls}${b}`));
}
console.log(`encyclopedia/ 목록 1 + 용어 ${terms.length}개 페이지 · sitemap.xml ${pages.size}개 주소${stale.length ? ` · 지운 페이지 ${stale.join(', ')}` : ''}`);
