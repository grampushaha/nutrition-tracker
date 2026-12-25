# 영양기록 (NutriLog) 프로젝트 완료보고서 (v1.3.0)

- **프로젝트명**: `nutrilog` / 영양기록 (`NutriLog`)
- **최종 배포 버전 / 일자**: Frontend `v1.3.0` / GAS 백엔드(`영양기록 API`) `v0.9.0` / `2026-12-26`
- **서비스 엔드포인트**:
  - 프로덕션 PWA URL: https://grampushaha.github.io/nutrition-tracker/
  - GitHub 저장소: https://github.com/grampushaha/nutrition-tracker (기능 배포 커밋: `2c23097`)
  - Google Drive 아카이브: https://drive.google.com/drive/folders/1XbOnOBwMMi3HueMU_16-fQ71XnagEBxl
- **기술 스택**: Vanilla HTML/CSS/JS 단일 파일(`index.html`), Pretendard Variable `v1.3.9` CDN, `manifest.json` + `sw.js`(`nutrilog-v1.3.0`), GitHub Pages, Google Apps Script(`gas/Code.gs`), Google Sheets(`garmin` → `'영양'`·`'칼로리'` 탭), Google Gemini API `v1beta`

## 1. Product Overview

- **개발 배경 및 목표**: 개인 1인이 매일 섭취한 칼로리·탄수화물·단백질·지방을 모바일에서 최소 탭으로 기록하고, Google Sheets(`garmin` 스프레드시트 `'영양'` 탭)의 기존 수식·인바디·설정 패널을 손상시키지 않으면서 일일 합계와 가민 TDEE/3모드 목표를 양방향(실제 섭취 쓰기 + 목표/TDEE 읽기 전용)으로 연동한다.
- **타겟 사용자 및 운영 환경**: 개인 1인 전용 모바일 PWA(`display: standalone`, `orientation: portrait`). 빌드 도구(`package.json`, `npm`)나 별도 외부 DB 없이 정적 GitHub Pages + 브라우저 `localStorage` + GAS Web App 구조로 운영 비용 0원을 유지한다.

## 2. Key Features

### `v1.3.0` / GAS `v0.9.0` 구현 핵심 기능 명세
1. **가민 TDEE 참고 바 & 원탭 모드 제안 (`#tdeeStrip`)**: `'칼로리'` 탭(`A:D`)에서 선택 날짜의 총소모(`TDEE`)·활동소모·`+잉여` 목표 기준을 조회(미존재 시 `'영양'` 탭 `P:Q열` 폴백)해 상단 대시보드에 표시한다. 오늘 날짜는 당일 진행 중 값이므로 `진행 중` 배지를 표시하고, 자동 전환 대신 `시트/추천 '모드' 적용` 원탭 버튼으로만 제안한다.
2. **시트 3모드 목표 읽기 전용 동기화 (`AL3:AS22`)**: `[설정 > 목표·모드]`에서 `시트에서 목표·계수 불러오기` 버튼 및 `앱 열 때 시트 목표 자동 동기화` 토글(`autoSyncTargets`, 기본 `false`)을 제공한다. 기존 로컬 모드명 기준으로 `modeId`를 재사용해 과거 로그 연결을 보존한다.
3. **이중 대시보드 분리**: 상단 메인 대시보드(`renderDashboard`)는 실제 섭취(`breakfast`, `lunch`, `dinner`, `snack`)만 집계하고, 최하단 `#virtualDashboard`(`renderVirtualDashboard`)는 `실제 + 계획(plan)`을 이중 진행 바로 시뮬레이션하며 시트 업로드에서 원천 제외한다.
4. **끼니별 카드 관리 & 삭제**: 5개 섹션(`아침`, `점심`, `저녁`, `간식`, `계획`). 접힘 상태(`state.collapsedMeals`)는 메모리 전용이라 앱 재실행 시 기본 접힘이며, 새 항목 추가 시 해당 끼니만 임시 펼침된다. 하루 전체(`btnClearAllMeals`), 끼니별(`data-clear-meal`), 항목별(`data-del-item`, `btnDeleteFood`) 확인 팝업 후 삭제를 지원한다.
5. **4종 입력 경로**:
   - **프리셋 (`preset`)**: 종류(`category`) 필터 칩, 검색, 종류별 묶기, `▲/▼` 순서 이동, 다중 선택 및 개별 배수(`0.5x`, `1x`, `1.5x`, `2x`, 직접 입력 `min=0.1`) 일괄 저장.
   - **음식사진 AI (`food_photo`)**: 최대 5장(`800px` / JPEG `0.72` 압축), 중복 합산 방지 통합 추정, 검토 카드 체크/편집 저장.
   - **성분표 사진 AI (`label_photo`)**: 최대 5장(`1024px` / JPEG `0.75` 압축), 동일 제품 앞·뒷면 1건 병합 / 다수 제품 개별 분리, 카드별 섭취 비율(`50%`, `100%`, `150%`, `200%`, 직접 `%`) 실시간 환산 저장.
   - **텍스트 (`text`)**: `AI 자연어 분석`(`ai_text`) + `숫자 직접입력`(`manual`, `탄단지 자동환산` 포함, 기존 항목 수정/삭제 겸용).
6. **시트 동기화 상태 배지 & 확인 팝업 정비**: `recorded`(`시트 동기화됨`), `no_record`(`기록 없음`), `unrecorded`(`시트 미등록`), `error`(`연결 오류`). `btnCompleteDay`·`btnNoRecord` 확인 팝업 열 표기를 실제 쓰기 열인 `H~K열`로 일치 완료.
7. **백업·복원 및 standalone PWA**: `{ settings, presets }` JSON 복사/붙여넣기 복원(`api`·`logs` 제외), `manifest.json` 및 `sw.js`(`nutrilog-v1.3.0`) 프리캐시/Network-First 오프라인 폴백.

### Out of Scope / 제외 항목
- 주간/월간 섭취 추이 요약 뷰 (`garmin` 시트 대시보드에서 이미 제공되므로 제외)
- 다중 사용자 계정/인증/OAuth, 외부 DB, 프레임워크(React/Vite 등) 도입
- 앱에서 시트 수식 열(`D~G`, `L~O`, `P~R`) 및 우측 보호 영역(`T~AS`)을 수정하는 기능

## 3. System Architecture

- **Frontend**: `index.html`(단일 파일, Vanilla HTML/CSS/JS), `manifest.json`, `sw.js`(`nutrilog-v1.3.0`), `icon-192.png`(192×192 PNG), `icon-512.png`(512×512 PNG) → GitHub Pages 정적 배포
- **Backend (`gas/Code.gs`, `v0.9.0`)**: Google Apps Script Web App (`영양기록 API`). `doGet()` 상태 확인 및 `doPost(e)` 토큰 검증 후 액션 라우팅. 시트 쓰기/조회 액션은 `LockService.getScriptLock()`(15초)으로 동시성 보호하고, AI 분석(`analyze_food`)은 Lock 없이 즉시 실행.
- **Storage**: 브라우저 `localStorage`(`nutri_api_v1`, `nutri_logs_v1`, `nutri_settings_v1`, `nutri_presets_v1`) + Google Sheets `garmin` 스프레드시트(`'영양'` 탭 + `'칼로리'` 탭 읽기 전용)
- **AI Engine**: Google Gemini API `v1beta` (`generateContent`, JSON Schema 강제 출력). 폴백 체인: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen`
- **디렉터리 구성**:
  - `index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `README.md`, `AGENTS.md`
  - `gas/Code.gs` (`영양기록 API` `v0.9.0`)
  - `docs/PRD.md`, `docs/architecture.md`, `docs/status.md`, `docs/Report_영양기록_v1.3.0.md`, `docs/UserManual_영양기록_v1.3.0.md`

## 4. User Workflow

1. 앱 진입 시 `renderAll()`이 오늘 로컬 기록을 즉시 렌더링하고, `fetchSheetStatus()`가 `get_day_status`를 호출해 시트 배지와 `#tdeeStrip`을 갱신한다. (`autoSyncTargets`가 켜져 있으면 `syncTargetsFromSheet(true)`를 백그라운드 실행.)
2. 날짜 바(`< / >`, `dateInput`)로 날짜를 이동하거나 상단 모드 칩·원탭 추천 버튼(`btnApplyRecommendedMode`)으로 해당 날짜 목표 모드를 전환한다.
3. 끼니별 `+ 추가` 버튼으로 모달(`foodModal`)을 열어 4종 입력 경로 중 하나를 통해 항목을 추가하고, 저장 직후 펼쳐진 끼니 카드에서 결과를 확인한다.
4. 최하단 `#virtualDashboard`로 계획(`plan`) 포함 예상 달성률을 점검한다.
5. 하루 마감 시 하단 `영양 섭취 완료`(`upsert_daily`)로 실제 섭취(`plan` 제외) 합계를 `'영양'` 탭 `C열`·`H~K열`에 기록하거나, 기록하지 않는 날은 `기록 없음`(`mark_empty`)으로 공란 처리한다.

## 5. Data Workflow

### 클라이언트 ↔ GAS 통신 프로토콜
- **요청**: `POST` (`redirect: 'follow'`, `Content-Type: text/plain;charset=utf-8`), 본문 `{ token, action, payload }`, 타임아웃 `120000ms` (`AbortController`).
- **재시도 정책**: `['analyze_food', 'ping', 'get_day_status', 'get_targets_and_tdee']`는 네트워크 오류 시 1초 대기 후 최대 2회 시도. 쓰기 액션(`upsert_daily`, `mark_empty`)은 중복 쓰기 방지를 위해 1회만 전송.

| `action` | 권한 | 주요 `payload` | 주요 응답 `data` |
| --- | --- | --- | --- |
| `ping` | 읽기 | `{}` | `connected`, `version` (`'0.9.0'`), `sheetName`, `headerRow`, `dateRowCount`, `geminiConfigured`, `geminiModel`, `geminiFallbackModels` |
| `get_day_status` | 읽기 | `{ date }` | `exists`, `status`, `row`, `modeName`, `values`, `tdee`, `recommendedModeName`, `recommendReason` |
| `get_targets_and_tdee` | 읽기 | `{ date? }` | `date`, `targets`(`weightKg`, `proteinPerKg`, `fatPerKg`, `offsetKcal`, `surplusKcal`, `modes[]`), `tdee`, `sheetModeName`, `recommendedModeName`, `recommendReason` |
| `analyze_food` | 외부 AI | `{ mode, text, images? }` | `items[]`, `model`, `fallbackUsed` |
| `upsert_daily` | 쓰기 | `{ date, modeName, kcal, carbs, protein, fat }` | `row`, `actionTaken`, `modeName`, `values`, `syncedAt` |
| `mark_empty` | 쓰기 | `{ date }` | `row`, `actionTaken`, `syncedAt` |

### `localStorage` 스키마 (하위 호환 유지)
- `nutri_api_v1`: `{ gasUrl, apiToken }`
- `nutri_logs_v1`: `{ [YYYY-MM-DD]: { modeId, items: [{ id, mealType, name, kcal, carbs, protein, fat, inputMethod, createdAt }] } }`
- `nutri_settings_v1`: `{ weightKg, proteinPerKg, fatPerKg, activeModeId, autoSyncTargets?, modes: [{ id, name, targetKcal, carbsG, proteinG, fatG }] }`
- `nutri_presets_v1`: `[{ id, name, category, unitLabel, kcal, carbs, protein, fat }]`

### Google Sheets 스키마 (`garmin` → `'영양'`·`'칼로리'` 탭)
- `'영양'` 탭:
  - `A`(1) 날짜(`yyyy-mm-dd`), `B`(2) 요일, `C`(3) 구분(모드명: 쓰기·초기화 허용)
  - `D~G`(4~7) 목표 달성률(%) [수식 보호]
  - `H~K`(8~11) 실제 섭취 [kcal, 탄, 단, 지] [쓰기·초기화 허용]
  - `L~O`(12~15) 모드 목표 [수식 보호]
  - `P~R`(16~18) 가민 TDEE 비교 [수식 보호 · 읽기 폴백 참조]
  - `S`(19) 구분 공백, `T~AS`(20~45) 인바디 + 설정 패널(`AL3:AS22`, 읽기 전용) + 목표 변경 이력(`AL24:AS26`)
  - 보호 규칙: `ensureDateRow_()`는 전체 행 삽입(`insertRow`) 대신 `sheet.getRange(newRow, 1, 1, 18).insertCells(SpreadsheetApp.Dimension.ROWS)`로 `A~R`열만 삽입. `MANUAL_CLEAR_COLS = [3, 8, 9, 10, 11]`.
- `'칼로리'` 탭 (읽기 전용): `A` 날짜, `B` 총칼로리(TDEE), `C` 활동칼로리, `D` 기초대사.
- 날짜 매칭 규칙: `normalizeDateCell_()`가 `Date` 객체를 반드시 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')`로 변환해 비교.

## 6. Feature Guide

- **GAS `CONFIG` 주요 파라미터 (`gas/Code.gs`)**:
  - `SHEET_NAME: '영양'`, `CALORIES_SHEET_NAME: '칼로리'`, `SETTINGS_PANEL_RANGE: 'AL3:AS22'`, `TIMEZONE: 'Asia/Seoul'`
  - `DATE_COL: 1`, `MODE_COL: 3`, `ACTUAL_START_COL: 8`, `ACTUAL_NUM_COLS: 4`, `TDEE_COL: 16`, `TDEE_TARGET_COL: 17`, `TABLE_NUM_COLS: 18`
  - `MANUAL_CLEAR_COLS: [3, 8, 9, 10, 11]`, `DEFAULT_SURPLUS_KCAL: 400`
  - `GEMINI_MODEL_DEFAULT: 'gemini-3.5-flash-lite'`, `GEMINI_FALLBACK_DEFAULT: ['gemini-3.6-flash', 'gemini-4-hydrogen']`, `MAX_FOOD_IMAGES: 5`, `MAX_LABEL_IMAGES: 5`
- **목표 모드 자동 계산 공식 (`calcMacrosByWeight`)**:
  - 단백질 `round1(weightKg * proteinPerKg)`, 지방 `round1(weightKg * fatPerKg)`, 탄수화물 `max(0, round1((kcal - (proteinG * 4 + fatG * 9)) / 4))`. 단·지 칼로리 초과 시 탄수화물 `0g` 고정 및 `#modeWarnBanner` 표시.
- **이미지 압축 파라미터 (`compressImageFile`)**: `food_photo` `(800, 0.72)`, `label_photo` `(1024, 0.75)`.
- **성분표 섭취 비율 프리셋**: `[50, 100, 150, 200]`% + 직접 `%` 입력 (`min="5"`, `step="5"`).
- **프리셋 배수**: `[0.5, 1, 1.5, 2]`x + 직접 입력 (`min="0.1"`, `step="0.1"`).
- **동적 라벨 탐색 (`readTargetsFromPanel_`)**: `'단백질 계수'`, `'지방 계수'`, `'보정 kcal'`, `'가민 비교 잉여'` 문자열 우측 셀과 `'모드명'` 헤더 아래 행을 탐색해 `적용 단/지` 우선(빈칸 시 `계산 단/지` 폴백)으로 읽음.

## 7. Operation Guide

- **로컬 실행**: `python3 -m http.server 8000` 후 `http://localhost:8000` 접속.
- **프론트엔드 배포**: `main` 브랜치 푸시 시 GitHub Pages 자동 배포. 버전 변경 시 `index.html`의 `.ver-tag`와 `sw.js`의 `CACHE_NAME`을 함께 상향.
- **GAS 백엔드 배포**: `gas/Code.gs` 내용을 Apps Script 에디터에 저장 → `testSetupCheck()` 실행 확인 → `배포 > 배포 관리 > 수정(연필) > 버전: 새 버전 > 배포` (`exec` URL 유지).
- **GAS 스크립트 속성 (시크릿 — 코드/문서/Git 하드코딩 절대 금지)**:
  - 필수: `SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY`
  - 선택: `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`
- **정기 점검**: `testSetupCheck()`(시트 연결·`AL3:AS22` 모드 수·`'칼로리'` 탭·키 등록), `testGeminiCheck()`(AI 폴백 동작), 앱 `[설정 > 시트·AI연동]` 연결 테스트.

## 8. Troubleshooting

| 증상 | 원인 | 조치 |
| --- | --- | --- |
| 앱에 구버전이 계속 표시됨 | Service Worker 캐시 잔존 | 앱 완전 종료 후 재실행하거나 `sw.js` `CACHE_NAME`과 `index.html` `.ver-tag` 일치 여부 확인 후 재배포 |
| `시트 목표 동기화 실패` / 모드 미발견 | GAS가 `v0.9.0`으로 새 버전 배포되지 않음 | Apps Script 에디터에서 `testSetupCheck()` 확인 후 `배포 관리 > 수정 > 새 버전` 배포 |
| `'칼로리'` 탭 날짜가 하루 밀림 | `Date` 객체 UTC 직렬화 | `normalizeDateCell_()`의 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')` 경유 여부 확인 |
| `GAS 응답이 JSON이 아닙니다` | 웹앱 배포 권한 또는 `/exec` URL 오류 | 배포 권한(`모든 사용자`) 및 `/exec` 주소 확인 |
| AI 모델 호출 실패(`429`/`503`/`404`) | 주 모델 한도 초과·일시 장애 | 자동 폴백(`gemini-3.6-flash` → `gemini-4-hydrogen`) 확인, 전부 실패 시 `숫자 직접 입력으로 전환` 사용 |
| 오늘 날짜 TDEE가 실제보다 낮음 | 당일 가민 소모량 집계 진행 중 | 앱의 `진행 중` 배지 확인 후 밤/익일 최종 수치에서 원탭 적용 버튼 활용 |
| `계획` 항목만 있어 업로드 차단 | `plan`은 가상 시뮬레이션 전용 | 실제 먹은 항목을 아침·점심·저녁·간식으로 옮기거나 추가 후 `영양 섭취 완료` 실행 |
