/* ==========================================================================
   병원 기본 데이터 — 지점·의료진·SNS
   병원 정보가 바뀌면 이 파일만 고치면 된다. (2차에 Supabase로 옮길 대상 아님: 거의 안 바뀌는 정보)
   ========================================================================== */

/* 진료시간 — 창원점·마산점 공통, 한 곳에서 관리 (병원 제공 자료로 확정 2026-11-10, 24시간 표기 — 일요일·명절 휴진 포함)
   쓰는 곳(모두 이 값 — 지점별 hours 를 읽음): 메인 히어로 진료시간 카드 · 진료과목 '지점 안내' · 푸터 · 오시는길 · 상담문의 작성 지점 카드 · FAQ 답변의 {hours} · 구조화 데이터(scripts/lib/seo.js — 평일·토요일·일요일 휴진)
   지점별로 달라지면 branches[].hours 에 그 지점 값을 따로 넣으면 된다 */
const CLINIC_HOURS = [
  { label: '평일', time: '10:00–21:00' },
  { label: '토요일', time: '10:00–16:00' },
  { label: '공휴일(평일)', time: '10:00–18:00' },
  { label: '공휴일(토요일)', time: '10:00–14:30' },
  { label: '일요일·명절', time: '휴진' }, // 병원 자료 '평일 매일 오후9시까지 야간진료, 공휴일 진료 (단, 일요일, 명절 제외)' (2026-11-10)
];
const CLINIC_HOURS_NOTE = '대체공휴일은 정상 진료합니다'; // 진료시간 아래 작은 글씨(파랑)

/* 마산점 진료시간 — 공통 + 점심·저녁시간 (2026-12-07 FAQ 원고 '마산점 질문 08': 점심 오후 1시~2시, 평일 저녁 오후 5시 30분~6시)
   창원점은 병원 확인 중이라 공통 그대로(docs/HOSPITAL-CHECK.md). 쉬는 시간 줄(label 점심시간·저녁시간)은 구조화 데이터에서 진료시간을 나누는 데 쓴다 — 라벨에 '평일' 이 있으면 평일만 (scripts/lib/seo.js openingHours) */
const MASAN_HOURS = [
  CLINIC_HOURS[0], // 평일 10:00–21:00
  CLINIC_HOURS[1], // 토요일 10:00–16:00
  { label: '점심시간', time: '13:00–14:00' },
  { label: '저녁시간(평일)', time: '17:30–18:00' },
  ...CLINIC_HOURS.slice(2),
];

window.SITE = {
  branches: [
    {
      id: 'changwon',
      name: '창원점',
      fullName: '화이트e치과의원 창원점',
      address: '경상남도 창원시 성산구 단정로 7, 밀레니엄타워 3층', // 원고(docs/content/treatments-6-content.md '지점 정보') 표기
      addressLines: ['경상남도 창원시 성산구 단정로 7', '밀레니엄타워 3층'], // 병원소개 오시는길 표: 의미 단위 줄 나눔 (2번째 줄 뒤에 (addressNote))
      addressNote: '상남동 롯데리아 3층',
      // 사업자 정보 — 원고 docs/content/terms-privacy.md '0. 사업자 정보'와 같아야 함(상호 bizName · 대표자 ceo · 사업자등록번호 bizNo · 대표전화 tel,
      // 사업장 주소 = 위 address + ' (' + addressNote + ')' — 기존 사이트 주소 하나로 통일, 2026-12-11). 다르면 scripts/content/md-to-legal.js 가 멈춤
      bizName: '화이트e치과의원',
      ceo: '이은주',
      bizNo: '566-95-00700',
      tel: '055-716-2884',
      email: 'whitee2018@naver.com',
      hoursVerified: true, // 병원 제공 자료(2026-11-10, 일요일·명절 휴진 포함) — 확인 완료(docs/HOSPITAL-CHECK.md #1)
      hours: CLINIC_HOURS,
      hoursNote: CLINIC_HOURS_NOTE,
      naverMap: 'https://naver.me/FY3f3LdP',
      naverBooking: '', // TODO: 창원점 네이버 예약 링크 병원 확인 — 비어 있으면 퀵메뉴 네이버예약이 네이버 지도(naverMap)로 연결
      geo: { lat: 35.22101, lng: 128.68169 }, // 오시는길 카카오맵(지도 퍼가기) 마커 좌표를 위도·경도로 바꾼 값 (2026-12-23) — 구조화 데이터용. 지도 코드를 바꾸면 같이
      landmark: '상남동 다이소 앞 건물',
      parking: ['건물 지하주차장 무료', '상남동 공영주차빌딩 2시간 무료'], // 2026-12-07 병원 제공 — 한 줄씩 표시
      amenities: ['예약', '주차', '무선인터넷', '남/녀 화장실 구분'],
      transit: [], // TODO: 창원점 대중교통 안내 병원 확인
    },
    {
      id: 'masan',
      name: '마산점',
      fullName: '화이트e치과의원 마산점',
      address: '경상남도 창원시 마산회원구 3·15대로 686, 9~10층', // 원고 '지점 정보'와 같음
      addressLines: ['경상남도 창원시 마산회원구 3·15대로 686', '9~10층'],
      addressNote: '석전동 365병원',
      // 사업자 정보 — 원고 '0. 사업자 정보'와 같아야 함 (사업장 주소 = address + addressNote, 창원점 설명 참고)
      bizName: '화이트e치과의원',
      ceo: '정호석',
      bizNo: '577-91-01943',
      tel: '055-255-2000',
      email: 'whitee2024@naver.com',
      hoursVerified: true, // 병원 제공 자료(2026-11-10, 일요일·명절 휴진 포함) — 확인 완료(docs/HOSPITAL-CHECK.md #1)
      hours: MASAN_HOURS, // 점심·저녁시간 포함 (위 MASAN_HOURS)
      hoursNote: CLINIC_HOURS_NOTE,
      naverMap: 'https://naver.me/xWTYEspr',
      naverBooking: '', // TODO: 마산점 네이버 예약 링크 병원 확인 — 비어 있으면 퀵메뉴 네이버예약이 네이버 지도(naverMap)로 연결
      geo: { lat: 35.23376, lng: 128.57948 }, // 오시는길 카카오맵 마커 좌표 (창원점 설명 참고)
      landmark: '마산역 도보 3분',
      parking: ['365병원 건물 지하주차장', '마산역 공영주차장 지원'], // 2026-12-07 병원 제공(docs/HOSPITAL-CHECK.md #48) — 한 줄씩 표시
      amenities: ['예약', '주차', '무선인터넷', '남/녀 화장실 구분'],
      transit: [
        { type: '자가용', lines: ['경상남도 창원시 마산회원구 3·15대로 686, 9~10층 (석전동 365병원)'] },
        { type: '시내버스', lines: ['마산역 365병원 정류장 하차 (마산시외버스터미널 방향)', '간선 100, 101, 103, 110, 111, 113, 115, 122, 162 · 지선 24, 27, 46, 50, 71, 262, 263 · 급행 800 · 좌석 707, 710, 762'] },
        { type: '시외버스', lines: ['마산시외버스터미널 하차 → 간선 101 → 마산역 하차 → 도보 250m', '또는 터미널에서 도보 10분 (700m)'] },
        { type: '기차', lines: ['경전선 마산역 하차, 도보 5분 (350m)'] },
      ],
    },
  ],

  /* 병원소개(about/clinic.html) 내부 둘러보기 — 파일은 assets/images/tour-{지점}-NN.jpg, 순서 = 갤러리 순서 (사진 5장이면 PC 에서 마지막 장이 두 칸) */
  tour: {
    // 창원점: 실제 원내 사진 (자료/서브/병원소개-창원, 파일 이름 = 공간) — 첫 장은 갤러리 큰 칸
    changwon: [
      { file: 'tour-changwon-01.jpg', caption: '대기실' },
      { file: 'tour-changwon-02.jpg', caption: '상담실' },
      { file: 'tour-changwon-03.jpg', caption: '통로' },
      { file: 'tour-changwon-04.jpg', caption: '병원 입구' },
      { file: 'tour-changwon-05.jpg', caption: '진료실' },
      { file: 'tour-changwon-06.jpg', caption: '진료실 전경' },
    ],
    // 마산점: 실제 원내 사진 (자료/서브/병원소개-마산, 2024-03 촬영 240307_MED_*) — 첫 장은 갤러리 큰 칸
    masan: [
      { file: 'tour-masan-01.jpg', caption: '대기실' },
      { file: 'tour-masan-02.jpg', caption: '병원 입구' },
      { file: 'tour-masan-03.jpg', caption: '접수·안내 데스크' },
      { file: 'tour-masan-04.jpg', caption: '진료실' },
      { file: 'tour-masan-05.jpg', caption: '상담실' },
      { file: 'tour-masan-06.jpg', caption: '대기 라운지' },
    ],
  },

  /* 지점별 SNS (비어 있으면 링크가 비활성 처리됨) */
  social: {
    changwonInstagram: 'https://www.instagram.com/changwon_white2/',
    changwonBlog: 'https://blog.naver.com/whitee2018',
    masanInstagram: 'https://www.instagram.com/masan_white2/',
    masanBlog: 'https://blog.naver.com/whitee2024',
  },

  /* 의료진 — 지점별, 대표원장 먼저. branches 가 2개면 '창원·마산' 겸직 태그
     career: 기존 사이트 약력 이미지를 텍스트로 옮긴 것 (리뉴얼 콘텐츠 정리.docx). 오탈자 가능성 있음 → 오픈 전 병원 확인
             이은주·정호석은 병원 원내 약력(자료/원내 원장님 약력_2023.04월 원내약력.hwp)과 대조해 반영 (2026-11-06)
     메인 의료진 사진 보정 (배경 지운 사진 doctor-{영문}-cut.png, 400×664 기준) — 원장마다 촬영 거리가 달라서
       photoScale   사진 배율 (1 = 기본. 얼굴이 작아 보이면 키우고, 커 보이면 줄인다)
       photoOffsetY 위아래 이동, 사진 칸 높이 대비 % (+ 아래로 / - 위로) → 정수리 선을 맞춘다
       photoOffsetX 좌우 이동, 사진 칸 높이 대비 % (+ 오른쪽 / - 왼쪽), 없으면 0
       photoBlend   흰 배경 사진의 흰색을 섹션 배경과 섞어 지우기(mix-blend-mode: multiply). 없으면 켜짐.
                    지금 -cut.png 는 전원 흰 배경(투명 아님)이라 모두 true → 배경을 지운 투명 PNG 로 바꾼 원장은 false 로
       photoBacker  true 면 사진 뒤에 흰 둥근 그라데이션(인물 크기)을 깐다 — 섹션 배경 사진(doctors-bg.jpg)의 무늬가 흰 가운 등으로 비칠 때 그 원장만.
                    photoBlend: true 일 때만 쓰임 (투명 PNG 면 필요 없음). 없으면 꺼짐
     지금 값 = '정수리 ~ 턱' 높이가 모두 같고(사진 기준 225px) 정수리가 칸 위에서 7% 선에 오도록 계산한 값. 방법은 README '자주 하는 수정'
     의료진 소개 페이지(about/doctors.html) 사진 크롭 — staffCrop: { scale, x, y } (메인 의료진 photoScale·photoOffset 과 따로, 2026-11-08)
       기준 = 김영우 원장 구도(머리~가슴). 사진 칸 = 상자 위로 튀어나온 부분(--pop) + 상자 높이. pages.js renderDoctorsPage 가 --cs/--cx/--cy 로 넘김
       scale  사진 높이 ÷ 사진 칸 높이. 얼굴 길이(정수리~턱)가 모두 같게: 김영우 1/(1-0.05) × (김영우 얼굴 0.415 ÷ 이 원장 얼굴 길이, 사진 높이 대비)
       x      얼굴 가운데의 가로 위치(사진 너비 대비 0~1) → 이 점을 사진 칸 가운데에 맞춘다
       y      정수리 위치(사진 높이 대비 0~1) → 이 점을 사진 칸 위 끝에 맞춘다 (= 상자 위로 튀어나온 높이 모두 같음)
       아래쪽은 상자 아래 끝에서 잘림(상반신). 사진을 바꾸면 정수리·턱·얼굴 가운데를 다시 재서 넣는다 */
  /* 메인 히어로 슬라이드별 사진 설정 (index.html 슬라이드 순서와 같게, main.js initHero 가 적용) — PC(1025px 이상)에만
       pos     사진 위치 object-position ('가로% 세로%') — 사진이 화면보다 넓거나 높을 때 어느 쪽을 보일지
       scale   확대 비율 (1 = 꽉 채움). 1 보다 크면 origin 을 기준으로 키운다 — 피사체를 가운데~오른쪽으로 옮길 때
       origin  확대 기준점 transform-origin ('가로% 세로%'), 없으면 가운데
       caption 인물 이름표 { name, role, x, y } — x·y = 이름표 왼쪽 위 위치(히어로 기준 %). 의료진이 없는 사진은 넣지 않는다
               1367px 이상에서만 보이고(그 아래·모바일은 숨김), 슬라이드가 들어온 뒤 0.4s 후 아래에서 올라온다
     모바일은 사진 위치를 따로(main.css 768px 이하) */
  heroSlides: [
    { pos: '0% 40%' }, // 1 브랜드(hero-01-brand.jpg 1944×809 가로로 긴 사진): 왼쪽 끝 맞춤 — 왼쪽 모니터·세면대 위에 글자, 환자는 오른쪽 (모바일은 가운데)
    { pos: '64% 30%', caption: { name: '정호석 대표원장', role: '통합치의학과 전문의', x: 75, y: 54 } }, // 2 진료 장면(2026-11-10 교체 — 자료/의료진/정호석-KakaoTalk_20230516_144714707.jpg 를 원장님 가까이 3:2 로 자름): 원장님 가운데~오른쪽, 왼쪽은 스태프(글자 자리)
    { pos: '36% 50%', scale: 1.1, caption: { name: '이은주 대표원장', role: '치과교정과 전문의', x: 60, y: 45 } }, // 2 상담: 원장님이 화면 가로 약 60~85%
    { pos: '50% 50%' }, // 3 야경(자료/메인페이지/tc02290001877.jpg): 퇴근길 도로·빌딩, 가운데 맞춤
    { pos: '50% 46%' }, // 4 임플란트 모형(세로 사진 — 가로 꽉 채움): 모형이 가운데~오른쪽, 확대는 하지 않음(이미 크게 보임)
  ],

  /* 전문의 진료과 — 메인 '분야별 전문의' 설명 · 치과소개 COLLABORATION · 임플란트·치아교정 전문의 원 · 4가지 약속 '협진' 문구 공통 (common.js renderSiteBlocks)
     치주과는 뺌 (2026-11-09: 치주과 전문의 원장 퇴사, 보류 중 — 잇몸치료 진료 항목은 그대로). 보존과 = 조혜진 원장(치과보존과 전문의) */
  specialties: ['치과교정과', '치과보철과', '치과보존과', '구강악안면외과', '통합치의학과'],

  /* 진료 철학 — 치과소개 인트로(about/intro.html .slogan) · 메인 WHY WHITE e 왼쪽 공통 (기존 홈페이지 메인 배너 이미지 문구 그대로)
       words = 세 단어 [한글, 한자, 풀이] → 치과소개 부제는 풀이를 ', ' 로 이어 붙임, text = 치과소개 본문 */
  philosophy: {
    words: [
      { ko: '소통', hanja: '疏通', desc: '내 마음을 듣고' },
      { ko: '교감', hanja: '交感', desc: '내 마음을 알아주고' },
      { ko: '공감', hanja: '共感', desc: '내 마음을 살피는 치료' },
    ],
    text: '원인을 파악하고 개인별 맞춤 책임진료를 통해 환자분의 입장에서 한 번 더 생각하여 가족처럼 소중히 치료하겠습니다.',
  },

  /* 화이트e치과 4가지 약속 — 치과소개(about/intro.html WHY WHITE e) · 메인(WHY 화이트e) 공통
       icon = svg 안쪽 (viewBox 0 0 24 24, 선), text = 치과소개용 설명, short = 메인용 한 줄 ({spec} = 진료과 목록)
       image = 메인 카드 배경 사진 (assets/images/ 안 — 병원 사진을 받으면 이 값만 교체), imagePos = 세로 카드에서 보일 위치(object-position, 없으면 가운데)
       href = 메인 카드 연결 주소 (사이트 루트 기준) — 2026-11-10 치과소개 약속 화면(#promise-1~4)으로, 메인 카드 전체가 링크 */
  promises: [
    { title: '분야별 협진 진료시스템', text: '{spec} 전문의가 함께 진료합니다.', short: '분야별 전문의가 함께 진단하고 계획합니다',
      image: 'banner-clinic.jpg', href: 'about/intro.html#promise-1',
      icon: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c0-3.3 2.7-6 6-6 1.5 0 2.9.6 4 1.5A6 6 0 0122 20"/>' },
    { title: '지속적인 구강 건강 관리', text: '진단부터 치료, 사후관리까지 건강한 미소가 오래 이어지도록 노력합니다.', short: '진단부터 사후관리까지 함께합니다', // 2026-12-04 기공센터 카드 삭제(병원 정정: 기공은 외주) → 치과소개 약속 02 와 같은 내용
      image: 'intro-promise-care.jpg', href: 'about/intro.html#promise-2', // 치아 모형을 짚으며 설명하는 의료진 (치과소개 약속 02 사진)
      icon: '<path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0112 6.6 5.2 5.2 0 0121.3 12C19 16.6 12 21 12 21z"/>' },
    { title: '합리적인 치료비용', text: '상담과 정확한 진단을 바탕으로 합리적인 비용의 치료를 계획합니다.', short: '정확한 진단으로 꼭 필요한 치료만 계획합니다',
      image: 'promise-cost.jpg', imagePos: '64% center', href: 'about/intro.html#promise-3', // 치아 저금통·동전 (자료/메인페이지/cm080938973.jpg → 1600px)
      icon: '<circle cx="12" cy="12" r="9"/><path d="M8 9l2 6 2-4 2 4 2-6M7 12h10"/>' },
    { title: '전지점 평일 야간진료', text: '창원점·마산점 모두 평일 저녁 9시까지 진료합니다.', short: '창원점·마산점 모두 평일 저녁 9시까지',
      image: 'promise-night.jpg', href: 'about/intro.html#promise-4', // 마산점 입구 — 화이트e치과 간판·평일 야간진료 안내 (공유폴더 권혜빈/클라이언트2/[화이트E치과 창원마산점]/마산점/인테리어/240307_MED_0003.jpeg → 1600px) // 병원 오시는길 — 창원점 오시는길(진료시간) 블록
      icon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>' },
  ],

  /* 치과소개 '병원 둘러보기' 사진 (about/intro.html) — 2026-12-04 부터 위 tour(병원소개·오시는길 내부 사진)를 그대로 씀. 따로 목록 없음 */

  /* 협약 기관 — 메인 'WHITE e PARTNERS' (common.js renderSiteBlocks)
       출처: 병원 제공 협약처 리스트(xlsx)·협약업체 로고 시트(pdf), 2026-11-11 — 원본 docs/content/partners-2026.csv (69곳, CSV 순서 그대로)
       highlights 강조 카드 3개(부산대학병원 협력·경찰자문·방송출연): 기존 홈페이지 sub06_01 기준. 2026-11-11 화면에서 뺌 — show: false (데이터는 유지, 자세한 내용을 받으면 치과소개에 근거와 함께 게시 검토 — docs/HOSPITAL-CHECK.md). icon = svg 안쪽(viewBox 0 0 24 24, 선)
       list 협약 기관: name = CSV '기관명(사이트 표기)' · date = 협약일자(엑셀, 없으면 '') · branches = 로고 시트에 로고 위치가 있는 지점(masan·changwon, 없으면 [])
                       logo = assets/images/partners/ 안 파일 이름(로고 시트에서 잘라낸 것, 흰 바탕 webp) — 비어 있으면 글자 타일
       화면에는 이름(또는 로고)만 — 협약일자·지점은 데이터에만. 큰 숫자 = list 개수 자동
       남은 확인: 39 '경남지방병무청'(엑셀 '창원지방 병무청') 맞는지 · 로고 없는 22곳 로고 파일(선택) — docs/PARTNERS-CHECK.md */
  partners: {
    highlights: [
      { title: '부산대학병원 협력', desc: '협력 의료기관', show: false, verified: true, source: '기존 홈페이지 sub06_01 (2026-11-10 확인)',
        icon: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-5h6v5M12 8v5M9.5 10.5h5"/>' },
      { title: '경찰자문', desc: '자문 활동', show: false, verified: true, source: '기존 홈페이지 sub06_01 (2026-11-10 확인)',
        icon: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>' },
      { title: '방송출연', desc: '‘순간포착 세상에 이런일이’', show: false, verified: true, source: '기존 홈페이지 sub06_01 (2026-11-10 확인)',
        icon: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 3l4 4 4-4"/>' },
    ],
    list: [
      { name: '두산에너빌리티', date: '', branches: ['masan', 'changwon'], logo: 'partner-001.webp' }, // 1
      { name: '한화에어로스페이스', date: '', branches: ['masan', 'changwon'], logo: 'partner-002.webp' }, // 2
      { name: '한화세미텍', date: '2025-10-16', branches: ['masan', 'changwon'], logo: 'partner-003.webp' }, // 3
      { name: '한국재료연구원', date: '2025-09-22', branches: ['masan', 'changwon'], logo: 'partner-004.webp' }, // 4. 로고 KIMS
      { name: '전국금속노동조합', date: '', branches: ['masan', 'changwon'], logo: 'partner-005.webp' }, // 5
      { name: '효성중공업', date: '', branches: ['masan', 'changwon'], logo: 'partner-006.webp' }, // 6
      { name: 'HSG중공업', date: '2025-12-29', branches: ['masan', 'changwon'], logo: 'partner-007.webp' }, // 7
      { name: 'HSG성동조선', date: '2025-12-29', branches: ['masan', 'changwon'], logo: 'partner-008.webp' }, // 8
      { name: '웰템', date: '2025-12-19', branches: ['masan', 'changwon'], logo: 'partner-009.webp' }, // 9. 로고 영문 WELTEM
      { name: '오성사', date: '2025-09-23', branches: ['masan', 'changwon'], logo: 'partner-010.webp' }, // 10. 로고 영문 OHSUNG
      { name: 'CTR', date: '2025-10-22', branches: ['masan', 'changwon'], logo: 'partner-011.webp' }, // 11
      { name: '창원 LG 세이커스', date: '', branches: ['masan', 'changwon'], logo: 'partner-012.webp' }, // 12. 로고 LG SAKERS
      { name: '365병원', date: '', branches: ['masan', 'changwon'], logo: 'partner-013.webp' }, // 13
      { name: '강추한방병원', date: '', branches: ['masan', 'changwon'], logo: 'partner-014.webp' }, // 14
      { name: '창원해양경찰서', date: '2026-01-20', branches: ['masan', 'changwon'], logo: 'partner-015.webp' }, // 15
      { name: '마산명문라이온스클럽', date: '', branches: ['masan'], logo: 'partner-016.webp' }, // 16
      { name: '마산어시장 상인회', date: '', branches: ['masan'], logo: 'partner-017.webp' }, // 17
      { name: '경남FC', date: '', branches: ['masan', 'changwon'], logo: 'partner-018.webp' }, // 18
      { name: '롯데백화점 창원점', date: '2026-02-11', branches: ['masan', 'changwon'], logo: 'partner-019.webp' }, // 19
      { name: '메가박스', date: '2025-10-01', branches: ['masan', 'changwon'], logo: 'partner-020.webp' }, // 20
      { name: '국립창원대학교', date: '', branches: ['masan', 'changwon'], logo: 'partner-021.webp' }, // 21
      { name: '경남대학교', date: '', branches: ['masan', 'changwon'], logo: 'partner-022.webp' }, // 22
      { name: '바르게살기운동 경남협의회', date: '', branches: ['masan', 'changwon'], logo: 'partner-023.webp' }, // 23
      { name: '아이스펙', date: '2025-10-14', branches: ['masan', 'changwon'], logo: 'partner-024.webp' }, // 24. 로고 영문 I-Spec
      { name: '창원메트로시티 석전아파트', date: '', branches: ['masan'], logo: 'partner-025.webp' }, // 25
      { name: '롯데캐슬 하버팰리스', date: '2025-10-30', branches: ['masan'], logo: 'partner-026.webp' }, // 26
      { name: '롯데캐슬 센텀골드', date: '', branches: ['masan'], logo: 'partner-027.webp' }, // 27
      { name: '창원시야구소프트볼협회', date: '', branches: ['masan', 'changwon'], logo: 'partner-028.webp' }, // 28
      { name: '창원시배드민턴협회', date: '', branches: ['masan', 'changwon'], logo: 'partner-029.webp' }, // 29
      { name: '마산회원노인종합복지관', date: '2025-11-20', branches: ['masan', 'changwon'], logo: 'partner-030.webp' }, // 30
      { name: '경상남도청 공무원 노동조합', date: '2025-10-01', branches: ['masan', 'changwon'], logo: 'partner-031.webp' }, // 31
      { name: '창원특례시 공무원 노동조합', date: '2025-10-21', branches: ['masan', 'changwon'], logo: 'partner-032.webp' }, // 32
      { name: '경상남도교육청 공무원 노동조합', date: '2025-09-19', branches: ['masan', 'changwon'], logo: 'partner-033.webp' }, // 33
      { name: '창원지방법원', date: '2025-11-07', branches: ['masan', 'changwon'], logo: 'partner-034.webp' }, // 34
      { name: '중소기업융합 경남연합회', date: '', branches: ['masan', 'changwon'], logo: 'partner-035.webp' }, // 35
      { name: '인생한방병원', date: '', branches: ['masan', 'changwon'], logo: 'partner-036.webp' }, // 36
      { name: '창원소방지부 마산소방서 지회', date: '', branches: ['masan', 'changwon'], logo: 'partner-037.webp' }, // 37
      { name: '창원소방지부 성산소방서 지회', date: '', branches: ['masan', 'changwon'], logo: 'partner-038.webp' }, // 38
      { name: '경남지방병무청', date: '2026-02-13', branches: ['masan', 'changwon'], logo: 'partner-039.webp' }, // 39. 엑셀 "창원지방 병무청" = 로고 시트 "경남지방병무청"으로 판단 (확인 필요)
      { name: '경남자율방재단연합회', date: '', branches: ['masan', 'changwon'], logo: 'partner-040.webp' }, // 40
      { name: '(주)창원청과시장', date: '', branches: ['masan', 'changwon'], logo: 'partner-041.webp' }, // 41
      { name: '라라한방병원', date: '', branches: ['masan', 'changwon'], logo: 'partner-042.webp' }, // 42
      { name: '창원시 사회인 야구단', date: '', branches: ['changwon'], logo: 'partner-043.webp' }, // 43
      { name: '창원레포츠파크 노동조합', date: '2025-10-01', branches: ['changwon'], logo: 'partner-044.webp' }, // 44
      { name: '엔디티 엔지니어링', date: '', branches: ['changwon'], logo: 'partner-045.webp' }, // 45
      { name: '탑골프아카데미', date: '', branches: ['changwon'], logo: 'partner-046.webp' }, // 46. 로고 TOP GOLF ACADEMY
      { name: '세운철강', date: '2025-09-26', branches: ['changwon'], logo: 'partner-047.webp' }, // 47
      { name: '베스트베이스볼', date: '2025-11-18', branches: [], logo: '' }, // 48
      { name: '나라엠앤디', date: '2025-11-18', branches: [], logo: '' }, // 49
      { name: '온가족실버연합회', date: '2025-12-19', branches: [], logo: '' }, // 50
      { name: '한국승강기안전공단', date: '2026-01-08', branches: [], logo: '' }, // 51
      { name: '한국소방시설협회', date: '2026-02-25', branches: [], logo: '' }, // 52
      { name: '경남이주민센터', date: '2026-03-25', branches: [], logo: '' }, // 53
      { name: '디딤돌사랑나눔회', date: '2026-04-22', branches: [], logo: '' }, // 54
      { name: '창원시검도회', date: '2026-04-28', branches: [], logo: '' }, // 55
      { name: '현대로템', date: '2026-04-30', branches: [], logo: '' }, // 56
      { name: '연암테크', date: '2026-05-21', branches: [], logo: '' }, // 57
      { name: '자연안에 한방병원', date: '2026-06-11', branches: [], logo: '' }, // 58
      { name: '함안군파크골프협회', date: '2026-06-18', branches: [], logo: '' }, // 59
      { name: '예일안과', date: '2026-06-30', branches: [], logo: '' }, // 60
      { name: '강림테크', date: '2026-07-07', branches: [], logo: '' }, // 61
      { name: '삼성공조', date: '2026-07-07', branches: [], logo: '' }, // 62
      { name: '파티마안과', date: '2026-07-07', branches: [], logo: '' }, // 63
      { name: '경남나눔모임봉사단', date: '2026-07-20', branches: [], logo: '' }, // 64
      { name: '한국제강', date: '2026-07-23', branches: [], logo: '' }, // 65
      { name: '마루한다한 태권도', date: '2026-07-29', branches: [], logo: '' }, // 66
      { name: '삼성발레오', date: '2026-09-01', branches: [], logo: '' }, // 67
      { name: '생각대로', date: '2026-09-08', branches: [], logo: '' }, // 68
      { name: '삼성다이나에이치백', date: '2026-09-10', branches: [], logo: '' }, // 69
    ],
  },

  /* 지점별 의료진 순서 (이름) — 의료진 소개(about/doctors.html) · 메인 의료진 공통 (SITE.getDoctorsByBranch 가 이 순서로 정렬)
     2026-11-10 병원 요청: 대표원장 → 김영우 원장 → 나머지는 그전 순서 그대로. 목록에 없는 원장은 뒤에 데이터 순서대로
     메인 의료진 섹션은 따로 mainDoctorOrder(아래)를 쓴다 */
  doctorOrder: {
    changwon: ['이은주', '김영우', '권진선', '이휘소'],
    masan: ['정호석', '김영우', '송희태', '조용정', '조혜진'],
  },
  /* 메인 의료진 섹션 인물 나열 순서 (왼쪽 → 오른쪽, 이름) — 의료진 소개 페이지(doctorOrder)와 따로 관리 (2026-11-10 병원 요청으로 오늘 수정 전 순서로 되돌림)
     대표원장을 가운데 두는 배치. 목록에 없는 원장은 뒤에 데이터 순서대로 */
  mainDoctorOrder: {
    changwon: ['권진선', '이은주', '김영우', '이휘소'], // 이은주·김영우 가운데, 권진선·이휘소 양옆
    masan: ['조혜진', '김영우', '정호석', '조용정', '송희태'], // 정호석 가운데, 김영우·조용정 양옆, 조혜진·송희태 바깥
  },

  /* 의료진 — 의료진 소개(about/doctors.html)·메인 의료진 공통
       focus  주요 진료 (의료진 소개 이름 아래 진료과 태그 옆) — 진료과 기준 임시 작성, 병원 확인 필요(HANDOVER)
       logos  학회·학교 로고 [{ src: 'logo-xxx.png', alt: '대한치과교정학회' }] — 의료진 소개 이름 줄 오른쪽 끝 (assets/images/, 지금은 비어 있음)
       photoHeadTop 사진(doctor-*-cut.png) 안 머리 위 끝 위치 (사진 높이 대비 0~1, 사진을 바꾸면 다시 잴 것) — 의료진 소개에서 머리가 약력 상자 위로 100px 나오게 사진 높이를 정하는 데 쓴다 (이 페이지는 photoScale·photoOffset 대신 이 값)
       career 약력 — 화면에서 자동 분류(SITE.classifyCareer): 전문의 / 학력 / 경력 / 학회 활동 */
  doctors: [
    // 창원점
    {
      name: '이은주', focus: '교정치료, 투명교정, 설측교정', logos: [], title: '대표원장', dept: '치과교정과', branches: ['changwon'], photo: 'doctor-lee-eunju.jpg', staffCrop: { scale: 1.32, x: 0.498, y: 0.167 }, photoHeadTop: 0.167, photoScale: 1.15, photoOffsetY: 2.3, photoBlend: false, photoBacker: false, // 배경 투명 PNG (2026-11-06 교체: 이은주2-Photoroom.png)
      career: [
        '보건복지부 인증 치과교정과 전문의', '보건복지부 인증 통합치의학과 전문의',
        '부산대학교 치과대학 수석졸업', '부산대학교 치과교정학 석사', '부산대학교병원 치과교정과 인턴·레지던트 수료',
        '부산대학교병원 개원 50주년 기념 우수직원 표창', '대한치과교정학회 우수포스터 수상', '서울대학교 턱교정연수회 수료·우등상 수상',
        '대한치과교정학회 인정의·정회원', '미국치과교정학회(AAO) 국제회원', '세계교정치과의사연맹(WFO) 펠로우',
        '대한설측교정학회(KALO) 회원', '대한통합치과학회 정회원',
      ],
    },
    {
      name: '권진선', focus: '임플란트, 보철치료', logos: [], title: '원장', dept: '치과보철과', branches: ['changwon'], photo: 'doctor-kwon-jinseon.jpg', staffCrop: { scale: 1.495, x: 0.529, y: 0.061 }, photoHeadTop: 0.061, photoScale: 1.22, photoOffsetY: 21.7, photoOffsetX: -0.1, photoBlend: false, photoBacker: false,
      career: [
        '보건복지부 인증 치과보철과 전문의', '부산대학교 치과병원 치과보철과 외래교수', '부산대학교 대학원 치과보철학 박사',
        '부산대학교 치의학전문대학원 졸업', '부산대학교 치과병원 인턴, 치과보철과 레지던트 수료', '대한치과보철학회 인정의·정회원',
      ],
    },
    {
      name: '이휘소', focus: '충치치료, 신경치료, 보철치료', logos: [], title: '원장', dept: '보철·보존', branches: ['changwon'], photo: 'doctor-lee-hwiso.jpg', staffCrop: { scale: 1.603, x: 0.495, y: 0.063 }, photoHeadTop: 0.063, photoScale: 1.21, photoOffsetY: 20.3, photoBlend: false, photoBacker: false, // 배경 투명 PNG (2026-11-09 교체: 이휘소 원장-Photoroom.png 1600×2400 → 기존 구도대로 잘라 400×664)
      career: [
        '연세대학교 치과대학 졸업', '대한치과의사협회지 2021.06 논문 저자', '오스템 엔도 세미나, 김평식 엔도 세미나 수료',
        '대한치과보존학회·대한심미치과학회 정회원', '경남교통방송(tbn) 라디오 출연', '대한치과의사협회 표창장 (2021)', '전) 김제시보건소 역학조사관',
      ],
    },
    // 마산점
    {
      // TODO: 진료과 표기 병원 확인 — 현재 '통합치의학과', 기존 사이트 약력에는 '소아치과 전문의'로 표기됨
      name: '정호석', focus: '임플란트, 보철치료, 소아치료', logos: [], title: '대표원장', dept: '통합치의학과', branches: ['masan'], photo: 'doctor-jeong-hoseok.jpg', staffCrop: { scale: 1.677, x: 0.485, y: 0.145 }, photoHeadTop: 0.145, photoScale: 1.17, photoOffsetY: 7.2, photoOffsetX: 0.9, photoBlend: false, photoBacker: false,
      career: [
        '보건복지부 인증 소아치과 전문의', '보건복지부 인증 통합치의학과 전문의', '원광대학교 치과대학 졸업', '원광대학교병원 소아치과 인턴·레지던트 수료', '원광대학교 치과대학원 수료',
        '화성시치과의사회 회장 역임, (현) 고문', '대한치과보철학회 인증 우수보철치과의사과정 수료', '미국 펜실베니아대학교 근관치료과정 수료',
        '대한소아치과학회 인정의·정회원', '대한치과보존학회·대한치과보철학회·대한치주과학회·대한통합치과학회 정회원',
      ],
    },
    {
      name: '송희태', focus: '교정치료, 투명교정', logos: [], title: '원장', dept: '치과교정과', branches: ['masan'], photo: 'doctor-song-heetae.jpg', staffCrop: { scale: 1.319, x: 0.622, y: 0.104 }, photoHeadTop: 0.104, photoScale: 1, photoOffsetY: -3.3, photoOffsetX: -2.9, photoBlend: false, photoBacker: false,
      career: [
        '보건복지부 인증 치과교정과 전문의', '보건복지부 인증 통합치의학과 전문의', '대한치과교정학회 인정의',
        '서울대학교 학사, 경희대학교 치의학석사', '경희대학교 치과병원 인턴 수석 수료, 교정과 레지던트', '대한치과교정학회 정회원',
        '세계교정의사연맹 Fellow, 미국·유럽·일본 치과교정학회 국제회원', '인코그니토·인비절라인·MTA(Mini tube appliance) 인증의',
        '「Plus+ smile excellence」 2016 편저', '대한치과교정학회 우수증례상 (2020, 2022)',
      ],
    },
    {
      name: '조용정', focus: '임플란트, 보철치료', logos: [], title: '원장', dept: '치과보철과', branches: ['masan'], photo: 'doctor-cho-yongjeong.jpg', staffCrop: { scale: 1.479, x: 0.4, y: 0.056 }, photoHeadTop: 0.054, photoScale: 1.16, photoOffsetY: 16.5, photoOffsetX: 3, photoBlend: false, photoBacker: false, // 배경 투명 PNG (2026-11-09 교체: 조용정 원장님.png 1365×2048 → 기존 구도대로 잘라 602×999)
      career: [
        '보건복지부 인증 치과보철과 전문의', '서울대학교 치과대학 졸업', '강남성모병원 인턴, 치과보철과 레지던트 수료',
        '대한치과보철학회 인정의·정회원', '국군수도병원 보철과장 역임', '전) 서울에스바른치과 대표원장',
      ],
    },
    {
      name: '조혜진', focus: '충치치료, 신경치료', logos: [], title: '원장', dept: '치과보존과', branches: ['masan'], photo: 'doctor-cho-hyejin.jpg', staffCrop: { scale: 1.377, x: 0.547, y: 0.041 }, photoHeadTop: 0.041, photoScale: 1.08, photoOffsetY: 9.2, photoOffsetX: 0.8, photoBlend: false, photoBacker: false,
      career: [
        '보건복지부 인증 치과보존과 전문의', '보건복지부 인증 통합치의학과 전문의', '원광대학교 치과대학 졸업',
        '조선대학교 치과병원 인턴, 치과보존과 레지던트 수료', '대한치과보존학회 인정의·정회원',
        '대한통합치과학회·대한근관치료학회·대한현미경치과학회 정회원',
      ],
    },
    // 겸직
    {
      name: '김영우', focus: '임플란트, 사랑니발치', logos: [], title: '원장', dept: '구강악안면외과', branches: ['changwon', 'masan'], photo: 'doctor-kim-youngwoo.jpg', staffCrop: { scale: 1.072, x: 0.444, y: 0.067 }, photoHeadTop: 0.064, photoScale: 0.95, photoOffsetY: -4.3, photoOffsetX: 3.2, photoBlend: false, photoBacker: false,
      career: [
        '보건복지부 인증 구강악안면외과 전문의', '보건복지부 인증 통합치의학과 전문의', '서울대학교치과병원 구강악안면외과 인턴·레지던트 수료',
        '서울대학교 치의학대학원 구강악안면외과학 석사 수료', '대한구강악안면성형재건외과학회 인정의',
        '구강악안면임플란트학회·국제임플란트학회·대한통합치의학회 정회원',
      ],
    },
  ],
};

/** 약력 분류 (메인 의료진 팝업 · 의료진 소개 공통) — 'cert' 전문의 / 'edu' 학력(졸업·석사·박사·학사) / 'society' 학회 활동(학회·연맹 회원·인정의·펠로우) / 'career' 그 외 경력
    분류가 애매한 항목은 경력으로 간다 → docs/HANDOVER.md '약력 분류 병원 확인' */
window.SITE.classifyCareer = function (c) {
  if (c.startsWith('보건복지부 인증')) return 'cert';
  if (/졸업|석사|박사|학사/.test(c)) return 'edu';
  if (/학회|연맹/.test(c) && /회원|인정의|펠로우|Fellow/.test(c) && !/수상|표창|수료|발표/.test(c)) return 'society';
  return 'career';
};
/** 경력 중 연수·세미나·과정 수료 (의료진 소개에서 학회와 같은 기본 글자로) — 인턴·레지던트·대학원 수료는 경력 그대로 */
window.SITE.isTraining = (c) => /세미나|연수|과정|코스|인증의/.test(c) && !/인턴|레지던트|대학원/.test(c);
/** 학회 활동 항목 나누기 (표시만, 데이터는 그대로)
    "세계교정의사연맹 Fellow, 미국·유럽·일본 치과교정학회 국제회원" → ', ' 로 (각 부분이 학회·연맹일 때)
    "대한치과보존학회·대한치주과학회 정회원" → '·' 로 나누고 끝의 공통 꼬리(정회원)를 각 학회에 붙인다 */
window.SITE.splitSociety = function splitSociety(c) {
  const commaParts = c.split(', ');
  if (commaParts.length > 1 && commaParts.every((p) => /학회|연맹/.test(p))) return commaParts.flatMap(splitSociety);
  const parts = c.split('·');
  if (parts.length < 2 || !parts.every((p) => /학회/.test(p))) return [c];
  const tail = parts[parts.length - 1].match(/^(.*학회)(\s.+)$/);
  if (!tail) return [c];
  return parts.map((p, i) => (i === parts.length - 1 ? p : p + tail[2]));
};

/** 의료진 앵커 id 용 slug — 사진 파일명에서 (doctor-lee-eunju.jpg → lee-eunju)
    의료진 소개 페이지의 각 원장 위치 = about/doctors.html#{지점id}-{slug} */
window.SITE.doctorSlug = (d) => d.photo.replace(/^doctor-/, '').replace(/\.\w+$/, '');

/** 지점별 의료진 — SITE.doctorOrder[지점] 순서(없는 원장은 뒤에 데이터 순서), 겸직 의사는 양쪽에 모두 포함 */
window.SITE.getDoctorsByBranch = function (branchId) {
  const order = (window.SITE.doctorOrder || {})[branchId] || [];
  const rank = (d) => { const i = order.indexOf(d.name); return i < 0 ? order.length : i; };
  return window.SITE.doctors.filter((d) => d.branches.includes(branchId)).map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([d]) => d);
};
/** 지점 오시는길 페이지 주소(사이트 루트 기준) — 병원 오시는길 페이지에서 그 지점 탭이 선택된 채로 열림(about/clinic.html 은 #changwon · #masan 으로 지점 선택)
    푸터 위 '지점 바로가기' · 메인 히어로 1번 '창원점/마산점 오시는길' 버튼이 같이 쓴다 — 주소가 바뀌면 여기만 고친다 (2026-12-08) */
window.SITE.locationPath = function (branchId) {
  return `about/clinic.html#${branchId}`;
};
/** 3D 디지털 시스템 — 진료 페이지 공통 장비 블록(치아교정 · 임플란트 · 심미치료 · 일반진료 · 사랑니 발치, 스케일링 제외) + 치과소개 '디지털 장비' (2026-12-08 공통화)
    장비 사진·이름·설명은 여기 한 곳. 사진 = assets/images/intro-digital-*.{webp,jpg,png} (병원 제공, pages.js fillSlots 가 찾아 넣음)
    overrides.<진료 slug> = 그 페이지에서만 바꿔 쓰는 문구 (치아교정: 교정 전용 표현 유지)
    고친 뒤: node scripts/content/build-digital.js → 진료 페이지 HTML 에도 미리 써 둠(검색엔진·JS 없이). 화면은 pages.js 가 이 데이터로 다시 확인 */
window.SITE.digitalSystem = {
  label: '3D DIGITAL SYSTEM',
  title: '3D 디지털 시스템',
  lead: '3D 모르페우스, 3D CT, 구강카메라 등의 장비를 갖추고, 검사와 진단을 바탕으로 치료 계획을 세웁니다.',
  items: [
    { id: 'morpheus', name: '3D 모르페우스', slot: 'intro-digital-morpheus', ratio: '4/3', size: '800×600', text: '얼굴과 옆모습을 3D 영상으로 확인하며 치료 계획을 설명합니다' },
    { id: 'ct', name: '3D CT', slot: 'intro-digital-ct', ratio: '4/3', size: '800×600', text: '치아 뿌리와 턱뼈 상태를 3차원으로 확인합니다' },
    { id: 'oral-camera', name: '구강카메라', slot: 'intro-digital-oral-camera', ratio: '4/3', size: '800×600', text: '입안을 카메라로 확대해 보여 드리며 치아 상태를 함께 확인합니다' },
  ],
  overrides: {
    orthodontics: {
      lead: '3D 모르페우스, 3D CT, 구강카메라 등의 장비를 갖추고, 검사와 진단을 바탕으로 치아교정 계획을 수립합니다.',
      text: { morpheus: '얼굴과 옆모습을 3D 영상으로 확인하며 교정 계획을 설명합니다' },
    },
  },
};
/** 3D 디지털 시스템 블록 안쪽 HTML — slug 별 문구 반영. pages.js(화면)와 build-digital.js(HTML 미리 쓰기)가 같은 함수를 쓴다 */
window.SITE.digitalSystemItems = function (slug) {
  const D = window.SITE.digitalSystem, o = (D.overrides || {})[slug] || {};
  return D.items.map((x) => ({ ...x, text: (o.text || {})[x.id] || x.text }));
};
window.SITE.digitalSystemHtml = function (slug) {
  const D = window.SITE.digitalSystem, o = (D.overrides || {})[slug] || {};
  const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const items = window.SITE.digitalSystemItems(slug);
  return `
          <span class="t-digital__label">${e(D.label)}</span>
          <h2 class="t-sec__title t-digital__title" id="t-dsys-title">${e(D.title)}</h2>
          <p class="t-digital__lead">${e(o.lead || D.lead)}</p>
          <ul class="t-digital__list" style="--cols: ${items.length}">
${items.map((x) => `            <li class="t-digital__item"><div class="t-slot" style="aspect-ratio: ${x.ratio}" data-slot="${e(x.slot)}" data-slot-alt=""><span class="t-slot__ph" aria-hidden="true">${e(x.slot)} · ${e(x.size)}</span></div><h3 class="t-digital__name">${e(x.name)}</h3><p class="t-digital__text">${e(x.text)}</p></li>`).join('\n')}
          </ul>
        `;
};
/** 진료시간 한 줄 글자 — '평일 10:00–21:00 · 토요일 10:00–16:00 · …' (FAQ 답변 {hours} 등) */
window.SITE.hoursText = function (branch) {
  const b = branch || window.SITE.branches[0];
  return (b.hours || []).map((h) => `${h.label} ${h.time}`).join(' · ');
};
