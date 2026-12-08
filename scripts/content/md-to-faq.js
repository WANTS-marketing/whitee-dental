/* ==========================================================================
   FAQ 원고 → 데이터 + 구조화 데이터 (2026-12-07 · 2026-12-08 분류 8개)
   node scripts/content/md-to-faq.js
     읽기: docs/content/faq-50.md  (병원 제공 원고 — 질문·답변 원문 그대로)
     쓰기: assets/data/faq.json     [{ id, category, question, answer, order, visible, main }]
           faq/index.html           <!-- FAQ-JSONLD:START --> ~ <!-- FAQ-JSONLD:END --> 사이 FAQPage JSON-LD (50문항 전체, 화면 문장과 같게)
   원고 규칙
     '# [키] 이름' = 분류 8개 (2026-12-08 — 진료 6: 진료과목 페이지 주소 이름 implant · orthodontics · aesthetic · general · scaling · wisdom-tooth / 지점 2: changwon · masan)
       화면 이름은 api.js FAQ_CATEGORIES · 분류별 문항 수 = COUNTS (원고가 바뀌면 같이 고친다)
     '## 01. 질문' = 질문, 그 아래 빈 줄로 나뉜 문단 = 답변 (문단은 빈 줄 하나로 이어 저장 → 화면에서도 문단 나눔 유지)
     '---' 아래('게시하지 않음')는 읽지 않음 → docs/HOSPITAL-CHECK.md
   메인 노출(main: true) = MAIN_IDS. 관리자에서 고친 내용은 브라우저 저장이라 이 스크립트와 무관 (서버 연결 뒤에는 서버 데이터가 기준)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'docs/content/faq-50.md');
const OUT = path.join(ROOT, 'assets/data/faq.json');
const PAGE = path.join(ROOT, 'faq/index.html');
const KEYS = ['implant', 'orthodontics', 'aesthetic', 'general', 'scaling', 'wisdom-tooth', 'changwon', 'masan']; // api.js FAQ_CATEGORIES 와 같은 키·순서
const COUNTS = { implant: 8, orthodontics: 6, aesthetic: 1, general: 12, scaling: 2, 'wisdom-tooth': 1, changwon: 10, masan: 10 }; // 원고 분류별 문항 수 (합 50)
const MAIN_IDS = ['implant-01', 'implant-03', 'orthodontics-01', 'orthodontics-03']; // 메인 FAQ 4개 (임플란트 치과 선택 · 65세 이상 건강보험 · 치아교정 치과 선택 · 아이 교정 검진 시기)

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
  if (cur) cur.lines.push(line);
}
flush();
rows.forEach((r, i) => { r.order = i + 1; r.visible = true; r.main = MAIN_IDS.includes(r.id); });
const n = KEYS.map((k) => rows.filter((r) => r.category === k).length);
if (rows.length !== 50 || KEYS.some((k, i) => n[i] !== COUNTS[k])) throw new Error(`문항 수 확인: 전체 ${rows.length}, 분류별 ${n.join('/')}`);
if (rows.filter((r) => r.main).length !== MAIN_IDS.length) throw new Error('메인 노출 id 확인');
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
console.log(`faq.json ${rows.length}문항 (분류별 ${n.join('/')}) · 메인 ${MAIN_IDS.join(', ')} · faq/index.html JSON-LD 갱신`);
