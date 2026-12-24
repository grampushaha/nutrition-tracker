# Project Status & Changelog — 영양기록 (NutriLog)

- **현재 버전**: 프론트엔드 `v1.2.7` / GAS 백엔드(`영양기록 API`) `v0.8.7`
- **현재 루틴 단계**: 3단계 (Gemini → Antigravity 이관 및 기준 문서 4종 구축 완료)
- **최종 업데이트 일자**: 2026-12-24

---

## 운영 환경 요약

- **앱 배포 URL**: https://grampushaha.github.io/nutrition-tracker/
- **GitHub 저장소**: https://github.com/grampushaha/nutrition-tracker (`main` 브랜치 최신 커밋: `d4e4d75`, 2026-12-22)
- **SW 캐시 버전**: `nutrilog-v1.2.7` ([sw.js](../sw.js))
- **백엔드 배포**: Google Apps Script `영양기록 API` (`v0.8.7`, 에디터에서 수동 `배포 관리 > 새 버전 배포`)
- **연동 시트**: `garmin` 스프레드시트 → `'영양'` 탭 (`H~K열` 실제 섭취, `D~G`/`L~O`/`P~R` 수식 보호, `T~AS` 우측 표 보호)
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
- [x] GAS 백엔드 `v0.8.7` 소스 파일(`gas/Code.gs`) Git 저장소 편입 및 관련 문서(`AGENTS.md`, `docs/architecture.md`, `docs/status.md`) 최신화

---

## 진행 중인 작업 (In Progress)

- [ ] 없음 (기준 문서 4종 및 `gas/Code.gs` 반영 완료)

---

## 차기 예정 작업 (Next Up)

- [ ] `[Docs]` 대화창 Pin 고정 확인 (기능 수정은 `[UI]`/`[API]`/`[Ops]` 새 대화로 분리)

---

## v1.3 백로그 (차기 고도화 후보)

- [ ] `garmin` 시트 운동 소모 칼로리(TDEE) 목표 자동 연동
- [ ] 주간/월간 섭취 추이 요약 뷰
- [ ] (선택 검토) `index.html` 확인 팝업 열 이름 표기(`J~M열` → `H~K열`) 정비 여부 사용자 확인 (별도 요청 전까지 현행 유지)

---

## 의사결정 기록 (Architecture Decision Records)

- **단일 파일 Vanilla PWA (`index.html`) 유지**: 1인 개인 생산성 앱으로 빌드·번들 오버헤드를 없애고 GitHub Pages 배포 단순성을 최우선한다.
- **`localStorage` + Google Sheets 이중 저장**: 상세 끼니/항목/프리셋은 로컬에서 즉시 반응하고, 일일 합계만 시트에 기록해 속도와 영구 보관을 동시에 확보한다.
- **가상 계획(`plan`) 분리**: 시트 오염을 막기 위해 `plan` 항목은 상단 대시보드 및 `upsert_daily`에서 원천 제외하고 `#virtualDashboard`에서만 합산한다.
- **Google Sheets `A~R` 셀 단위 삽입(`insertCells`)**: 우측 `T~AS` 인바디·모드 설정표의 행 밀림을 방지하기 위해 `insertRow`를 전면 금지하고 초기화 열도 `[3, 8, 9, 10, 11]`로 제한한다.
- **Gemini `v1beta` 3단계 모델 폴백**: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen` 순으로 JSON Schema 강제 출력을 호출해 안정성과 비용을 균형 있게 유지한다.
- **`POST text/plain` + GAS 수동 배포**: 브라우저 CORS 프리플라이트를 회피하고, 시크릿 키(`SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY`)는 GAS 스크립트 속성에 격리한다.
