/* ==========================================================================
   메타태그 · 구조화 데이터(JSON-LD) → 페이지 <head> (2026-12-23)
     node scripts/content/build-seo.js     (build-all.js 가 실행)
   - 페이지마다 <!-- SEO:START --> ~ <!-- SEO:END --> 사이를 새로 쓴다. 이 부분은 HTML 에서 직접 고치지 말 것
     제목·설명 = 아래 PAGES, 주소 = scripts/site.config.js SITE_URL, 병원·의료진 = assets/js/site-data.js, 경로 = 헤더 메뉴
   - 표시가 없는 페이지(새 페이지 · build-treatments.js --force 로 다시 만든 페이지)는 예전 메타태그를 지우고 표시를 넣는다
   - 백과사전 121개 페이지는 build-encyclopedia.js 가 같은 함수(scripts/lib/seo.js)로 만든다
   - FAQPage 는 md-to-faq.js 가 따로 쓴다(FAQ-JSONLD 표시 사이)
   - 별점·후기(AggregateRating · Review)는 넣지 않는다 (의료광고)
   설명 규칙: 80~120자, 페이지마다 다르게, 화면에 있는 내용으로 — scripts/check-seo.js 가 검사
   ========================================================================== */
const S = require('../lib/seo.js');

// [파일, 페이지명, 설명, 옵션]  옵션: parent = 메뉴의 상위 페이지, view = 글 보기(?id=), home = 메인, treatment = 진료명
const PAGES = [
  ['index.html', '', '창원 상남동 롯데리아 3층, 마산 석전동 마산역 도보 3분. 화이트e치과는 분야별 전문의가 임플란트·치아교정·심미치료를 진료하며, 창원점·마산점 모두 평일 저녁 9시까지 진료합니다.', { home: true }],
  ['about/intro.html', '치과소개', '환자에게는 믿음을, 일상에는 건강한 미소를. 분야별 협진과 지속적인 구강 건강 관리, 평일 야간진료까지 화이트e치과의 4가지 약속과 병원 모습, 3D 디지털 장비를 소개합니다.'],
  ['about/doctors.html', '의료진 소개', `${S.SITE.specialties.join('·')} 전문의가 함께하는 화이트e치과 창원점·마산점 의료진의 진료 분야와 학력, 경력, 학회 활동을 소개합니다.`],
  ['about/clinic.html', '병원 오시는길', '화이트e치과 창원점(상남동 롯데리아 3층)과 마산점(석전동 365병원, 마산역 도보 3분)의 내부 모습과 지도, 주소, 전화번호, 진료시간, 교통·주차 정보를 안내합니다.'],
  ['treatment/implant.html', '임플란트', '창원·마산 화이트e치과 임플란트 안내. 3D 컴퓨터 분석으로 잇몸뼈 조건을 확인하고 치료 계획을 세웁니다. 치아 보존 가능성, 뼈이식 판단, 식립 후 관리까지 확인하세요.', { treatment: true }],
  ['treatment/orthodontics.html', '치아교정', '클리피씨·클리피엠 교정부터 덧니·교합, 어린이 예방교정까지. 치과교정과 전문의가 진료하는 화이트e치과 치아교정의 검사 기준과 장치 선택, 유지관리 정보를 확인하세요.', { treatment: true }],
  ['treatment/aesthetic.html', '심미치료', '치아미백, 레진, 보철, 잇몸성형을 고민한다면? 화이트e치과는 치아의 색·모양·배열·잇몸선을 나누어 확인합니다. 원인별 선택 기준과 치료 전 확인사항을 안내합니다.', { treatment: true }],
  ['treatment/general.html', '일반진료', '충치, 신경치료, 잇몸 출혈과 턱관절 증상까지 증상과 검사 결과에 따라 치료 범위를 정합니다. 치료 전 필요한 검사와 자연치아 보존을 위한 판단 기준을 알아보세요.', { treatment: true }],
  ['treatment/scaling.html', '스케일링', '스케일링은 치석을 제거하고 잇몸 상태를 살피는 진료입니다. 스케일링 주기, 잇몸 출혈과 시림, 가글 마취, 잇몸 질환 단계별 치료까지 화이트e치과에서 확인하세요.', { treatment: true }],
  ['treatment/wisdom-tooth.html', '사랑니 발치', '사랑니를 꼭 뽑아야 할까? 매복 상태와 신경과의 거리, 염증과 인접 치아를 먼저 확인합니다. 화이트e치과 사랑니 발치 전 검사와 발치 후 주의사항을 알아보세요.', { treatment: true }],
  ['community/notice.html', '공지사항', '화이트e치과 창원점과 마산점의 공지사항입니다. 휴진 안내와 진료시간 변경, 주차 이용 등 병원을 방문하시기 전에 확인하실 내용을 지점별로 알려드립니다.'],
  ['community/notice-view.html', '공지사항 글 보기', '화이트e치과 창원점·마산점 공지사항의 자세한 내용을 확인하는 페이지입니다. 이전 글과 다음 글, 전체 공지사항 목록에서 다른 안내도 함께 보실 수 있습니다.', { parent: 'community/notice.html', view: true }],
  ['community/news.html', '치과소식', '화이트e치과가 전하는 치과소식입니다. 매월 진료안내와 병원소식, 임플란트·틀니·치아교정 이야기, 알아두면 좋은 치료정보를 분류별로 모아 보실 수 있습니다.'],
  ['community/news-view.html', '치과소식 글 보기', '화이트e치과 치과소식의 자세한 내용을 확인하는 페이지입니다. 진료안내와 치료정보, 임플란트·치아교정 이야기를 이전 글, 다음 글과 함께 이어서 보실 수 있습니다.', { parent: 'community/news.html', view: true }],
  ['community/cases.html', '치료사례', '화이트e치과 창원점·마산점의 치료사례를 진료 분류별로 안내합니다. 치료 전·후 사진은 로그인 후 확인하실 수 있으며, 치료 결과는 개인의 구강 상태에 따라 다를 수 있습니다.'],
  ['community/case-view.html', '치료사례 글 보기', '화이트e치과 치료사례의 진료 분류와 치료 기간, 발치 여부를 확인하는 페이지입니다. 치료 전·후 사진은 로그인 후 확인하실 수 있으며, 결과는 개인에 따라 다를 수 있습니다.', { parent: 'community/cases.html', view: true }],
  ['community/activities.html', '치과 활동', '지역 어르신 구강건강 상담, 치과용품 나눔, 봉사단 활동과 업무협약까지. 화이트e치과가 창원과 마산 지역사회와 함께해 온 교류, 협력 및 사회공헌 활동을 소개합니다.'],
  ['faq/index.html', '자주 묻는 질문', '임플란트, 치아교정, 심미치료, 충치·신경치료, 스케일링, 사랑니 발치와 창원점·마산점 이용까지. 진료 전 궁금한 점을 화이트e치과 자주 묻는 질문에서 먼저 확인해 보세요.'],
  ['faq/contact.html', '상담문의', '화이트e치과 창원점·마산점에 남겨주신 상담문의와 답변 현황을 확인하는 페이지입니다. 글을 남길 때 정한 비밀번호로 본인 문의와 병원의 답변을 확인하실 수 있습니다.'],
  ['faq/contact-write.html', '상담문의 작성', '상담 지점과 진료과목을 선택하고 궁금한 점을 남겨주세요. 화이트e치과 창원점·마산점에서 확인 후 답변드리며, 답변은 상담문의 목록에서 비밀번호로 확인하실 수 있습니다.', { parent: 'faq/contact.html' }],
  ['fee.html', '비급여 진료비용', '화이트e치과 창원점·마산점에 동일하게 적용되는 비급여 진료비용 안내입니다. 임플란트, 뼈이식, 크라운, 인레이, 레진, 교정 비용을 의료법 제45조에 따라 고지합니다.'],
  ['terms.html', '이용약관', '화이트e치과의원 창원점·마산점 홈페이지 이용약관입니다. 회원가입과 탈퇴, 상담 문의와 치료사례 열람 등 서비스 이용 조건과 절차, 병원과 회원의 권리·의무를 안내합니다.'],
  ['privacy.html', '개인정보처리방침', '화이트e치과의원 창원점·마산점 개인정보처리방침입니다. 회원가입과 상담 문의에서 처리하는 개인정보 항목과 목적, 보유 기간, 파기 방법, 정보주체의 권리를 안내합니다.'],
  // 항상 차단(site.config.js ALWAYS_BLOCKED — 위 상담문의 2개 포함) — 링크 공유용 제목·설명만
  ['member/login.html', '로그인', '화이트e치과 홈페이지 로그인 페이지입니다. 아이디나 이메일, 카카오·네이버 계정으로 로그인하면 치료사례의 치료 전·후 사진을 확인하실 수 있습니다.'],
  ['member/join.html', '회원가입', '화이트e치과 홈페이지 회원가입 페이지입니다. 카카오·네이버 계정이나 이메일로 가입할 수 있으며, 이용약관과 개인정보 수집·이용 동의 내용을 함께 확인하실 수 있습니다.'],
  ['member/find.html', '아이디·비밀번호 찾기', '화이트e치과 홈페이지 회원의 아이디와 비밀번호를 찾는 페이지입니다. 이름과 가입한 이메일로 아이디를 찾거나 비밀번호 재설정 메일을 받으실 수 있습니다.'],
];
// 예전 주소 → 새 주소로 이동하는 페이지: canonical 만 [파일, 이동할 페이지]
const MOVED = [
  ['about/location.html', 'about/clinic.html'], ['about/tour.html', 'about/clinic.html'],
  ['faq/status.html', 'faq/contact.html'], ['treatment/wisdom-scaling.html', 'treatment/wisdom-tooth.html'],
];

/** 상담문의 · 회원 페이지 — 병원(Organization) 말고는 스키마를 넣지 않는다 */
const ORG_ONLY = (file) => file.startsWith('member/') || file.startsWith('faq/contact');

function graph([file, name, desc, o = {}]) {
  if (ORG_ONLY(file)) { const { subOrganization, ...org } = S.organization(); return [org]; }
  if (o.home) return [S.organization(), S.website(), ...S.dentists()];
  const crumb = S.breadcrumb(file, o.parent ? { parent: o.parent, trail: [{ name: name.replace(/^.+ 글 보기$/, '글 보기'), file }] } : S.breadcrumb(file).itemListElement.length > 1 ? {} : { trail: [{ name, file }] });
  const url = S.urlOf(file);
  if (o.treatment) {
    return [
      {
        '@type': 'MedicalWebPage', '@id': `${url}#page`, url, name: S.titleOf(name), description: desc, inLanguage: 'ko-KR',
        about: { '@id': `${url}#procedure` }, breadcrumb: { '@id': crumb['@id'] }, isPartOf: S.siteRef(), publisher: S.orgRef(),
      },
      { '@type': 'MedicalProcedure', '@id': `${url}#procedure`, name, url },
      ...S.dentists(),
      crumb,
    ];
  }
  if (file === 'about/clinic.html') return [...S.dentists(), crumb];
  if (file === 'about/doctors.html') return [...S.physicians(), crumb];
  return [crumb];
}

const START = '<!-- SEO:START — scripts/content/build-seo.js 가 만든다. 직접 고치지 말 것 -->';
const END = '<!-- SEO:END -->';
const BLOCK = /[ \t]*<!-- SEO:START[\s\S]*?<!-- SEO:END -->\n/;
/** 표시가 없는 페이지: 예전 메타태그·JSON-LD 를 지우고 viewport 아래에 표시를 넣는다 */
function prepare(html, file) {
  if (BLOCK.test(html)) return html;
  const cut = html.indexOf('</head>');
  const head = html.slice(0, cut)
    .replace(/[ \t]*<title>[\s\S]*?<\/title>\n/, '')
    .replace(/[ \t]*<meta (?:name="(?:description|robots|naver-site-verification|google-site-verification|twitter:card)"|property="og:[^"]*")[^>]*>\n/g, '')
    .replace(/[ \t]*<link rel="canonical"[^>]*>\n/g, '')
    .replace(/[ \t]*<!-- TODO: 최종 도메인[^\n]*-->\n/g, '')
    .replace(/(<!-- FAQ-JSONLD:START -->[\s\S]*?<!-- FAQ-JSONLD:END -->)|[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>\n/g, (m, keep) => keep || '');
  const re = /([ \t]*<meta name="viewport"[^>]*>\n)/;
  if (!re.test(head)) throw new Error(`${file}: viewport 메타태그가 없음`);
  return head.replace(re, (m) => `${m}  ${START}\n  ${END}\n`) + html.slice(cut);
}

for (const p of PAGES) {
  const [file, name, desc, o = {}] = p;
  const title = o.home ? '화이트e치과 | 창원 상남동·마산 석전동 치과' : S.titleOf(name);
  const block = `  ${START}\n${S.metaTags({ file, title, desc, noCanonical: o.view })}\n${S.ldScript({ '@graph': graph(p) })}\n  ${END}\n`;
  S.write(file, prepare(S.read(file), file).replace(BLOCK, () => block));
}
for (const [file, to] of MOVED) {
  const html = S.read(file);
  if (!/<link rel="canonical"/.test(html)) throw new Error(`${file}: canonical 이 없음`);
  S.write(file, html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow">').replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${S.urlOf(to)}">`));
}
console.log(`메타태그 · JSON-LD ${PAGES.length}개 페이지 + 이동 페이지 canonical ${MOVED.length}개 (${S.SITE_URL})`);
