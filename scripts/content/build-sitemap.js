/* ==========================================================================
   sitemap.xml · rss.xml · robots.txt (2026-12-23)
     node scripts/content/build-sitemap.js     (build-all.js 가 마지막에 실행)
   - sitemap: 공개 페이지 + 백과사전 121개 + 치과소식·공지 글. scripts/site.config.js ALWAYS_BLOCKED(상담문의·회원·관리자·404·이동 페이지)와 글 없는 글 보기 페이지는 뺌
     이용약관 · 개인정보처리방침은 우선순위 낮게(LOW_PRIORITY)
     lastmod = 그 파일의 마지막 커밋 날짜 (치과소식 글 = 본문 파일 assets/data/news/{id}.html). 아직 커밋 안 한 파일은 오늘 — 커밋하면 같은 날짜가 됨
   - rss: 공지사항 + 치과소식 최근 글 (네이버 서치어드바이저 제출용). 더미 공지(_dummy)와 상담·후기 등 개인이 쓴 글은 넣지 않음
   - robots.txt: 검색 허용(SEARCH_OPEN)일 때만 Sitemap 줄
   업로드(build-ftp)에는 SEARCH_OPEN 이 true 일 때만 sitemap.xml · rss.xml 이 들어간다
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('../lib/seo.js');

const RSS_MAX = 30;
const LOW_PRIORITY = { 'terms.html': 0.1, 'privacy.html': 0.1 }; // 나머지는 기본값(0.5)
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: S.ROOT, maxBuffer: 1 << 28 }).toString('utf8');

/* ---------- 파일별 마지막 커밋 날짜 ---------- */
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const dates = new Map();
let day = '';
for (const line of git('log', '--format=@%cs', '--name-only', '--no-renames').split('\n')) {
  if (line.startsWith('@')) day = line.slice(1);
  else if (line && !dates.has(line)) dates.set(line, day);
}
const dirty = new Set(git('status', '--porcelain', '-z', '--untracked-files=all').split('\0').filter(Boolean).map((l) => l.slice(3)));
const lastmod = (file) => (dirty.has(file) ? TODAY : dates.get(file) || TODAY);

/* ---------- 주소 목록 ---------- */
const htmlIn = (dir) => fs.readdirSync(path.join(S.ROOT, dir)).filter((f) => f.endsWith('.html')).map((f) => (dir === '.' ? f : `${dir}/${f}`)).sort();
const isView = (f) => /^community\/\w+-view\.html$/.test(f); // ?id= 가 있어야 내용이 있음
const order = (f) => (f === 'index.html' ? 0 : /\/(intro|index)\.html$/.test(f) ? 1 : 2);
const pages = ['.', 'about', 'treatment', 'community', 'faq', 'encyclopedia']
  .flatMap((d) => htmlIn(d).sort((a, b) => order(a) - order(b)))
  .filter((f) => !S.isNoindex(f) && !isView(f));

const load = (name) => JSON.parse(S.read(`assets/data/${name}.json`)).filter((r) => !r._dummy && r.visible !== false);
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const news = load('news').sort(byDate);
const notices = load('notice').sort(byDate);
const postUrl = (page, id) => `${S.urlOf(`community/${page}.html`)}?id=${encodeURIComponent(id)}`;

const urls = [
  ...pages.map((f) => [S.urlOf(f), lastmod(f), LOW_PRIORITY[f]]),
  ...notices.map((r) => [postUrl('notice-view', r.id), lastmod('assets/data/notice.json')]),
  ...news.map((r) => [postUrl('news-view', r.id), lastmod(`assets/data/news/${r.id}.html`)]),
];
S.write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<!-- scripts/content/build-sitemap.js 가 만든다 — 직접 고치지 말 것 (주소 = scripts/site.config.js SITE_URL) -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([loc, d, pri]) => `  <url><loc>${S.esc(loc)}</loc><lastmod>${d}</lastmod>${pri ? `<priority>${pri}</priority>` : ''}</url>`).join('\n')}
</urlset>
`);

/* ---------- RSS ---------- */
const posts = [...notices.map((r) => ({ ...r, link: postUrl('notice-view', r.id), cat: '공지사항' })), ...news.map((r) => ({ ...r, link: postUrl('news-view', r.id), cat: r.category }))]
  .sort(byDate).slice(0, RSS_MAX);
const rfc822 = (d) => new Date(d).toUTCString().replace('GMT', '+0000');
S.write('rss.xml', `<?xml version="1.0" encoding="UTF-8"?>
<!-- scripts/content/build-sitemap.js 가 만든다 — 직접 고치지 말 것 -->
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>화이트e치과 공지사항·치과소식</title>
    <link>${S.SITE_URL}/</link>
    <atom:link href="${S.SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>화이트e치과 창원점·마산점의 공지사항과 치과소식</description>
    <language>ko</language>
${posts.length ? `    <lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>\n` : ''}${posts.map((p) => `    <item>
      <title>${S.esc(p.title)}</title>
      <link>${S.esc(p.link)}</link>
      <guid isPermaLink="true">${S.esc(p.link)}</guid>
      <category>${S.esc(p.cat)}</category>
      <description>${S.esc(p.summary)}</description>
      <pubDate>${rfc822(p.date)}</pubDate>
    </item>`).join('\n')}
  </channel>
</rss>
`);

S.write('robots.txt', S.robotsTxt(S.config.SEARCH_OPEN));
const ency = pages.filter((f) => f.startsWith('encyclopedia/')).length;
console.log(`sitemap.xml ${urls.length}개 주소 (페이지 ${pages.length - ency} · 백과사전 ${ency} · 공지 ${notices.length} · 치과소식 ${news.length}) · rss.xml ${posts.length}개 글 · robots.txt (검색 ${S.config.SEARCH_OPEN ? '허용 — Sitemap 줄 있음' : '차단 상태 — Sitemap 줄 없음'})`);
