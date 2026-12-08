/* ==========================================================================
   FAQ 원고 → 데이터 + 구조화 데이터 (2026-12-07 · 2026-12-08 분류 8개 · 진료 페이지 원고 16문항 추가 · 진료 페이지 노출 · 진료 페이지 HTML)
   node scripts/content/md-to-faq.js
     읽기: docs/content/faq-50.md  (병원 제공 50문항 + 진료 페이지 원고에서 옮긴 16문항 — 질문·답변 원문 그대로, 파일 이름은 그대로)
     쓰기: assets/data/faq.json     [{ id, category, question, answer, order, visible, main, treatment }]
           faq/index.html           <!-- FAQ-JSONLD:START --> ~ <!-- FAQ-JSONLD:END --> 사이 FAQPage JSON-LD (전체 문항, 화면 문장과 같게 — 진료과목 페이지에는 FAQPage 없음)
           treatment/{키}.html 6개 <!-- T-FAQ:START --> ~ <!-- T-FAQ:END --> 사이 '많이 묻는 질문' 목록 HTML
             (진료 페이지 노출 · 게시 · 순서대로 앞 6개 — 검색엔진이 JS 없이 읽게. 화면은 pages.js renderTreatmentFaq 가 데이터로 다시 확인해 다를 때만 다시 그림)
   원고 규칙
     '# [키] 이름' = 분류 8개 (2026-12-08 — 진료 6: 진료과목 페이지 주소 이름 implant · orthodontics · aesthetic · general · scaling · wisdom-tooth / 지점 2: changwon · masan)
       화면 이름은 api.js FAQ_CATEGORIES · 분류별 문항 수 = COUNTS (원고가 바뀌면 같이 고친다)
     '## 01. 질문' = 질문, 그 아래 빈 줄로 나뉜 문단 = 답변 (문단은 빈 줄 하나로 이어 저장 → 화면에서도 문단 나눔 유지)
     질문 아래 '> ' 로 시작하는 줄 = 메모(출처 등) — 답변에 넣지 않음
     '---' 아래('게시하지 않음')는 읽지 않음 → docs/HOSPITAL-CHECK.md
   메인 노출(main: true) = MAIN_IDS · 진료 페이지 노출(treatment: true) = TREATMENT_IDS (진료 분류만, 분류당 최대 6개 — 화면은 순서대로 앞 6개). 관리자에서 고친 내용은 브라우저 저장이라 이 스크립트와 무관 (서버 연결 뒤에는 서버 데이터가 기준)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'docs/content/faq-50.md');
const OUT = path.join(ROOT, 'assets/data/faq.json');
const PAGE = path.join(ROOT, 'faq/index.html');
const KEYS = ['implant', 'orthodontics', 'aesthetic', 'general', 'scaling', 'wisdom-tooth', 'changwon', 'masan']; // api.js FAQ_CATEGORIES 와 같은 키·순서
const COUNTS = { implant: 11, orthodontics: 8, aesthetic: 5, general: 14, scaling: 4, 'wisdom-tooth': 4, changwon: 10, masan: 10 }; // 원고 분류별 문항 수 (병원 FAQ 50 + 진료 페이지 원고 16 = 66)
const MAIN_IDS = ['implant-01', 'implant-03', 'orthodontics-01', 'orthodontics-03']; // 메인 FAQ 4개 (임플란트 치과 선택 · 65세 이상 건강보험 · 치아교정 치과 선택 · 아이 교정 검진 시기)
// 진료 페이지 노출 처음 값 (2026-12-08) = 진료 페이지 기존 질문과 겹친 문항 + 진료 페이지 원고에서 새로 옮긴 문항 (보류였던 aesthetic-05 · general-14 · wisdom-tooth-04 포함)
const TREATMENT_IDS = [
  'implant-06', 'implant-09', 'implant-10', 'implant-11',
  'orthodontics-03', 'orthodontics-05', 'orthodontics-07', 'orthodontics-08',
  'aesthetic-02', 'aesthetic-03', 'aesthetic-04', 'aesthetic-05',
  'general-04', 'general-10', 'general-13', 'general-14',
  'scaling-01', 'scaling-02', 'scaling-03', 'scaling-04',
  'wisdom-tooth-01', 'wisdom-tooth-02', 'wisdom-tooth-03', 'wisdom-tooth-04',
];
const TREATMENT_MAX = 6; // api.js FAQ_TREATMENT_MAX 와 같게
const BRANCH_KEYS = ['changwon', 'masan']; // 진료 페이지에 넣지 않는 분류

const md = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n').split(/\n---\n/)[0];
const rows = [];
let cat = null;
let cur = null;
const flush = () => {
  if (!cur) return;
  cur.answer = cur.lines.join('\n').trim().split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean).join('\n\n');
  delete cur.lines;
  if (!cur.answer) throw new Error(`답변 없음: ${cur.id}`);
  rows.push(cur);
  cur = null;
};
for (const line of md.split('\n')) {
  const c = line.match(/^# \[([\w-]+)\]/);
  if (c) { flush(); if (!KEYS.includes(c[1])) throw new Error(`모르는 분류: ${c[1]}`); cat = c[1]; continue; }
  const q = line.match(/^## (\d+)\.\s+(.+)$/);
  if (q) { flush(); if (!cat) throw new Error(`분류 없이 질문: ${line}`); cur = { id: `${cat}-${q[1].padStart(2, '0')}`, category: cat, question: q[2].trim(), lines: [] }; continue; }
  if (cur && !/^> /.test(line)) cur.lines.push(line);
}
flush();
rows.forEach((r, i) => { r.order = i + 1; r.visible = true; r.main = MAIN_IDS.includes(r.id); r.treatment = TREATMENT_IDS.includes(r.id); });
const n = KEYS.map((k) => rows.filter((r) => r.category === k).length);
if (rows.length !== Object.values(COUNTS).reduce((a, b) => a + b, 0) || KEYS.some((k, i) => n[i] !== COUNTS[k])) throw new Error(`문항 수 확인: 전체 ${rows.length}, 분류별 ${n.join('/')}`);
if (rows.filter((r) => r.main).length !== MAIN_IDS.length) throw new Error('메인 노출 id 확인');
if (rows.filter((r) => r.treatment).length !== TREATMENT_IDS.length) throw new Error('진료 페이지 노출 id 확인');
if (rows.some((r) => r.treatment && BRANCH_KEYS.includes(r.category))) throw new Error('지점 분류는 진료 페이지 노출 안 됨');
KEYS.forEach((k) => { if (rows.filter((r) => r.category === k && r.treatment).length > TREATMENT_MAX) throw new Error(`진료 페이지 노출 6개 초과: ${k}`); });
fs.writeFileSync(OUT, `${JSON.stringify(rows, null, 2)}\n`);

// FAQPage JSON-LD — 화면 문장과 같게(문단 = 줄바꿈 두 번). 순서 = 데이터 순서
const ld = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: rows.map((r) => ({ '@type': 'Question', name: r.question, acceptedAnswer: { '@type': 'Answer', text: r.answer } })),
};
const json = JSON.stringify(ld, null, 2).replace(/</g, '\\u003c'); // 답변에 '<' 가 있어도 script 태그가 끊기지 않게
const html = fs.readFileSync(PAGE, 'utf8');
const re = /<!-- FAQ-JSONLD:START -->[\s\S]*?<!-- FAQ-JSONLD:END -->/;
if (!re.test(html)) throw new Error('faq/index.html 에 FAQ-JSONLD 표시가 없음');
fs.writeFileSync(PAGE, html.replace(re, () => `<!-- FAQ-JSONLD:START -->\n  <script type="application/ld+json">\n${json.replace(/^/gm, '  ')}\n  </script>\n  <!-- FAQ-JSONLD:END -->`));
// 진료과목 페이지 '많이 묻는 질문' 목록 HTML — pages.js renderTreatmentFaq 와 같은 모양(첫 번째만 열림 · 답변 전화번호는 tel: 링크)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const answerHtml = (t) => esc(t || '답변 준비 중입니다.').replace(/\b0\d{1,2}-\d{3,4}-\d{4}\b/g, (x) => `<a class="faq-tel" href="tel:${x.replace(/[^0-9]/g, '')}">${x}</a>`); // common.js UI.answerHtml 과 같게
const tItem = (f, i) => `            <li class="accordion__item">
              <button class="accordion__btn" type="button" id="t-faq-q${i}" aria-expanded="${i === 0}" aria-controls="t-faq-a${i}"><span class="accordion__no" aria-hidden="true">Q</span><span class="accordion__q">${esc(f.question)}</span><span class="accordion__icon" aria-hidden="true"></span></button>
              <div class="accordion__panel" id="t-faq-a${i}" role="region" aria-labelledby="t-faq-q${i}"${i === 0 ? ' style="height: auto"' : ''}><p class="accordion__a">${answerHtml(f.answer)}</p></div>
            </li>`;
const tRe = /([ \t]*)<!-- T-FAQ:START -->[\s\S]*?<!-- T-FAQ:END -->/;
const tCounts = [];
KEYS.filter((k) => !BRANCH_KEYS.includes(k)).forEach((k) => {
  const file = path.join(ROOT, 'treatment', `${k}.html`);
  const page = fs.readFileSync(file, 'utf8');
  if (!tRe.test(page)) throw new Error(`treatment/${k}.html 에 T-FAQ 표시가 없음`);
  const list = rows.filter((r) => r.category === k && r.treatment && r.visible).slice(0, TREATMENT_MAX);
  tCounts.push(list.length);
  const inner = list.length ? list.map(tItem).join('\n') : '            <li class="t-faq__empty">등록된 질문이 없습니다.</li>';
  fs.writeFileSync(file, page.replace(tRe, (m, ind) => `${ind}<!-- T-FAQ:START -->\n${inner}\n${ind}<!-- T-FAQ:END -->`));
});
console.log(`faq.json ${rows.length}문항 (분류별 ${n.join('/')}) · 메인 ${MAIN_IDS.join(', ')} · 진료 페이지 노출 ${TREATMENT_IDS.length}개 · faq/index.html JSON-LD · 진료 페이지 6개 목록(${tCounts.join('/')}) 갱신`);
