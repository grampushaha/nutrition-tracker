# 영양기록 (NutriLog) PRD — 제품 요구사항 정의서

- **문서 상태**: `v1.3.0` / GAS `v0.9.0` 운영 배포 완료 기준선
- **최종 업데이트**: 2026-12-26
- **배포 URL**: https://grampushaha.github.io/nutrition-tracker/
- **저장소**: https://github.com/grampushaha/nutrition-tracker

---

## 1. Product Overview

- **목표**: 개인 1인이 매일 섭취한 음식(칼로리·탄수화물·단백질·지방)을 모바일에서 최소 탭으로 기록하고, Google Sheets(`garmin` 시트 `'영양'` 탭)에 하루 단위 합계를 안전하게 동기화한다.
- **사용 대상 및 환경**:
  - 1인 전용 개인 생산성 모바일 PWA 웹앱 (로그인/회원가입/다중 사용자 없음)
  - GitHub Pages 정적 호스팅, 빌드 도구 없는 단일 `index.html` 구조
  - 홈 화면 설치(`display: standalone`, 세로 고정 `portrait`) 지원
- **핵심 성공 기준**:
  - 프리셋·사진 AI·성분표 AI·텍스트 AI/직접입력 4종 경로로 1분 내 식단 기록 완료
  - 실제 섭취와 가상 계획(`plan`)을 명확히 분리해 시트 오염 방지
  - Google Sheets의 수식 열(`D~G`, `L~O`, `P~R`) 및 우측 표(`T~AS`) 무손실 유지

---

## 2. User Flow

1. **진입 및 상태 확인**: 앱 실행 시 오늘 날짜 기준으로 로컬 기록을 렌더링하고, GAS `get_day_status` 호출로 상단 시트 동기화 배지를 갱신한다.
2. **날짜 이동 / 목표 모드 선택**: `< / >` 버튼 또는 네이티브 날짜 선택기로 날짜를 변경하고, 상단 모드 칩(휴식/운동/사용자 추가 모드)을 선택해 해당 날짜의 목표 칼로리·탄단지를 전환한다.
3. **음식 기록 추가 (`+ 추가`)**:
   - 끼니(아침/점심/저녁/간식/계획) 선택 후 4종 입력 탭(`프리셋`, `음식사진`, `성분표`, `텍스트`) 중 하나를 사용한다.
   - AI 분석 결과는 체크박스·이름·수치(및 성분표 비율) 검토 후 저장한다.
   - 저장 시 해당 끼니 카드만 임시 펼침 상태로 전환되어 즉시 결과를 확인한다.
4. **기록 검토·수정·삭제**:
   - 카드 접기/펼치기, 항목 탭으로 수정 모달(`manualForm`) 진입, 항목/끼니/하루 전체 삭제(`confirm` 확인 후 즉시 삭제).
   - 최하단 `#virtualDashboard`에서 `실제 + 계획` 합산 예상 달성률을 확인한다.
5. **시트 동기화 및 백업**:
   - `영양 섭취 완료` → 실제 섭취(`plan` 제외) 합계를 GAS `upsert_daily`로 시트에 기록.
   - `기록 없음` → GAS `mark_empty`로 해당 날짜를 완전 공란 처리(평균 제외).
   - `[설정 > 시트·AI연동]`에서 GAS 연결 테스트 및 설정·프리셋 JSON 백업/복원 수행.

---

## 3. Functional Requirements — Implemented (`v1.3.0`)

### 3.1 UI / 네비게이션 / 동기화 상태
- 모바일 네이티브 스타일 라이트 UI (`max-width: 520px`, Safe Area `viewport-fit=cover`, Pretendard Variable, 커스텀 SVG 아이콘)
- 한국어 날짜 바 (`M월 D일 (요일) 오늘` / `YYYY.MM.DD (요일)`), 이전/다음일 버튼, 오버레이 네이티브 `input[type="date"]`
- 시트 동기화 상태 배지 4종: `시트 동기화됨`(`recorded`), `기록 없음`(`no_record`), `시트 미등록`(`unrecorded`), `연결 오류`(`error`) + 우상단 새로고침 버튼

### 3.2 목표 모드 관리 및 자동 계산
- 기준 체중(`weightKg`), 단백질 계수(`proteinPerKg`), 지방 계수(`fatPerKg`) 저장 및 전체 모드 일괄 재계산 옵션
- 계산 규칙:
  - `단백질(g) = round1(체중 × 단백질 계수)`
  - `지방(g) = round1(체중 × 지방 계수)`
  - `탄수화물(g) = max(0, round1((목표칼로리 - (단백질×4 + 지방×9)) / 4))`
  - 단·지 칼로리 합이 목표 칼로리를 초과하면 탄수화물 `0g` 고정 및 경고 배너 표시
- 목표 모드 추가/수정/삭제 (최소 1개 모드 유지)
- 기본 모드: `휴식`(2,450 kcal), `운동`(2,750 kcal); `최대` 등 사용자 모드 자유 추가 가능

### 3.3 이중 대시보드
- **상단 메인 대시보드**: 실제 섭취(`breakfast`, `lunch`, `dinner`, `snack`)만 집계. 칼로리·탄단지 달성률(%), 남음/초과 수치 및 프로그레스 바(`scaleX` GPU 애니메이션) 표시.
- **최하단 가상 대시보드(`#virtualDashboard`)**: `실제 + 계획(plan)` 합산 표시. 실제 진행 바(진함)와 계획 포함 진행 바(반투명 `opacity: 0.32`) 이중 레이어 렌더링. `시트 업로드 제외` 안내 및 `실제 X + 계획 Y kcal (N건)` 요약 표시.

### 3.4 끼니별 카드 관리
- 5개 섹션: `아침(breakfast)`, `점심(lunch)`, `저녁(dinner)`, `간식(snack)`, `계획(plan, 점선 스타일 및 '가상' 태그)`
- 접힘 상태(`state.collapsedMeals`)는 메모리 전용으로 유지하며, 앱 재실행·새로고침 시 항목이 있는 카드는 기본 **접힘** 상태 유지
- 새 항목 저장 시 해당 끼니 카드만 임시 **펼침** 처리
- 삭제 기능: 하루 전체(`모두 삭제`), 끼니/카테고리별(헤더 휴지통 아이콘), 개별 항목별(항목 우측 휴지통 아이콘, 수정 모달 내 삭제 버튼) — 모두 `confirm()` 확인 후 즉시 삭제

### 3.5 4종 입력 경로
1. **프리셋 (`preset`)**:
   - 종류(`category`) 필터 칩, 이름/단위/종류 검색, 전체 보기 시 종류별 그룹 헤더
   - 다중 선택 + 항목별 개별 배수(`0.5x`, `1x`, `1.5x`, `2x`, 직접 입력 `min=0.1`) + 합계 미리보기 + 일괄 저장
   - `[설정 > 프리셋]`에서 CRUD, 종류 추천 칩, `종류별 묶기`, 순서 이동(`▲/▼`) 지원
2. **음식사진 AI (`food_photo`)**:
   - 카메라/앨범 다중 선택 최대 **5장** (`MAX_FOOD_PHOTOS = 5`)
   - 클라이언트 Canvas 리사이징/압축: 장변 최대 **800px**, JPEG 품질 **0.72**
   - 선택 메모 힌트 포함 GAS `analyze_food`(`mode: 'food_photo'`) 호출 → 중복 합산 방지 통합 추정 → 검토 카드 체크/편집 후 일괄 저장
3. **성분표 사진 AI (`label_photo`)**:
   - 카메라/앨범 다중 선택 최대 **5장** (`MAX_LABEL_PHOTOS = 5`)
   - 클라이언트 Canvas 리사이징/압축: 장변 최대 **1024px**, JPEG 품질 **0.75**
   - 동일 제품 앞·뒷면 1건 병합 / 다수 제품 개별 분리 추출(백엔드 프롬프트 규칙)
   - 카드별 체크박스, 이름 편집, 섭취 비율 버튼(`50%`, `100%`, `150%`, `200%`) 및 직접 `%` 입력 실시간 환산(100% 이외 시 이름에 `(N%)` 자동 부기) 후 일괄 저장
4. **텍스트 (`text`)**:
   - `AI 자연어 분석`(`ai_text`): 자유 텍스트 입력 → GAS `analyze_food`(`mode: 'text'`) → 검토 카드 체크/편집 후 일괄 저장
   - `숫자 직접입력`(`manual`): 음식명·탄·단·지·칼로리 직접 입력 및 `탄단지 자동환산`(`C×4 + P×4 + F×9`), 기존 항목 수정·삭제 겸용

### 3.6 백업·복원 및 PWA
- `[설정 > 시트·AI연동]`에서 `{ settings, presets }` JSON 클립보드 복사(실패 시 텍스트 영역 폴백) 및 JSON 붙여넣기 복원
  - 보안상 `api`(GAS URL, API 토큰)와 `logs`는 백업 JSON에 포함하지 않음
- `manifest.json` standalone PWA + `icon-192.png`, `icon-512.png` + `sw.js` (`nutrilog-v1.3.0`) 프리캐시 및 Network-First 오프라인 폴백

### 3.7 가민 TDEE·3모드 목표 읽기 전용 연동 (`v1.3.0`)
- **시트 설정 패널 동기화 (`AL3:AS22`)**:
  - `[설정 > 목표·모드]` 상단 **`시트에서 목표·계수 불러오기`** 수동 버튼으로 `휴식`/`운동`/`최대` 등 목표 모드와 기준 체중·단백질/지방 계수를 읽기 전용으로 불러온다.
  - **`앱 열 때 시트 목표 자동 동기화`** 토글(`nutri_settings_v1.autoSyncTargets`, 기본값 `false`)로 선택적 시작 시 동기화를 지원한다.
  - 기존 로컬 모드명과 일치하는 `modeId`를 보존해 과거 날짜 로그 참조가 깨지지 않는다.
- **상단 대시보드 가민 TDEE 참고 바 (`#tdeeStrip`)**:
  - `'칼로리'` 탭(`A:D`)에서 선택 날짜의 총소모(`TDEE`)·활동소모·`+잉여` 목표 기준을 조회(미존재 시 `'영양'` 탭 `P:Q열` 수식 결과 폴백)하여 모드 칩 바 아래에 슬림 배지로 표시한다.
  - 오늘 날짜의 당일 TDEE는 진행 중 값이므로 **`진행 중`** 배지를 함께 표시한다.
  - 날짜 매칭은 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')` 기준으로 수행해 타임존 밀림을 방지한다.
- **원탭 모드 제안 (자동 전환 금지)**:
  - 1순위 시트 `C열` 지정 모드(`sheet_mode`), 2순위 `TDEE + 가민 비교 잉여`에 가장 가까운 목표 모드(`tdee_match`)를 계산한다.
  - 현재 활성 모드와 다를 때만 **`시트/추천 '모드' 적용`** 원탭 버튼을 노출한다.
- **확인 팝업 열 표기 정비**:
  - `영양 섭취 완료`·`기록 없음` 확인 팝업의 열 표기를 실제 쓰기 열인 **`H~K열`**(`H` 칼로리, `I` 탄, `J` 단, `K` 지)로 일치시켰다.

---

## 4. Out of Scope & Next Backlog

### 완료 및 제외 정리 (`v1.3.0` 기준)
- [x] `garmin` 시트 운동 소모 칼로리(TDEE) & 3모드 목표 읽기 전용 연동 (`v1.3.0` / GAS `v0.9.0` 완료)
- ~~주간/월간 섭취 추이 요약 뷰~~ (`garmin` 시트 대시보드에서 이미 제공되므로 앱 구현 범위에서 제외)

### 명시적 제외 범위 (Out of Scope)
- 다중 사용자 계정/로그인/OAuth
- 별도 외부 DB(Supabase/Firebase 등) 또는 백엔드 서버 구축
- 프레임워크(React/Next.js 등) 및 빌드 파이프라인 도입
- 앱에서 `garmin` 시트 수식 열(`D~G`, `L~O`, `P~R`) 및 우측 인바디/모드표(`T~AS`) 수정 기능

---

## 5. Data Schema & I/O (요약)

- **로컬 저장소 (`localStorage`)**: `nutri_api_v1`, `nutri_logs_v1`, `nutri_settings_v1`, `nutri_presets_v1`
- **GAS 엔드포인트 (`POST text/plain`)**: `ping`, `get_day_status`, `get_targets_and_tdee`, `analyze_food`, `upsert_daily`, `mark_empty`
- **Google Sheets (`garmin` → `'영양'`·`'칼로리'` 탭 · GAS `v0.9.0`)**: `A` 날짜, `B` 요일, `C` 구분(모드명), `D~G` 목표 달성률(수식), `H~K` 실제 섭취(kcal/탄/단/지), `L~O` 모드 목표(수식), `P~R` 가민 TDEE 비교(수식), `T~AS` 인바디·설정 패널(`AL3:AS22`)·목표 변경 이력(`AL24:AS26`) / `'칼로리'` 탭(`A:D`) 읽기 전용
- 상세 스키마는 [docs/architecture.md](architecture.md) 참조

---

## 6. Tech Stack & Constraints

- **Frontend**: Vanilla HTML/CSS/JS 단일 파일(`index.html`), Pretendard Variable `v1.3.9` CDN, `sw.js` 캐시 `nutrilog-v1.3.0`
- **Backend**: Google Apps Script `영양기록 API` (`v0.9.0`, `gas/Code.gs`, 수동 배포)
- **AI Engine**: Google Gemini API `v1beta`, JSON Schema 강제, 폴백 순서:
  1. `gemini-3.5-flash-lite`
  2. `gemini-3.6-flash`
  3. `gemini-4-hydrogen`
- **보안 제약**: `SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY`는 GAS 스크립트 속성에만 저장(코드·문서·Git 하드코딩 금지)
- **기존 문구 보호**: `index.html` 확인 팝업 문구(열 표기 등) 임의 수정 금지 (`v1.3.0`에서 `H~K열` 표기로 정비 완료)

---

## 7. Edge Cases & Error Handling

- **AI 분석 실패/네트워크 끊김**: `analyze_food`, `ping`, `get_day_status`, `get_targets_and_tdee`는 네트워크 오류(`TypeError`/`Failed to fetch`/`Load failed`) 시 1초 대기 후 1회 자동 재시도(총 2회). 타임아웃 120초(`AbortController`). 실패 시 에러 박스에 `숫자 직접 입력으로 전환` 버튼 제공.
- **중복 쓰기 방지**: `upsert_daily`, `mark_empty`는 자동 재시도하지 않음(1회만 전송).
- **사진 초과 선택**: 최대 5장 초과 시 앞의 남은 장수만 추가하고 토스트 안내.
- **계획 항목만 있는 상태에서 완료 클릭**: 실제 섭취 항목이 0건이면 업로드를 차단하고 안내 alert 표시.
- **모드/프리셋 삭제 방어**: 목표 모드는 최소 1개 이상 남도록 제한. 삭제 전 `confirm()` 확인.
- **JSON 응답 이상**: GAS 응답 파싱 실패 시 배포 권한(`모든 사용자`) 및 `/exec` URL 확인 안내.
- **보조 모델 폴백 안내**: `data.fallbackUsed === true` 시 토스트로 사용된 보조 모델명(`data.model`) 알림.

---

## 8. Maintenance & Session Plan

Antigravity 프로젝트 내에서 아래 채팅방 제목 규칙으로 세션을 분리 운영한다.

| 세션 | 역할 | 비고 |
| --- | --- | --- |
| `[Docs]` | 기획·문서·상태 관리 기준 창 (`AGENTS.md`, `docs/*`) | **1개만 Pin 유지** |
| `[UI]` | `index.html` 화면/상호작용 개선 및 버그 수정 | `@docs/PRD.md`, `@docs/status.md` 멘션 시작 |
| `[API]` | GAS `영양기록 API` 연동 스펙, Gemini 프롬프트/폴백, 시트 매핑 작업 | 시트 보호 규칙 필수 점검 |
| `[Ops]` | PWA/Service Worker 캐시 버전, GitHub Pages·GAS 배포 점검 | 배포 후 `docs/status.md` 최신화 |

- **`v1.3.0` 완료 내역**:
  1. `[API]` `gas/Code.gs` `v0.9.0`: 읽기 전용 `get_targets_and_tdee`, `get_day_status` TDEE 확장, `AL3:AS22` 동적 탐색, `'칼로리'` 탭 `Asia/Seoul` 날짜 매칭 및 수동 배포 완료
  2. `[UI]` `index.html` `v1.3.0`: 상단 TDEE 참고 바(`진행 중` 배지 + 원탭 모드 제안), `[설정 > 목표·모드]` 목표 동기화 UI, 확인 팝업 `H~K열` 표기 정비 완료
  3. `[Ops]` `sw.js` `nutrilog-v1.3.0` 상향 및 GitHub Pages·Google Drive·프로젝트 트래커 아카이빙 갱신 완료
