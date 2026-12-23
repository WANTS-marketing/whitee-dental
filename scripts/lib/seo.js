/* ==========================================================================
   메타태그 · 구조화 데이터(JSON-LD) 공용 함수 (2026-12-23)
   쓰는 곳: scripts/content/build-seo.js · build-encyclopedia.js · build-treatments.js · build-sitemap.js · scripts/build-ftp.js · scripts/check-seo.js
   지점·의료진·SNS·진료시간 = assets/js/site-data.js, 메뉴 = components/header.html — 화면과 같은 데이터만 쓴다
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const config = require('../site.config.js');

const ROOT = path.resolve(__dirname, '../..');
const SITE_URL = config.SITE_URL.replace(/\/+$/, '');
const SITE_NAME = '화이트e치과';
const TITLE_TAIL = `${SITE_NAME} 창원·마산`;
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
/** 내용이 같으면 쓰지 않음 */
const write = (p, s) => { const f = path.join(ROOT, p); if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) fs.writeFileSync(f, s); };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** 저장소 파일 경로(.html) → 정식 주소 ('index.html' = 사이트 맨 위, 나머지는 서버 확장자 PAGE_EXT). 뒤에 #앵커 가능 */
const urlOf = (file) => `${SITE_URL}/${file === 'index.html' ? '' : file.replace(/\.html(?=$|#)/, config.PAGE_EXT)}`;
/** 항상 차단 페이지인지 (site.config.js ALWAYS_BLOCKED) */
const isNoindex = (file) => config.ALWAYS_BLOCKED.some((p) => (p.endsWith('/') ? file.startsWith(p) : p === file));
const titleOf = (name) => `${name} | ${TITLE_TAIL}`;

const sandbox = { window: {} };
vm.runInNewContext(read('assets/js/site-data.js'), sandbox);
const SITE = sandbox.window.SITE;

/* ---------- 메타태그 ---------- */
const OG_IMAGE = { url: `${SITE_URL}/assets/images/og-image.jpg`, width: 1200, height: 630, alt: '화이트e치과 창원점·마산점' };
const verifyTag = (label, name, value) => (value ? `<meta name="${name}" content="${esc(value)}">` : `<!-- ${label} 소유 확인 태그 자리 (${name}) — 값은 scripts/site.config.js VERIFY -->`);
/** 제목 ~ twitter:card 까지. noCanonical = 글마다 주소가 달라 화면에서 넣는 페이지(board.js 가 og:url 에 ?id= 를 붙여 만듦) */
function metaTags({ file, title, desc, ogType = 'website', noCanonical = false }) {
  const url = urlOf(file);
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    ...(isNoindex(file) ? ['<meta name="robots" content="noindex, nofollow">'] : [
      verifyTag('네이버', 'naver-site-verification', config.VERIFY.naver),
      verifyTag('구글', 'google-site-verification', config.VERIFY.google),
    ]),
    noCanonical ? '<!-- canonical 은 글마다 달라 화면에서 넣음 (assets/js/board.js — 아래 og:url + ?id=) -->' : `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${OG_IMAGE.url}">`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}">`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}">`,
    `<meta property="og:image:alt" content="${esc(OG_IMAGE.alt)}">`,
    '<meta property="og:locale" content="ko_KR">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].map((x) => `  ${x}`).join('\n');
}
/** JSON-LD script 태그 — 답변에 '<' 가 있어도 태그가 끊기지 않게 \u003c 로 */
const ldScript = (obj) => `  <script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', ...obj }, null, 2).replace(/</g, '\\u003c').replace(/^/gm, '  ')}\n  </script>`;

/* ---------- 메뉴 → 경로(BreadcrumbList) ---------- */
/** 헤더 PC 메뉴: [{ name, file, items: [{ name, file }] }] */
const MENU = (() => {
  const nav = read('components/header.html').match(/<ul class="gnb__list">[\s\S]*?<\/nav>/)[0];
  const text = (s) => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim();
  const file = (href) => href.replace('{{ROOT}}/', '');
  return nav.split('<li class="gnb__item">').slice(1).map((s) => {
    const top = s.match(/<a class="gnb__link" href="([^"]+)">([\s\S]*?)<\/a>/);
    return { name: text(top[2]), file: file(top[1]), items: [...s.split('gnb__sub')[1].matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map((m) => ({ name: text(m[2]), file: file(m[1]) })) };
  });
})();
/** trail = 메뉴 아래 단계 [{ name, file }] · parent = 메뉴에 있는 상위 페이지 파일(없으면 홈 바로 아래) */
function breadcrumb(file, { parent = file, trail = [] } = {}) {
  const group = MENU.find((g) => g.items.some((i) => i.file === parent));
  const steps = [{ name: '홈', file: 'index.html' }, ...(group ? [{ name: group.name, file: group.file }, group.items.find((i) => i.file === parent)] : []), ...trail];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${urlOf(file)}#breadcrumb`,
    itemListElement: steps.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, item: urlOf(s.file) })),
  };
}

/* ---------- 병원 · 지점 · 의료진 ---------- */
const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const branchId = (id) => urlOf(`about/clinic.html#${id}`);
// 다른 페이지에 있는 항목을 가리킬 때 — 그 페이지만 읽어도 알 수 있게 종류·이름을 함께
const orgRef = () => ({ '@type': 'Organization', '@id': ORG_ID, name: SITE_NAME });
const siteRef = () => ({ '@type': 'WebSite', '@id': WEBSITE_ID, name: SITE_NAME, url: urlOf('index.html') });
const branchRef = (b) => ({ '@type': 'Dentist', '@id': branchId(b.id), name: `${SITE_NAME} ${b.name}` });
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** 진료시간 — site-data.js hours 그대로. 점심·저녁 휴게는 그 시간을 빼고 나눠 적는다(라벨에 '평일' 이 있으면 평일만).
    일요일은 휴진(00:00–00:00). 공휴일은 날짜마다 달라(평일/토요일 공휴일 시간이 다르고 명절은 휴진) 넣지 않음 — 화면 표에는 있음 */
function openingHours(b) {
  const span = (t) => t.split('–').map((x) => x.trim());
  const find = (re) => b.hours.find((h) => re.test(h.label));
  const breaks = b.hours.filter((h) => /^(점심|저녁)시간/.test(h.label));
  const out = [];
  for (const [re, days, isWeekday] of [[/^평일$/, WEEK, true], [/^토요일$/, ['Saturday'], false]]) {
    const row = find(re);
    if (!row) throw new Error(`${b.name}: 진료시간에 ${re} 줄이 없음 (site-data.js hours)`);
    let [open, close] = span(row.time);
    for (const x of breaks.filter((h) => isWeekday || !/평일/.test(h.label)).map((h) => span(h.time)).sort()) {
      if (x[0] <= open || x[1] >= close) continue;
      out.push([days, open, x[0]]);
      [, open] = x;
    }
    out.push([days, open, close]);
  }
  if (/휴진/.test(find(/일요일/)?.time || '')) out.push([['Sunday'], '00:00', '00:00']);
  return out.map(([dayOfWeek, opens, closes]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek, opens, closes }));
}

const dentists = () => SITE.branches.map((b) => ({
  '@type': 'Dentist',
  '@id': branchId(b.id),
  name: `${SITE_NAME} ${b.name}`,
  alternateName: b.fullName,
  url: branchId(b.id),
  image: `${SITE_URL}/assets/images/${SITE.tour[b.id][0].file}`,
  logo: `${SITE_URL}/assets/images/logo.png`,
  telephone: b.tel,
  address: { '@type': 'PostalAddress', streetAddress: b.address.replace(/^경상남도 창원시 /, ''), addressLocality: '창원시', addressRegion: '경상남도', addressCountry: 'KR' },
  geo: { '@type': 'GeoCoordinates', latitude: b.geo.lat, longitude: b.geo.lng },
  hasMap: b.naverMap,
  openingHoursSpecification: openingHours(b),
  sameAs: [SITE.social[`${b.id}Blog`], SITE.social[`${b.id}Instagram`]].filter(Boolean),
  // 네이버 예약 링크(site-data.js naverBooking)를 받으면 자동으로 들어감
  ...(b.naverBooking ? { potentialAction: { '@type': 'ReserveAction', name: '네이버 예약', target: b.naverBooking } } : {}),
  parentOrganization: orgRef(),
}));

const organization = () => ({
  '@type': 'Organization',
  '@id': ORG_ID,
  name: SITE_NAME,
  url: urlOf('index.html'),
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/assets/images/logo.png`, width: 449, height: 93 },
  image: OG_IMAGE.url,
  sameAs: SITE.branches.flatMap((b) => [SITE.social[`${b.id}Blog`], SITE.social[`${b.id}Instagram`]]).filter(Boolean),
  subOrganization: SITE.branches.map(branchRef),
});
const website = () => ({ '@type': 'WebSite', '@id': WEBSITE_ID, name: SITE_NAME, url: urlOf('index.html'), inLanguage: 'ko-KR', publisher: { '@id': ORG_ID } });

/** 의료진 — medicalSpecialty 는 약력에 '보건복지부 인증 ○○ 전문의' 가 있는 과만 (없는 원장은 넣지 않음 — 전문의로 읽히지 않게) */
const physicians = () => SITE.doctors.map((d) => {
  const slug = SITE.doctorSlug(d);
  const certs = d.career.map((c) => c.match(/^보건복지부 인증 (.+) 전문의$/)).filter(Boolean).map((m) => m[1]);
  const photo = `assets/images/doctor-${slug}-cut.png`;
  const id = urlOf(`about/doctors.html#${d.branches[0]}-${slug}`);
  return {
    '@type': ['Physician', 'IndividualPhysician'],
    '@id': id,
    name: d.name,
    url: id,
    description: `${SITE_NAME} ${d.branches.map((x) => SITE.branches.find((b) => b.id === x).name).join('·')} ${d.title} · ${d.dept}`,
    ...(fs.existsSync(path.join(ROOT, photo)) ? { image: `${SITE_URL}/${photo}` } : {}),
    ...(certs.length ? { medicalSpecialty: certs } : {}),
    practicesAt: d.branches.map((x) => branchRef(SITE.branches.find((b) => b.id === x))),
  };
});

/* ---------- robots.txt ---------- */
const robotsTxt = (open, siteUrl = SITE_URL) => `# scripts/content/build-sitemap.js 가 만든다 — 직접 고치지 말 것 (설정 scripts/site.config.js)
User-agent: *
${config.ROBOTS_DISALLOW.map((p) => `Disallow: ${p}\n`).join('')}${open ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`;

module.exports = { ROOT, SITE, SITE_URL, SITE_NAME, TITLE_TAIL, config, read, write, esc, urlOf, isNoindex, titleOf, metaTags, ldScript, breadcrumb, dentists, orgRef, siteRef, organization, website, physicians, robotsTxt };
