# 영양기록 (NutriLog) 프로젝트 완료보고서 (v1.3.2)

- **프로젝트명**: `nutrilog` / 영양기록 (`NutriLog`)
- **최종 배포 버전 / 일자**: Frontend `v1.3.2` / GAS 백엔드(`영양기록 API`) `v0.9.0` / `2026-12-30`
- **서비스 엔드포인트**:
  - 프로덕션 PWA URL: https://grampushaha.github.io/nutrition-tracker/
  - GitHub 저장소: https://github.com/grampushaha/nutrition-tracker (최신 기능 배포 커밋: `36e16a5`)
  - Google Drive 아카이브: https://drive.google.com/drive/folders/1XbOnOBwMMi3HueMU_16-fQ71XnagEBxl (`VC001_nutrilog___mealtracker`)
- **기술 스택**: Vanilla HTML/CSS/JS 단일 파일(`index.html`), Pretendard Variable `v1.3.9` CDN, `manifest.json` + `sw.js`(`nutrilog-v1.3.2`), GitHub Pages, Google Apps Script(`gas/Code.gs`), Google Sheets(`garmin` → `'영양'`·`'칼로리'` 탭), Google Gemini API `v1beta`

## 1. Product Overview

- **개발 배경 및 목표**: 개인 1인이 매일 섭취한 칼로리·탄수화물·단백질·지방을 모바일에서 최소 탭으로 기록하고, Google Sheets(`garmin` 스프레드시트 `'영양'` 탭)의 기존 수식·인바디·설정 패널을 손상시키지 않으면서 일일 합계와 가민 TDEE/3모드 목표를 연동한다.
- **`v1.3.1 ~ v1.3.2` 개선 배경**:
  - 360px 모바일 화면에서 상단 모드 알약이 잘리고 가로 스크롤이 생기는 문제를 `A-3` 균등 3열 캡슐 + 고스트 연필 아이콘으로 해결.
  - `계획` 카드와 실제 섭취 4끼의 경계를 `B-2` 실선 구분선 + 반투명 초안 카드로 명확화.
  - 이미 기록된 음식(AI/직접입력/프리셋)의 양을 뒤늦게 바꿀 때 수치를 수동 계산하지 않도록 `음식 기록 수정` 모달에 실시간 **섭취 배수 조절** 기능을 추가.

## 2. Key Features

### `v1.3.2` / GAS `v0.9.0` 구현 핵심 기능 명세
1. **상단 목표 모드 바 (`A-3`, `v1.3.1`)**: `.mode-scroll`의 가로 스크롤을 제거하고 모드 수 기준 균등 그리드(`repeat(cols, minmax(0, 1fr))`, 최대 3열)로 배치. 알약 내 칼로리 표기(`.chip-kcal`)를 제거해 모드명만 노출하고, `#btnQuickModeEdit`를 고스트 연필 아이콘 버튼(`34×34px`, `aria-label="목표 모드 편집"`)으로 교체.
2. **`계획` 영역 시각적 분리 (`B-2`, `v1.3.1`)**: `간식`과 `계획` 사이에 실선 구분선 + `가상 계획 / 시트 미반영` 헤더(`.plan-section-divider`)를 삽입하고, `.meal-card.is-plan`을 반투명(`rgba(255,255,255,0.48)`, `opacity: 0.78`)·점선 테두리·연한 쿨그레이 아이콘(`#E8ECEF`/`#546A80`)으로 유지.
3. **`음식 기록 수정` 모달 섭취 배수 조절 (`v1.3.2`)**: `#manualForm` 내 `#editMultBox`(`0.5x`, `1x`, `1.5x`, `2x`, 직접 입력 `#mMultInput` `step="any" min="0.1"`) 추가. `deriveEditBase()`·`applyEditMultiplier()`로 음식명 `(Nx)` 부착/제거 및 `kcal`/`carbs`/`protein`/`fat` 실시간 환산. 수동 편집 시 현재 배수 기준으로 원본(`base*`)값을 동기화하며 `nutri_logs_v1` 기존 항목과 100% 하위 호환.
4. **가민 TDEE 참고 바 & 원탭 모드 제안 (`#tdeeStrip`, `v1.3.0`)**: `'칼로리'` 탭(`A:D`)에서 선택 날짜의 TDEE·활동소모·`+잉여` 목표 기준을 조회(미존재 시 `'영양'` 탭 `P:Q` 폴백). 오늘 날짜는 `진행 중` 배지를 표시하고 자동 전환 없이 원탭 제안 버튼(`#btnApplyRecommendedMode`)으로만 안내.
5. **시트 3모드 목표 읽기 전용 동기화 (`AL3:AS22`, `v1.3.0`)**: `[설정 > 목표·모드]`에서 수동 불러오기 버튼(`#btnSyncTargetsFromSheet`) 및 앱 실행 시 자동 동기화 체크박스(`#chkAutoSyncTargets`, 기본 `false`).
6. **이중 대시보드 & 끼니 카드 관리**: 상단 메인 대시보드(실제 섭취 전용) vs 하단 `#virtualDashboard`(실제+계획 합산, 시트 업로드 제외). 접힘 상태(`state.collapsedMeals`)는 메모리 전용으로 앱 재실행 시 기본 접힘 유지.
7. **4종 입력 경로**: 프리셋(종류·묶기·순서 이동·다중 선택·개별 배수·원본 `1x`/`mult` 저장), 음식사진 AI(최대 5장 `800px`/JPEG `0.72`), 성분표 사진 AI(최대 5장 `1024px`/JPEG `0.75` 및 `%` 비율 환산), 텍스트(AI 자연어 + 숫자 직접입력·자동환산).
8. **백업·복원·PWA·확인 팝업**: `{ settings, presets }` JSON 복사/복원(`api`·`logs` 제외), `manifest.json` + `sw.js`(`nutrilog-v1.3.2`), 확인 팝업 `H~K열` 표기 일치 완료.

### Out of Scope / 제외 항목
- 주간/월간 섭취 추이 요약 뷰 (`garmin` 시트 대시보드에서 이미 제공되므로 제외)
- 다중 사용자 계정/인증, 외부 DB, 프레임워크(React/Vite 등) 도입
- 앱에서 시트 수식 열(`D~G`, `L~O`, `P~R`) 및 보호 영역(`T~AS`)을 수정하는 기능

## 3. System Architecture

- **Frontend**: `index.html`(단일 파일 Vanilla HTML/CSS/JS), `manifest.json`, `sw.js`(`nutrilog-v1.3.2`), `icon-192.png`, `icon-512.png` → GitHub Pages 정적 배포
- **Backend (`gas/Code.gs`, `v0.9.0`)**: Google Apps Script Web App (`영양기록 API`). `v1.3.1`~`v1.3.2`는 프론트엔드 전용 변경으로 `gas/Code.gs` 수정 및 재배포 없음.
- **Storage**: 브라우저 `localStorage`(`nutri_api_v1`, `nutri_logs_v1`, `nutri_settings_v1`, `nutri_presets_v1`) + Google Sheets `garmin`(`'영양'` 탭 + `'칼로리'` 탭 읽기 전용)
- **AI Engine**: Google Gemini API `v1beta` (JSON Schema 강제, 폴백: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen`)
- **디렉터리 구성**:
  - `index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `README.md`, `AGENTS.md`
  - `gas/Code.gs` (`v0.9.0`)
  - `docs/`: `PRD.md`, `architecture.md`, `status.md`, `Report_영양기록_v1.3.0.md`, `UserManual_영양기록_v1.3.0.md`, `Report_영양기록_v1.3.2.md`, `UserManual_영양기록_v1.3.2.md`

## 4. User Workflow

1. 앱 진입 시 오늘 로컬 기록 렌더링(`renderAll()`) 후 `get_day_status` 호출로 시트 배지·`#tdeeStrip` 갱신(`autoSyncTargets` 활성 시 `syncTargetsFromSheet(true)` 백그라운드 실행).
2. 상단 `A-3` 균등 캡슐 바에서 모드명(`휴식(+근)` / `유산소1` / `유산소2` 등)을 탭해 전환하거나 연필 아이콘으로 설정 편집 진입.
3. 끼니별 `+ 추가` 버튼으로 4종 입력 경로를 통해 기록 추가. 이미 저장된 항목을 탭해 `음식 기록 수정` 모달을 열면 `섭취 배수`(`0.5x~2x`/직접 입력)로 즉시 배수 조정 후 `수정 저장`.
4. `B-2` 실선 구분선 아래 `계획` 카드와 `#virtualDashboard`에서 가상 시뮬레이션 합계를 확인.
5. 하루 마감 시 하단 `영양 섭취 완료`(`upsert_daily`, `C열`·`H~K열`) 또는 `기록 없음`(`mark_empty`) 실행.

## 5. Data Workflow

### 클라이언트 ↔ GAS 통신 프로토콜 (`POST text/plain;charset=utf-8`, 120s timeout)
| `action` | 재시도 | 권한 | 비고 |
| --- | :---: | :---: | --- |
| `ping` | 최대 2회 | 읽기 | 연결/버전(`0.9.0`)/Gemini 모델 확인 |
| `get_day_status` | 최대 2회 | 읽기 | 기존 필드 + `tdee`, `recommendedModeName`, `recommendReason` |
| `get_targets_and_tdee` | 최대 2회 | 읽기 | `AL3:AS22` 목표 모드/계수 + `'칼로리'` 탭 TDEE 조회 |
| `analyze_food` | 최대 2회 | 외부 AI | `food_photo` / `label_photo` / `text` |
| `upsert_daily` | 1회 | 쓰기 | `'영양'` 탭 `C열` + `H~K열` 기록 (`plan` 제외) |
| `mark_empty` | 1회 | 쓰기 | `A열` 유지 + `H~K열` 공란 처리 |

### `localStorage` 스키마 (하위 호환 100%)
- `nutri_api_v1`: `{ gasUrl, apiToken }`
- `nutri_logs_v1`: `{ [YYYY-MM-DD]: { modeId, items: FoodItem[] } }`
  - `FoodItem`: `{ id, mealType, name, kcal, carbs, protein, fat, inputMethod, createdAt, baseName?, baseKcal?, baseCarbs?, baseProtein?, baseFat?, mult? }` *(선택 필드로 기존 로그 완전 호환)*
- `nutri_settings_v1`: `{ weightKg, proteinPerKg, fatPerKg, activeModeId, autoSyncTargets?, modes: Mode[] }`
- `nutri_presets_v1`: `[{ id, name, category, unitLabel, kcal, carbs, protein, fat }]`

### Google Sheets 스키마 (`garmin` → `'영양'`·`'칼로리'` 탭)
- `'영양'` 탭: `A` 날짜, `B` 요일, `C` 구분(모드명), `D~G` 달성률(수식 보호), `H~K` 실제 섭취(쓰기·초기화 허용), `L~O` 모드 목표(수식 보호), `P~R` 가민 TDEE 비교(수식 보호·읽기 폴백), `T~AS` 인바디·설정 패널(`AL3:AS22` 읽기 전용)·변경 이력(`AL24:AS26`).
- 보호 규칙: `ensureDateRow_()`는 `A~R` 18열 셀 단위 삽입(`insertCells`), `MANUAL_CLEAR_COLS = [3, 8, 9, 10, 11]`, 날짜 매칭은 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')`.

## 6. Feature Guide

- **`deriveEditBase(item)` 역산 우선순위 (`index.html`)**:
  1. 항목에 유효한 `mult`와 `baseName`/`baseKcal`이 이미 저장된 경우 그대로 복원.
  2. 레거시 항목명이 ` (Nx)`로 끝나는 경우 `mult`를 추출하고, `inputMethod === 'preset'`이면서 `state.presets`에 이름·반올림 kcal이 일치하면 프리셋 원본 `1x` 수치 사용, 아니면 `kcal`/`macro ÷ mult`로 역산.
  3. 일반 항목(`생맥주 500cc`, `김피탕 0.5인분` 등)은 `mult = 1`, 현재 수치를 `1x` 기준으로 설정.
- **`applyEditMultiplier(rawMult, syncInput)`**: `mult = Math.max(0.1, round2(Number(rawMult) || 1))`로 클램프하고, `1x`일 때는 접미사를 제거하며 `1x` 이외일 때는 `${baseName} (${mult}x)` 형식으로 표시.
- **수동 입력 동기화**: `#mName` 입력 시 현재 `(Nx)` 접미사를 제거해 `baseName`을 갱신하고, `#mCarbs`/`#mProtein`/`#mFat`/`#mKcal` 입력 및 `#btnCalcKcalFromMacros` 실행 시 현재 `mult`로 나눈 값을 `base*`에 반영.
- **`renderModeChips()` (`A-3`)**: `cols = Math.min(Math.max(modes.length, 1), 3)`로 그리드 열 수를 자동 조정해 모드 1~3개에서 짤림 없이 균등 분할.
- **GAS `CONFIG` / 이미지 압축 / 비율 프리셋**: `SETTINGS_PANEL_RANGE: 'AL3:AS22'`, `food_photo (800, 0.72)`, `label_photo (1024, 0.75)`, 성분표 비율 `[50, 100, 150, 200]`%, 프리셋·수정 배수 `[0.5, 1, 1.5, 2]`x.

## 7. Operation Guide

- **로컬 실행**: `python3 -m http.server 8000` 후 `http://localhost:8000` 접속.
- **프론트엔드 배포**: `main` 브랜치 푸시 시 GitHub Pages 자동 배포. 버전 상향 시 `index.html` `.ver-tag`와 `sw.js` `CACHE_NAME`을 함께 올림.
- **GAS 백엔드 배포**: `gas/Code.gs` 변경 시에만 Apps Script 에디터에서 저장 → `testSetupCheck()` → `배포 관리 > 수정 > 새 버전 > 배포` (`exec` URL 유지). `v1.3.1`~`v1.3.2`는 변경 없음.
- **시크릿 관리 (GAS 스크립트 속성 전용)**: 필수 `SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY` / 선택 `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`.
- **검증 이력**: `node --check`(추출 JS·`sw.js`), DOM ID 정합성(`[]`), `deriveEditBase`/`applyEditMultiplier` 단위 테스트 통과(일반 항목 `2x → 재오픈 → 1.5x → 1x` 및 레거시 프리셋 `바나나 (1.5x) → 2x`).

## 8. Troubleshooting

| 증상 | 원인 | 조치 |
| --- | --- | --- |
| 앱에 구버전(`v1.3.0`/`v1.3.1`)이 보임 | Service Worker 캐시 잔존 | 앱 완전 종료 후 재실행하거나 새로고침하여 `nutrilog-v1.3.2` 적용 |
| 소수 배수(예: `0.75`, `1.25`) 저장 시 브라우저 오류 | 구형 `step` 제약 | `#mMultInput`에 `step="any"` 적용되어 있으므로 정상 저장됨(`min="0.1"`) |
| 레거시 `(Nx)` 항목의 `1x` 수치가 1kcal 차이 남 | 반올림 후 저장된 이전 기록 역산 오차 | 수정 모달에서 수치 직접 보정 후 `수정 저장`하면 이후 `base*`에 원본값이 정확히 고정됨 |
| `시트 목표 동기화 실패` | GAS `v0.9.0` 미배포 또는 URL/토큰 불일치 | `[설정 > 시트·AI연동]` 연결 테스트 및 Apps Script `v0.9.0` 배포 상태 확인 |
| 오늘 날짜 TDEE가 낮게 보임 | 당일 가민 소모량 집계 진행 중 | `진행 중` 배지 확인 후 밤/익일 최종 수치에서 원탭 제안 버튼 활용 |
| `계획` 항목만 있어 업로드 차단 | `plan`은 가상 시뮬레이션 전용 | 실제 섭취한 항목을 아침·점심·저녁·간식으로 옮기거나 추가 후 `영양 섭취 완료` 실행 |
