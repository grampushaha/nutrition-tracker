# Project Rules (AGENTS.md)

## 1. Project Overview

- **프로젝트명 / 앱명**: `nutrilog` / **영양기록** (PWA 표시명: `NutriLog`)
- **한 줄 목적**: 개인 1인의 일일 칼로리·탄단지 섭취를 프리셋·AI(사진/성분표/텍스트)·직접입력으로 빠르게 기록하고 Google Sheets(`garmin` 시트)와 동기화하는 모바일 전용 PWA 웹앱
- **배포 URL**: https://grampushaha.github.io/nutrition-tracker/
- **GitHub 저장소**: https://github.com/grampushaha/nutrition-tracker
- **현재 버전**: 프론트엔드 `v1.3.0` / GAS 백엔드(`영양기록 API`) `v0.9.0`
- **기술 스택**:
  - Frontend: 단일 파일 `index.html` + `manifest.json` + `sw.js` + 아이콘(`icon-192.png`, `icon-512.png`) — Vanilla HTML/CSS/JS, Pretendard Variable(`v1.3.9` CDN), 커스텀 인라인 SVG, **빌드 도구 없음**
  - Backend: Google Apps Script Web App (`영양기록 API`, 현재 최신 `v0.9.0`, 소스는 `gas/Code.gs`에서 추적하며 배포는 Apps Script 에디터에서 수동 수행)
  - Database / Storage: 브라우저 `localStorage` + Google Sheets (`garmin` 스프레드시트 → `'영양'` 탭 + `'칼로리'` 탭 읽기 전용)
  - AI Engine: Google Gemini API (`v1beta`, JSON Schema 강제, 폴백 순서: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen`)

## 2. Core Reference Docs

- 제품 요구사항 및 백로그: [docs/PRD.md](docs/PRD.md)
- 시스템 구조·데이터 흐름·시트 스키마: [docs/architecture.md](docs/architecture.md)
- 현재 버전·완료 이력·운영 환경·할 일: [docs/status.md](docs/status.md)

## 3. Common Commands & Deployment Workflow

빌드·번들·린트 도구(`package.json`, `npm`)가 없는 정적 웹앱이다.

- **로컬 실행(정적 서버)**:
  ```bash
  python3 -m http.server 8000
  ```
  - 브라우저에서 `http://localhost:8000` 접속 후 Service Worker/PWA·모바일 뷰포트 확인
- **프론트엔드 배포**:
  - `main` 브랜치에 커밋/푸시 시 GitHub Pages(`https://grampushaha.github.io/nutrition-tracker/`)로 자동 배포
  - 프론트엔드 버전 변경 시 `index.html`의 `.ver-tag`와 `sw.js`의 `CACHE_NAME`(`nutrilog-vX.Y.Z`)을 **함께** 올린다.
- **백엔드(GAS) 배포**:
  - Apps Script 에디터에서 코드 수정 후 반드시 수동으로 **`배포 관리 > 새 버전 배포`** 실행 (`exec` URL 유지)
- **Git 작업 규칙**:
  - 작업 내용과 `git status`를 사용자에게 먼저 보고하고, 확인(승인)을 받은 뒤 커밋·푸시를 진행한다.

## 4. Hard Constraints (절대 준수 지침)

### 4.1 보안 및 민감 정보 보호
- `SPREADSHEET_ID`, `API_TOKEN`, `GEMINI_API_KEY` 등 모든 민감 정보는 **GAS 스크립트 속성(Script Properties)** 에만 보관한다.
- 위 키의 실제 값이나 운영 GAS `/exec` URL·개인 토큰을 코드, 문서, Git 커밋 어디에도 **절대 하드코딩하지 않는다**.

### 4.2 `localStorage` 하위 호환 필수
- 아래 4개 키 이름과 기존 데이터 구조를 임의로 변경·삭제하지 않는다.
  - `nutri_api_v1`
  - `nutri_logs_v1`
  - `nutri_settings_v1`
  - `nutri_presets_v1`
- 새 필드 추가 시 반드시 기존 저장 데이터를 읽어 기본값으로 보완하는 마이그레이션/폴백을 둔다.

### 4.3 UI 문구 및 기존 코드 보호
- `index.html`의 **확인 팝업(`confirm`) 안내 문구(열 이름 표기 등)** 는 별도 명시적 요청이 없는 한 임의로 수정하지 않는다. (`v1.3.0`에서 `H~K열` 표기로 정비 완료)
- 명시적 요청 없이 정상 작동 중인 파일, 단일 파일 구조, 기존 DOM ID·CSS 토큰을 임의로 리팩토링하지 않는다.
- 프레임워크(React/Vite 등)나 빌드 도구를 임의로 도입하지 않는다.

### 4.4 Google Sheets (`garmin` 시트 → `'영양'`·`'칼로리'` 탭 · GAS `v0.9.0`) 보호 규칙
- **수식 열 덮어쓰기 절대 금지**: `D~G열`(4~7: 목표 달성률), `L~O열`(12~15: 모드 목표 자동), `P~R열`(16~18: 가민 TDEE 비교).
- **보호 영역 읽기 전용**: `T~AS열`(20~45: 인바디·설정 패널 `AL3:AS22`·목표 변경 이력) 및 `'칼로리'` 탭은 **읽기 전용**으로만 조회한다.
- **전체 행 삽입(`insertRow`) 금지**: 우측 `T~AS열`(20~45: 인바디 기록 및 목표 모드 설정표) 보호를 위해 신규 날짜 행 추가 시 반드시 **`A~R열`(18열) 범위만 셀 단위(`insertCells`)** 로 처리한다.
- **초기화(`mark_empty`) 허용 열 제한**: `[3, 8, 9, 10, 11]` (`C`, `H`, `I`, `J`, `K`열)만 허용한다.
- **날짜 매칭 타임존 규칙**: `'영양'`·`'칼로리'` 탭 `Date` 객체 비교 시 반드시 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')` 기준으로 매칭한다.
- `'계획(plan)'` 카테고리 항목은 가상 시뮬레이션 전용이며 시트 업로드(`upsert_daily`) 합계에서 반드시 제외한다.

### 4.5 Antigravity 워크스페이스 & 문서 규칙
- 이 파일의 파일명은 `AGENTS.md`로 고정한다.
- **`[Docs]` 대화창 1개만 Pin** 유지하고, 기능 구현/수정(`[UI]`, `[API]`, `[Ops]`)은 별도 세션으로 분리해 `@docs/PRD.md`, `@docs/status.md`를 멘션해 시작한다.
- 버그 수정 시 코드 수정 전 **원인 분석 + 수정 전략을 3줄 이내**로 요약하고 변경 부분(Diff) 위주로 보고한다.

## 5. Done Definition (완료 정의)

- 코드/설정 변경 시 로컬 정적 서버(및 필요 시 실제 모바일 PWA/GAS 시트 연동)에서 동작과 회귀 여부를 확인한다.
- 프론트엔드 리소스나 캐시 대상이 바뀌었다면 `sw.js` `CACHE_NAME`과 `index.html` `.ver-tag` 일치 여부를 확인한다.
- 기능 수정·배포 완료 시 **`docs/status.md`** 와 관련 문서(`docs/PRD.md`, `docs/architecture.md`)를 함께 최신화해야 완료로 인정한다.
