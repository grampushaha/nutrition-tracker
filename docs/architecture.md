# System Architecture — 영양기록 (NutriLog)

- **프론트엔드 버전**: `v1.3.0`
- **백엔드(GAS) 버전**: `v0.9.0` (`영양기록 API`)
- **최종 업데이트**: 2026-12-26

---

## 1. High-Level Structure

- **Frontend (화면 / PWA)**: 단일 파일 `index.html` + `manifest.json` + `sw.js` + 아이콘(`icon-192.png`, `icon-512.png`). GitHub Pages 정적 호스팅(`https://grampushaha.github.io/nutrition-tracker/`).
- **Backend / API (연산·중계)**: Google Apps Script Web App (`영양기록 API`, `v0.9.0`). 소스는 `gas/Code.gs`에서 Git으로 버전 관리하고, 실제 운영 반영은 Apps Script 에디터에서 수동 `배포 관리 > 새 버전 배포`로 수행.
- **Database / Storage (이중 저장)**:
  - 클라이언트(실시간 상세 기록): 브라우저 `localStorage` (`nutri_*_v1` 4개 키)
  - 클라우드(일일 요약 영구 보관): Google Sheets `garmin` 스프레드시트 → `'영양'` 탭 (`'칼로리'` 탭·`AL3:AS22` 설정 패널은 읽기 전용)
- **AI Engine**: Google Gemini API (`v1beta`, Structured Output JSON Schema 강제). GAS 서버 측에서 호출하여 API 키를 클라이언트에 노출하지 않음.

```mermaid
flowchart LR
  User["모바일 사용자 (PWA)"] --> UI["index.html (Vanilla JS)"]
  UI <--> LS["localStorage (nutri_*_v1)"]
  UI <--> SW["sw.js (nutrilog-v1.3.0)"]
  UI -->|"POST text/plain (token, action, payload)"| GAS["GAS Web App (영양기록 API v0.9.0)"]
  GAS <--> Sheet["Google Sheets: garmin / '영양'·'칼로리' 탭"]
  GAS --> Gemini["Gemini API v1beta (JSON Schema)"]
```

---

## 2. Directory & File Layout

```text
/Users/kyh/vibecodingproject/nutrilog/
├── index.html          # 전체 UI, CSS, 앱 로직, 이벤트 바인딩, SW 등록 (단일 파일)
├── manifest.json       # PWA 매니페스트 (name/short_name: NutriLog, standalone, portrait)
├── sw.js               # Service Worker (CACHE_NAME: nutrilog-v1.3.0, Network-First)
├── icon-192.png        # PWA 홈 아이콘 (192x192 PNG RGB, 40,225B)
├── icon-512.png        # PWA 스플래시/설치 아이콘 (512x512 PNG RGB, 303,999B)
├── README.md           # 저장소 기본 설명
├── AGENTS.md           # 프로젝트 전용 작업/보안 규칙서
├── gas/
│   └── Code.gs         # GAS 백엔드 API 소스 (영양기록 API v0.9.0)
└── docs/
    ├── PRD.md          # 요구사항 정의서 및 차기 백로그
    ├── architecture.md # 시스템 구조·데이터 흐름·시트 스키마 (본 문서)
    └── status.md       # 현재 버전·완료 이력·운영 환경·할 일
```

---

## 3. Data Flow

### 3.1 로컬 식단 기록 및 이중 대시보드
1. 사용자가 `프리셋` / `음식사진 AI` / `성분표 AI` / `텍스트 AI` / `직접입력`으로 항목 추가.
2. `state.logs[YYYY-MM-DD].items`에 항목 push, `state.collapsedMeals[mealType] = false` 설정 후 `localStorage`(`nutri_logs_v1`) 저장.
3. `renderAll()` 실행:
   - 상단 메인 대시보드(`renderDashboard`): `mealType !== 'plan'` 항목만 합산.
   - 끼니별 카드(`renderMealSections`): 5개 섹션(`breakfast`, `lunch`, `dinner`, `snack`, `plan`) 렌더링.
   - 하단 가상 대시보드(`renderVirtualDashboard`): 실제 + `mealType === 'plan'` 합산 이중 진행 바 렌더링.

### 3.2 AI 분석 흐름 (`analyze_food`)
1. **이미지 전처리(브라우저)**: `compressImageFile()`가 흰색(`#fff`) 캔버스 배경 위에서 JPEG로 재인코딩.
   - 음식사진(`food_photo`): 최대 5장, 장변 최대 `800px`, 품질 `0.72`
   - 성분표(`label_photo`): 최대 5장, 장변 최대 `1024px`, 품질 `0.75`
2. **GAS 요청**: `callGas('analyze_food', payload, 120000)` 호출 (네트워크 오류 시 최대 2회 시도, 1초 지연).
3. **Gemini API 호출(GAS 내부)**:
   - 엔드포인트: `v1beta` + JSON Schema 강제 출력
   - 폴백 체인: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-4-hydrogen`
   - `food_photo`: 다중 사진 중복 합산 방지 통합 추정
   - `label_photo`: 동일 제품 앞·뒷면 1건 병합 / 다수 제품 개별 분리
4. **클라이언트 검토 및 저장**: 응답의 `data.items`를 검토 카드로 표시(보조 모델 사용 시 `data.fallbackUsed`, `data.model` 토스트 알림). 사용자가 체크·수정(성분표는 섭취 비율 환산 포함) 후 로컬 저장.

### 3.3 Google Sheets 동기화 및 통신 프로토콜
- **요청 형식**: `POST` (`redirect: 'follow'`, `Content-Type: text/plain;charset=utf-8`으로 CORS 프리플라이트 회피)
  ```json
  { "token": "<API_TOKEN>", "action": "<action>", "payload": {} }
  ```
- **응답 형식**: `{ "ok": true, "data": { ... } }` 또는 `{ "ok": false, "error": "메시지" }`
- **프론트엔드 호출 Action 목록**:

| `action` | 자동 재시도 | 주요 `payload` | 주요 응답 `data` |
| --- | --- | --- | --- |
| `ping` | O (최대 2회) | `{}` | `version`, `sheetName`, `geminiConfigured`, `geminiModel`, `geminiFallbackModels` |
| `get_day_status` | O (최대 2회) | `{ date }` | `status` (`recorded`\|`no_record`\|`unrecorded`), `row`, `modeName`, `values`, `tdee?`, `recommendedModeName?`, `recommendReason?` |
| `get_targets_and_tdee` | O (최대 2회) | `{ date? }` | `date`, `targets` (`weightKg, proteinPerKg, fatPerKg, offsetKcal, surplusKcal, modes[]`), `tdee`, `sheetModeName`, `recommendedModeName`, `recommendReason` |
| `analyze_food` | O (최대 2회) | `{ mode, text, images? }` | `items[]` (`name, kcal, carbs, protein, fat, note`), `model`, `fallbackUsed` |
| `upsert_daily` | X (1회) | `{ date, modeName, kcal, carbs, protein, fat }` | `row`, `modeName`, `syncedAt` |
| `mark_empty` | X (1회) | `{ date }` | `row`, `syncedAt` |

### 3.4 Service Worker 캐싱 전략 (`sw.js`)
- `CACHE_NAME`: `'nutrilog-v1.3.0'`
- `install`: `./`, `./index.html`, `./manifest.json`, `./icon-192.png`, `./icon-512.png` 프리캐시 후 `skipWaiting()`
- `activate`: 현재 `CACHE_NAME`과 다른 구버전 캐시 삭제 후 `clients.claim()`
- `fetch`: 동일 출처(`url.origin === self.location.origin`)의 `GET` 요청만 **Network-First** 처리(응답 성공 시 캐시 갱신, 오프라인 실패 시 캐시 폴백). CDN·GAS 외부 요청은 바이패스.

---

## 4. Storage & Spreadsheet Schema

### 4.1 브라우저 `localStorage` 키 (하위 호환 필수)

| 키 | 구조 | 비고 |
| --- | --- | --- |
| `nutri_api_v1` | `{ gasUrl: string, apiToken: string }` | 백업 JSON에서 제외 |
| `nutri_logs_v1` | `{ [YYYY-MM-DD]: { modeId: string, items: FoodItem[] } }` | `FoodItem`: `{ id, mealType, name, kcal, carbs, protein, fat, inputMethod, createdAt }` |
| `nutri_settings_v1` | `{ weightKg, proteinPerKg, fatPerKg, activeModeId, autoSyncTargets?, modes: Mode[] }` | `Mode`: `{ id, name, targetKcal, carbsG, proteinG, fatG }` (`autoSyncTargets` 기본 `false`, 하위 호환) |
| `nutri_presets_v1` | `Preset[]` | `Preset`: `{ id, name, category, unitLabel, kcal, carbs, protein, fat }` |

- `mealType` 허용 값: `'breakfast' | 'lunch' | 'dinner' | 'snack' | 'plan'`
- `inputMethod` 값: `'preset' | 'food_photo' | 'label_photo' | 'ai_text' | 'manual'`
- 접힘 상태(`state.collapsedMeals`)는 `localStorage`에 저장하지 않는다(재실행 시 기본 접힘).

### 4.2 Google Sheets 스키마 (`garmin` 시트 → `'영양'`·`'칼로리'` 탭 · GAS `v0.9.0`)

| 열 범위 | 열 번호 | 항목 | 성격 및 쓰기 규칙 |
| --- | --- | --- | --- |
| `A` | 1 | 날짜 (`yyyy-mm-dd`) | GAS 관리 (신규 날짜 행 생성 시 기록) |
| `B` | 2 | 요일 | GAS/시트 관리 |
| `C` | 3 | 구분 (모드명) | **쓰기 허용** — 앱 활성 모드명 그대로 기록 (`휴식`/`운동`/`최대` 등). `mark_empty` 시 초기화 대상 |
| `D~G` | 4~7 | 목표 달성률(%) | **수식 — 절대 덮어쓰기 금지** |
| `H~K` | 8~11 | 실제 섭취 [칼로리(kcal), 탄(g), 단(g), 지(g)] | **쓰기 허용** — `영양 섭취 완료` 시 기록, `기록 없음` 시 완전 공란 |
| `L~O` | 12~15 | 모드 목표(메인·자동) | **수식 — 절대 덮어쓰기 금지** |
| `P~R` | 16~18 | 가민 TDEE 비교 | **수식 — 절대 덮어쓰기 금지** (읽기 폴백 참조) |
| `S` | 19 | (구분 공백 열) | 우측 표와 분리 |
| `T~AS` | 20~45 | 인바디 기록 + 설정 패널(`AL3:AS22`) + 목표 변경 이력(`AL24:AS26`) | **보호 영역 — 읽기 전용 조회만 허용, 행 밀림 방지 필수** |

- **신규 날짜 행 삽입 제약**: 전체 행 삽입(`insertRow`) 절대 금지. 반드시 **`A~R`열(18열) 범위만 셀 단위(`insertCells`)** 로 삽입해 우측 `T~AS` 표의 행 정렬을 보호한다.
- **초기화(`mark_empty`) 허용 열**: `[3, 8, 9, 10, 11]` (`C`, `H`, `I`, `J`, `K`열)만 허용.
- **설정 패널 읽기 매핑 (`'영양'!AL3:AS22`)**: 동적 라벨 탐색으로 `단백질 계수`, `지방 계수`, `보정 kcal`, `가민 비교 잉여`와 `'모드명'` 표의 각 모드(`휴식`/`운동`/`최대` 등 — `적용 단/지` 우선, 빈칸 시 `계산 단/지` 폴백)를 읽기 전용 조회.
- **가민 TDEE 조회 (`'칼로리'!A:D`)**: `A` 날짜, `B` 총칼로리(TDEE), `C` 활동칼로리, `D` 기초대사. `Date` 객체는 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')`로 정규화해 매칭하며, 탭 부재·날짜 미존재 시 `'영양'` 탭 `P:Q열` 수식 결과로 폴백.
- **모드 추천 우선순위 (원탭 제안 전용, 자동 전환 금지)**: 1순위 시트 `C열` 지정 모드(`sheet_mode`), 2순위 `TDEE + 가민 비교 잉여`에 가장 가까운 목표 모드(`tdee_match`). 오늘 날짜는 당일 진행 중 값이므로 UI에 `진행 중` 배지를 표시.
- **확인 팝업 표기**: `v1.3.0`에서 `index.html`의 `btnCompleteDay`·`btnNoRecord` 확인 팝업 표기를 `H~K열`로 일치시킴.

---

## 5. External Services & Security (GAS Script Properties)

프론트엔드에는 어떠한 API 시크릿도 두지 않는다. 아래 속성 이름표는 **Google Apps Script > 프로젝트 설정 > 스크립트 속성**에만 저장한다.

| 속성 이름 | 연동 서비스 | 용도 |
| --- | --- | --- |
| `SPREADSHEET_ID` | Google Sheets | 대상 `garmin` 스프레드시트 식별자 |
| `API_TOKEN` | 프론트엔드 ↔ GAS | 개인 API 호출 인증 토큰 (`body.token` 검증) |
| `GEMINI_API_KEY` | Google Gemini API (`v1beta`) | 음식사진/성분표/텍스트 AI 영양 분석 인증 |
| `GEMINI_MODEL` | Google Gemini API (`v1beta`) | (선택) 주 분석 모델 지정 (미입력 시 `'gemini-3.5-flash-lite'`) |
| `GEMINI_FALLBACK_MODELS` | Google Gemini API (`v1beta`) | (선택) 쉼표 구분 보조 모델 목록 (미입력 시 `'gemini-3.6-flash,gemini-4-hydrogen'`) |
