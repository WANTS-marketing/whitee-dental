# 이미지 목록 (플레이스홀더)

실제 사진은 아래 파일명 그대로 **이 폴더**에 넣으면 자동으로 표시됩니다.
이 폴더에 파일이 없으면 → `temp/` 의 같은 이름 임시 이미지(Pexels) → 그것도 없으면 은은한 그라데이션 배경만 보입니다.
(파일명은 화면에 표시되지 않고, img alt 와 이 목록으로만 확인)

**출처·라이선스를 반드시 `docs/HANDOVER.md`의 "이미지 출처" 표에 기록하세요.**

| 파일명 | 위치 | 권장 크기 |
|---|---|---|
| `hero-bg.jpg` | 메인 히어로 뒤 어두운 배경 (원내 사진) | 1920×900 |
| `hero-01-brand.jpg` | 히어로 슬라이드 1 ('믿음을 심고 미소를 빚는 / 환자를 위한 치과') — 2026-11-10 `자료/서브/KakaoTalk_20261110_142328987.png`(1944×809, 병원 제공) → JPG(크기 그대로). PC 는 왼쪽 끝 맞춤(site-data.js heroSlides[0] 0% 40%) — 글자 아래 모니터·세면대, 환자는 오른쪽 | 1944×809 |
| `hero-01.jpg` | 히어로 슬라이드 2 (진료 장면) — 2026-11-10 교체: 정호석 대표원장 진료 사진 `자료/의료진/정호석-KakaoTalk_20230516_144714707.jpg` (원본: [화이트E치과 창원마산점]/2.의료진/정호석 원장/KakaoTalk_20230516_144714707.jpg, 1071×1428) → 원장님 가까이 3:2 로 잘라 930×620(왼쪽 위 0·340 부터, 키우지 않음). 이름표 '정호석 대표원장 · 통합치의학과 전문의'(site-data.js heroSlides). 이전 사진(DSC_0012)은 자료/이미지원본/ | 2400×1600 권장 |
| `hero-02.jpg` | 히어로 슬라이드 3 (상담 장면) — 병원 진료 상담 사진을 참고 이미지(자료/서브/hero-2참고이미지.png) 구도대로, 원장님이 PC 화면 가로 약 60~85% 에 오도록 넓게 자름 3000×1247 (원장님 얼굴 = 사진 가로 약 60%), 모바일은 63% 기준 — main.css `.hero__media--consult` (2026-11-06) | 1500×750 이상 |
| `hero-03-night.jpg` | 히어로 슬라이드 4 (평일 야간진료) — 저녁 퇴근길 도로·도심 야경 (자료/메인페이지/tc02290001877.jpg 8256×4644 → 가로 2400px 로 줄임, 2026-11-09) | 2400×1350 |
| `hero-03-event-implant.jpg` | (예전 히어로 이벤트 슬라이드 — 2026-11-09 삭제, 지금은 쓰지 않음) | 1500×750 |
| `doctors-bg.jpg` | 메인 의료진 섹션 배경 (유리 원형 오브제, 위에 흰 막 90% = 사진 10%) | 2400×1500 |
| `doctor-lee-eunju.jpg` | 이은주 대표원장 (창원) | 600×750 (4:5) |
| `doctor-kwon-jinseon.jpg` | 권진선 원장 (창원) | 600×750 |
| `doctor-lee-hwiso.jpg` | 이휘소 원장 (창원) | 600×750 |
| `doctor-kim-youngwoo.jpg` | 김영우 원장 (창원·마산 겸직) | 600×750 |
| `doctor-jeong-hoseok.jpg` | 정호석 대표원장 (마산) | 600×750 |
| `doctor-song-heetae.jpg` | 송희태 원장 (마산) | 600×750 |
| `doctor-cho-yongjeong.jpg` | 조용정 원장 (마산) | 600×750 |
| `doctor-cho-hyejin.jpg` | 조혜진 원장 (마산) | 600×750 |
| `doctor-{영문 이름}-cut.png` (예: `doctor-lee-eunju-cut.png`, 위 원장별 사진 파일명 + `-cut.png`) | 메인 의료진 섹션 인물 나열용 **배경 제거된 상반신 사진** — 투명 PNG, 세로 1200px 이상, 모든 원장 같은 크롭 기준(머리 위 여백·어깨선 높이 동일). 사진 칸 아래 끝 기준으로 놓여 머리·어깨선이 한 줄로 맞는다. 없으면 인물 실루엣 플레이스홀더가 보인다(임시 인물 사진 쓰지 않음) | 세로 1200px 이상 |
| `clinic-implant.jpg` | 진료안내 카드 — 임플란트 (지금: 3D 그림 1600×904, 카드에서 왼쪽 32% 기준 — main.css `.clinic-card--implant`) | 900×560 이상 |
| `clinic-orthodontics.jpg` | 진료안내 카드 — 치아교정 (지금: 3D 그림 1600×1333, PC 아래쪽 90% · 모바일 40% 기준 — main.css `.clinic-card--ortho`) | 900×320 이상 |
| `clinic-aesthetic.jpg` | 진료안내 카드 — 심미치료 (지금: 앞니 클로즈업 3D 그림, 위쪽 30% 잘라 1600×844 — 앞니가 카드 위쪽에 오게) | 740×460 이상 |
| `clinic-wisdom-scaling.jpg` | 진료안내 카드 — 사랑니·스케일링 (지금: 정사각 3D 그림 1600×1600, 위쪽 25% 기준 — main.css `.clinic-card--wisdom`) | 700×460 이상 |
| `clinic-general.jpg` | 진료안내 카드 — 일반치료 (넓은 카드, 지금: 4:3 3D 그림 1600×1200, 아래쪽 60% 기준 — main.css `.clinic-card--general`) | 1460×380 이상 |
| `news-dummy-01.jpg` | 치과소식 대체 썸네일 — 썸네일 없는 글에 표시(지금은 88개 모두 썸네일 있음, `temp/` 임시). 02~04 는 쓰는 곳 없어 2026-12-07 삭제 | 750×870 |
| `branch-bar-bg.jpg` | 하단 지점 바로가기 배경 (데스크 전경) | 1920×640 |
| `banner-sub.jpg` | **서브페이지 상단 배너 공통 1장** (치과소개·의료진 소개·병원소개·진료과목 5) — 같은 이름으로 실제 원내 사진을 넣으면 전체 교체. 지금은 임시 스톡(Pexels 8459996, 대기실·복도, 1920×1280) — 가로 2400px 이상 원내 전경으로 교체 권장 (docs/HANDOVER.md) | 2400×1600 이상 |
| `banner-clinic.jpg` | **병원소개 배너만** (about/clinic.html) — 마산점 진료실 통로(240307_MED_0163) 세로 사진에서 참고 이미지(자료/서브/Rectangle 1682.png) 구도대로 가로 띠(2400×777, 약 3.1:1)로 자른 것. 바꾸려면 같은 이름으로 교체, 지우면 `sub.css` `.sub-visual__bg--clinic` 도 지워 공통 배너로 | 2400×777 |
| `banner-doctors.jpg` | **의료진 소개 배너만** (about/doctors.html) — 진료 상담 사진(2.의료진/환자상담/진료상담(1).JPG)을 참고 이미지(자료/서브/참고이미지.png) 구도대로 자른 것. 모바일은 원장님이 보이게 오른쪽 기준(`sub.css` 768px). 지우면 `.sub-visual__bg--doctors` 도 지워 공통 배너로 | 2400×777 |
| `tour-changwon-01~06.jpg`, `tour-masan-01~06.jpg` | 병원소개(about/clinic.html) ②내부 둘러보기 갤러리 (개수·캡션은 `assets/js/site-data.js` 의 `tour`). **실제 사진 적용(2026-11-05, 긴 변 최대 2000px)** — 창원점·마산점 각 6장 | 1400×1050 (4:3) 이상 |
| `icons/quick-implant.png`, `quick-orthodontics.png`, `quick-general.png`, `quick-wisdom-scaling.png`, `quick-aesthetic.png` | 홈 퀵바(빠른 진료 안내) 아이콘 — 투명 PNG. 바꿀 때 index.html 의 width·height·`--h`(원본 높이)도 함께 수정 | 원본 크기 그대로(현재 1배) · 2배 크기 또는 SVG 권장 |
| `icons/naver-blog.png` | 퀵메뉴(오른쪽 플로팅 블로그 버튼·모바일 + 메뉴) 블로그 아이콘 — 네이버 블로그 말풍선, 투명 PNG 129×120 (제공 원본 "네이버 AI-06.png" 여백 잘라 축소). 표시 높이 19~24px | 바꿀 때 components/quick.html 의 width·height 도 함께 수정 |
| `icons/instagram.png` | 퀵메뉴(오른쪽 플로팅 인스타그램 버튼·모바일 + 메뉴) 인스타그램 로고 — 공식 그라데이션 로고, 투명 PNG 96×96 (제공 원본 "img.png" 여백 잘라 축소). 표시 20~26px | 바꿀 때 components/quick.html 의 width·height 도 함께 수정 |
| `og-image.jpg` | SNS 공유 썸네일 — **2026-12-07 반영**: 로고·병원명 디자인(`자료/서브/img/og-image.png` 1200×630 → JPG, 흰 배경) | 1200×630 |
| 파비콘 · 홈 화면 아이콘 — `favicon.ico`(16·32·48, 루트) · `apple-touch-icon.png`(180, 루트) · `icons/icon-192.png` · `icons/icon-512.png` + `site.webmanifest`(루트) | 2026-12-07 반영: 원본 `assets/images/favicon-source.png`(= 자료/서브/img/fabicon.png, 444×443, 주황 치아 심볼, 투명) → `node scripts/build-icons.js`. favicon.ico 는 투명 배경, 홈 화면 아이콘 3개는 흰 배경 + 여백(심볼 약 75%). 예전 임시 favicon.svg 는 삭제. 바꿀 때 같은 원본에서 다시 만들 것 | 원본 512×512 이상 |
| `logo.png` | 공식 로고 — 헤더(원본 색)·푸터(CSS로 흰색). 449×93 (2026-11-05 교체, 화면 198×41 · 모바일 150px 로 표시 ≈ 2배) | SVG 받으면 교체 |

> 치료사례 사진은 환자 동의서가 있는 사진만 사용합니다. 2차에서는 Supabase Storage 비공개 버킷으로 옮깁니다.
