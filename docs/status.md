# Project Status & Changelog — 영양기록 (NutriLog)

- **현재 버전**: 프론트엔드 `v1.4.0` / GAS 백엔드(`영양기록 API`) `v0.9.0`
- **현재 루틴 단계**: 5단계 (`v1.4.0` 항목별 계획 전환 및 프리셋 순서 변경 모드 구현·검증 완료, 커밋·배포 대기)
- **최종 업데이트 일자**: 2027-01-01

---

## 운영 환경 요약

- **앱 배포 URL**: https://grampushaha.github.io/nutrition-tracker/
- **GitHub 저장소**: https://github.com/grampushaha/nutrition-tracker
- **SW 캐시 버전**: `nutrilog-v1.4.0` ([sw.js](../sw.js))
- **백엔드 배포**: Google Apps Script `영양기록 API` (`v0.9.0`, `testSetupCheck()` 검증 및 수동 새 버전 배포 완료)
- **GitHub 최신 커밋**: `36e16a5` (`main`, GitHub Pages 자동 배포 반영 완료)
- **연동 시트**: `garmin` 스프레드시트 → `'영양'` 탭 (`H~K열` 실제 섭취, `D~G`/`L~O`/`P~R` 수식 보호, `T~AS`·`'칼로리'` 탭 읽기 전용)
- **AI 엔진**: Google Gemini API `v1beta` (폴백: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen`)

---

## 완료된 작업 (Done)

### 기존 운영 구현 이력 (Git + 확정 스펙 기준)
- [x] `2026-12-19`: 초기 저장소 생성 및 `index.html`, `manifest.json` 최초 구성 (`51c7038`, `a9b6943`, `c3fb1dd`)
- [x] `2026-12-20 ~ 2026-12-22`: 단일 파일 `index.html` 기능 고도화
  - 모바일 네이티브 스타일 라이트 UI, 한국어 날짜 바, 시트 동기화 상태 배지 4종
  - 체중·단백질/지방 계수 기반 목표 모드 자동 계산 및 CRUD
  - 이중 대시보드 구현 (상단 실제 섭취 전용 / 최하단 `#virtualDashboard` 실제+계획 가상 합산, 시트 업로드 제외)
  - 끼니별 카드 기본 접힘(새 항목 추가 시 해당 끼니만 임시 펼침) 및 하루 전체·끼니별·항목별 삭제
  - 4종 입력 완성: 프리셋(종류 분류·묶기·순서 이동·다중 선택·개별 배수), 음식사진 AI(최대 5장 `800px`/JPEG `0.72` 통합 추정), 성분표 사진 AI(최대 5장 `1024px`/JPEG `0.75` 병합·분리 및 카드별 `%` 비율 환산), 텍스트(AI 자연어 + 숫자 직접입력·자동환산)
  - 설정·프리셋 JSON 백업/복원
- [x] `2026-12-22`: standalone PWA 지원 및 `NutriLog` 아이콘·Service Worker(`nutrilog-v1.2.7`) 추가 (`d4e4d75`)
- [x] GAS `영양기록 API` `v0.8.7` 반영: `garmin` `'영양'` 탭 `H~K열` 기록, 수식 보호(`D~G`, `L~O`, `P~R`), `A~R` 18열 셀 단위 삽입(`insertCells`), 초기화 허용 열 `[3, 8, 9, 10, 11]` 적용

### Antigravity 이관 (`2026-12-24`)
- [x] GitHub 저장소(`nutrition-tracker`) 로컬 루트 클론 및 실제 코드 점검 (`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `README.md`)
- [x] 프로젝트 기준 문서 4종 작성: `AGENTS.md`, `docs/PRD.md`, `docs/architecture.md`, `docs/status.md` (`02b4222` 커밋·푸시 완료)
- [x] GAS 백엔드 `v0.8.7` 소스 파일(`gas/Code.gs`) Git 저장소 편입 및 관련 문서(`AGENTS.md`, `docs/architecture.md`, `docs/status.md`) 최신화 (`cdf8c65`)

### `v1.3.0` 가민 TDEE·3모드 목표 연동 고도화 (`2026-12-26`)
- [x] `gas/Code.gs` (`v0.9.0`): 읽기 전용 `get_targets_and_tdee` action 추가, `get_day_status` TDEE/추천 모드 확장, `AL3:AS22` 동적 라벨 탐색, `'칼로리'` 탭 `Asia/Seoul` 타임존 정규화 날짜 매칭(미존재 시 `'영양'` `P:Q` 폴백), `testSetupCheck()` 보강
- [x] `index.html` (`v1.3.0`): 상단 대시보드 가민 TDEE 참고 바(`진행 중` 배지 + 원탭 모드 적용 버튼), `[설정 > 목표·모드]` 수동 동기화 버튼 및 `앱 열 때 자동 동기화` 토글(`autoSyncTargets`, 기본 `false`), `confirm()` 구버전 열 표기(`J~M열`) → `H~K열` 수정
- [x] `sw.js`: `CACHE_NAME`을 `nutrilog-v1.3.0`으로 상향
- [x] `AGENTS.md`, `docs/architecture.md`, `docs/status.md` 최신화
- [x] GAS `v0.9.0` Apps Script `testSetupCheck()` 검증(날짜 행 50건, `AL3:AS22` 3모드, `'칼로리'` 탭 `2026-12-25`) 및 수동 새 버전 배포 완료
- [x] `v1.3.0` / GAS `v0.9.0` GitHub 커밋·푸시 (`2c23097`) 및 실기기 정상 동작 확인 완료
- [x] `v1.3.0` 완료보고서(`Report_영양기록_v1.3.0.md`), 앱 사용 매뉴얼(`UserManual_영양기록_v1.3.0.md`), `PRD.md` 최신화 및 Google Drive(`03_DEV_AI/projects/nutrilog/`)·프로젝트 트래커(`VC-001`) 전체 아카이빙 업데이트 완료 (`eb03406`)

### `v1.3.1` UI 소폭 보완 (`2026-12-30`)
- [x] `index.html` (`v1.3.1`): 상단 모드 바 **A-3**(슬림 보더 캡슐, 모드명만 표시·칼로리 제거, 3등분 고정으로 짤림/스크롤 제거, `편집` 텍스트 → 고스트 연필 아이콘 버튼) 적용
- [x] `index.html` (`v1.3.1`): `계획` 섹션 **B-2**(실선 구분선 + `가상 계획 / 시트 미반영` 헤더, 반투명 초안 카드 `opacity: 0.78`, 연한 아이콘 유지) 적용
- [x] `sw.js`: `CACHE_NAME`을 `nutrilog-v1.3.1`으로 상향 (`gas/Code.gs` `v0.9.0` 변경 없음)

### `v1.3.2` 음식 수정 모달 배수 조절 (`2026-12-30`)
- [x] `index.html` (`v1.3.2`): `음식 기록 수정` 모달에 섭취 배수 조절(`0.5x`, `1x`, `1.5x`, `2x`, 직접 입력 `step="any" min="0.1"`) 추가, 음식명 `(Nx)`·칼로리·탄단지 실시간 연동, 신규/레거시 `nutri_logs_v1` 100% 하위 호환 (`base*`/`mult` 선택 필드) 및 프리셋 추가 시 원본 `1x` 값 함께 저장
- [x] `sw.js`: `CACHE_NAME`을 `nutrilog-v1.3.2`로 상향 (`gas/Code.gs` `v0.9.0` 변경 없음)
- [x] `v1.3.1` (`213c847`) 및 `v1.3.2` (`36e16a5`) GitHub 커밋·푸시 배포 완료
- [x] `v1.3.2` 완료보고서(`Report_영양기록_v1.3.2.md`), 앱 사용 매뉴얼(`UserManual_영양기록_v1.3.2.md`), `PRD.md` 최신화 및 Google Drive(`VC001_nutrilog___mealtracker`)·프로젝트 트래커(`VC-001` 마스터 + `VC001_nutrilog` 이력 탭) 누적 아카이빙 완료

### `v1.4.0` 항목별 계획 전환 및 프리셋 순서 변경 모드 (`2027-01-01`)
- [x] `index.html` (`v1.4.0`): 별도 `계획` 카드 제거 및 4끼니(`아침/점심/저녁/간식`) 통합, `FoodItem.isPlan` 필드 추가 및 레거시 `mealType === 'plan'` → `{ mealType: 'snack', isPlan: true }` 자동 마이그레이션
- [x] `index.html` (`v1.4.0`): 항목별 `계획`/`섭취` 1버튼 원탭 전환(점선 초안 스타일 + `계획` 배지, 상단 실제 대시보드·시트 업로드 제외 ↔ 즉시 반영), 끼니 헤더 `(+계획 N kcal)` 병기, `#foodModal` 4끼니 정리 및 `섭취 / 계획` 토글 추가
- [x] `index.html` (`v1.4.0`): `[설정 > 프리셋]` `순서 변경` 모드 추가(기본 모드 `▲/▼` 숨김, `순서 변경` 시 종류별 그룹 헤더 `▲/▼` + 그룹 내 항목 `▲/▼` 이동 및 `nutri_presets_v1` 즉시 저장)
- [x] `sw.js`: `CACHE_NAME`을 `nutrilog-v1.4.0`으로 상향 (`gas/Code.gs` `v0.9.0` 변경 없음)
- [x] 검증 완료: `node --check`(추출 JS·`sw.js`), DOM ID 정합성(148개), 레거시 `mealType: 'plan'` 마이그레이션 및 프리셋 그룹/항목 이동 단위 테스트 통과

---

## 진행 중인 작업 (In Progress)

- [ ] 없음 (`v1.3.2` 배포·아카이빙·트래커 반영 완료)

---

## 차기 예정 작업 (Next Up)

- [ ] 없음 (`v1.3.2` 아카이빙 문서 Git 커밋·푸시 및 트래커 반영 완료, PDF 변환 미진행)

---

## 제외 / 보류 항목

- ~~주간/월간 섭취 추이 요약 뷰~~ (시트 대시보드에서 이미 제공되므로 앱 구현 제외)

---

## 의사결정 기록 (Architecture Decision Records)

- **단일 파일 Vanilla PWA (`index.html`) 유지**: 1인 개인 생산성 앱으로 빌드·번들 오버헤드를 없애고 GitHub Pages 배포 단순성을 최우선한다.
- **`localStorage` + Google Sheets 이중 저장**: 상세 끼니/항목/프리셋은 로컬에서 즉시 반응하고, 일일 합계만 시트에 기록해 속도와 영구 보관을 동시에 확보한다.
- **가상 계획(`plan`) 분리**: 시트 오염을 막기 위해 `plan` 항목은 상단 대시보드 및 `upsert_daily`에서 원천 제외하고 `#virtualDashboard`에서만 합산한다.
- **Google Sheets `A~R` 셀 단위 삽입(`insertCells`)**: 우측 `T~AS` 인바디·모드 설정표의 행 밀림을 방지하기 위해 `insertRow`를 전면 금지하고 초기화 열도 `[3, 8, 9, 10, 11]`로 제한한다.
- **Gemini `v1beta` 3단계 모델 폴백**: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen` 순으로 JSON Schema 강제 출력을 호출해 안정성과 비용을 균형 있게 유지한다.
- **`POST text/plain` + GAS 수동 배포**: 브라우저 CORS 프리플라이트를 회피하고, 시크릿 키(`SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY`)는 GAS 스크립트 속성에 격리한다.
- **TDEE 기반 모드 원탭 제안 (자동 전환 금지)**: 당일 가민 TDEE는 진행 중 값이므로 낮에 휴식 모드로 강제 변경되는 것을 방지하기 위해 원탭 적용 버튼과 오늘 날짜 `진행 중` 배지로만 제안한다.
