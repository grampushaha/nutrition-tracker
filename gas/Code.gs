/**
 * 영양기록 모바일 웹앱 백엔드 API (v0.9.0)
 * - [프로젝트 설정 > 스크립트 속성] 등록 항목:
 *   1) SPREADSHEET_ID         : garmin 스프레드시트 ID
 *   2) API_TOKEN              : 개인 API 인증 토큰
 *   3) GEMINI_API_KEY         : Google AI Studio Gemini API 키
 *   4) GEMINI_MODEL           : (선택) 미입력 시 'gemini-3.5-flash-lite' 사용
 *   5) GEMINI_FALLBACK_MODELS : (선택) 쉼표 구분 보조 모델 목록
 *                               (미입력 시 'gemini-3.6-flash,gemini-4-hydrogen')
 *
 * [v0.9.0 변경사항 — 가민 TDEE·3모드 목표 읽기 전용 연동]
 * - 신규 action `get_targets_and_tdee` 추가 (읽기 전용):
 *   1) '영양' 탭 설정 패널(AL3:AS22)에서 3모드(휴식/운동/최대 등) 목표·기준 계수를 동적 라벨 탐색으로 조회
 *   2) '칼로리' 탭(A:D)에서 날짜별 TDEE/활동칼로리/기초대사 조회 (미존재 시 '영양' 탭 P:Q열 폴백)
 *   3) 날짜 매칭은 모두 Asia/Seoul 타임존 기준 `Utilities.formatDate(val, 'Asia/Seoul', 'yyyy-MM-dd')`로 비교
 * - 기존 `get_day_status` 응답 하위 호환 유지 + `tdee`, `recommendedModeName`, `recommendReason` 확장
 *
 * [v0.8.7 변경사항 — garmin '영양' 탭 개편 포맷 반영]
 * - 실제 섭취 입력 열 변경: J~M열(10~13) -> H~K열(8~11) (칼로리, 탄, 단, 지)
 * - L~O열(모드 목표 수식) 및 우측 T~AS열(인바디·모드 설정표) 보호:
 *   신규 행 생성 시 전체 행 삽입 대신 A~R열(1~18열) 범위만 안전하게 처리
 * - 신규 행 수동 초기화 열 수정: [3, 8, 9, 10, 11] (C열 구분, H~K열 실제 섭취)
 */

const CONFIG = {
  SHEET_NAME: '영양',
  CALORIES_SHEET_NAME: '칼로리',
  SETTINGS_PANEL_RANGE: 'AL3:AS22',
  TIMEZONE: 'Asia/Seoul',
  DATE_COL: 1,          // A열: 날짜
  MODE_COL: 3,          // C열: 구분 (모드명: 휴식/운동/최대 등)
  ACTUAL_START_COL: 8,  // H열: 실제 섭취 칼로리(kcal)
  ACTUAL_NUM_COLS: 4,   // H~K열: 칼로리, 탄(g), 단(g), 지(g)
  TDEE_COL: 16,         // P열: 가민 TDEE 수식 (읽기 폴백용)
  TDEE_TARGET_COL: 17,  // Q열: 가민 TDEE + 비교 잉여 수식 (읽기 폴백용)
  TABLE_NUM_COLS: 18,   // A~R열: 일일 영양 테이블 전체 너비 (T~AS 인바디/설정표 보호)
  MANUAL_CLEAR_COLS: [3, 8, 9, 10, 11],
  DEFAULT_SURPLUS_KCAL: 400,
  GEMINI_MODEL_DEFAULT: 'gemini-3.5-flash-lite',
  GEMINI_FALLBACK_DEFAULT: ['gemini-3.6-flash', 'gemini-4-hydrogen'],
  GEMINI_RETRY_DELAY_MS: 1200,
  MAX_FOOD_IMAGES: 5,
  MAX_LABEL_IMAGES: 5
};

function doGet() {
  return jsonResponse_({
    ok: true,
    data: {
      service: 'nutrition-tracker-api',
      version: '0.9.0',
      status: 'running'
    }
  });
}

function doPost(e) {
  const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '';
  if (!rawBody) {
    return jsonResponse_({ ok: false, error: '요청 본문이 비어 있습니다.' });
  }

  let req;
  try {
    req = JSON.parse(rawBody);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'JSON 형식이 올바르지 않습니다.' });
  }

  let props;
  try {
    props = getRequiredProps_();
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }

  if (!req.token || req.token !== props.apiToken) {
    return jsonResponse_({ ok: false, error: '인증 토큰이 올바르지 않습니다.' });
  }

  const action = req.action;
  const payload = req.payload || {};

  // AI 분석은 시트를 수정하지 않으므로 Lock 없이 즉시 처리
  if (action === 'analyze_food') {
    try {
      const result = handleAnalyzeFood_(payload, props);
      return jsonResponse_({ ok: true, data: result });
    } catch (err) {
      return jsonResponse_({ ok: false, error: err.message || String(err) });
    }
  }

  // 시트 읽기/쓰기 액션은 동시성 보호를 위해 Lock 사용
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(15000)) {
      return jsonResponse_({ ok: false, error: '다른 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.' });
    }

    if (action === 'ping') {
      const sheet = getNutritionSheet_(props.spreadsheetId);
      const table = scanDateTable_(sheet);
      return jsonResponse_({
        ok: true,
        data: {
          connected: true,
          version: '0.9.0',
          sheetName: sheet.getName(),
          headerRow: table.headerRow,
          dateRowCount: table.rows.length,
          geminiConfigured: Boolean(props.geminiApiKey),
          geminiModel: props.geminiModel,
          geminiFallbackModels: props.geminiFallbackModels
        }
      });
    }

    if (action === 'get_day_status') {
      validateDateStr_(payload.date);
      const ss = SpreadsheetApp.openById(props.spreadsheetId);
      const sheet = getNutritionSheetFromSs_(ss);
      return jsonResponse_({ ok: true, data: handleGetDayStatus_(ss, sheet, payload.date) });
    }

    if (action === 'get_targets_and_tdee') {
      const targetDate = payload.date ? String(payload.date).trim() : formatToday_();
      validateDateStr_(targetDate);
      const ss = SpreadsheetApp.openById(props.spreadsheetId);
      const sheet = getNutritionSheetFromSs_(ss);
      return jsonResponse_({ ok: true, data: handleGetTargetsAndTdee_(ss, sheet, targetDate) });
    }

    if (action === 'upsert_daily') {
      validateDateStr_(payload.date);
      const sheet = getNutritionSheet_(props.spreadsheetId);
      return jsonResponse_({ ok: true, data: handleUpsertDaily_(sheet, payload) });
    }

    if (action === 'mark_empty') {
      validateDateStr_(payload.date);
      const sheet = getNutritionSheet_(props.spreadsheetId);
      return jsonResponse_({ ok: true, data: handleMarkEmpty_(sheet, payload.date) });
    }

    return jsonResponse_({ ok: false, error: '지원하지 않는 action입니다: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * [에디터 테스트용] 시트 및 Gemini 설정 점검
 */
function testSetupCheck() {
  const props = getRequiredProps_();
  const ss = SpreadsheetApp.openById(props.spreadsheetId);
  const sheet = getNutritionSheetFromSs_(ss);
  const table = scanDateTable_(sheet);
  const targets = readTargetsFromPanel_(sheet);
  const calSheet = ss.getSheetByName(CONFIG.CALORIES_SHEET_NAME);
  let calLatest = '탭 없음';
  if (calSheet && calSheet.getLastRow() >= 2) {
    const colA = calSheet.getRange(1, 1, Math.min(calSheet.getLastRow(), 10), 1).getValues();
    for (let i = 0; i < colA.length; i++) {
      const ds = normalizeDateCell_(colA[i][0]);
      if (ds) { calLatest = ds; break; }
    }
  }
  Logger.log('=== v0.9.0 설정 점검 성공 ===');
  Logger.log('시트명: ' + sheet.getName() + ' (날짜 행 ' + table.rows.length + '건, 실제 섭취 열: H~K열)');
  Logger.log('설정 패널(' + CONFIG.SETTINGS_PANEL_RANGE + ') 모드 ' + targets.modes.length + '건: ' +
    targets.modes.map(function (m) { return m.name + ' ' + m.targetKcal + 'kcal'; }).join(', '));
  Logger.log('칼로리 탭(' + CONFIG.CALORIES_SHEET_NAME + ') 연결: ' + (calSheet ? '확인됨 (상단 날짜: ' + calLatest + ')' : '없음'));
  Logger.log('Gemini API 키 등록 여부: ' + (props.geminiApiKey ? '등록됨' : '미등록'));
  Logger.log('주 모델: ' + props.geminiModel);
  Logger.log('보조 모델: ' + props.geminiFallbackModels.join(', '));
}

/**
 * [에디터 테스트용] Gemini 텍스트 분석 테스트
 */
function testGeminiCheck() {
  const props = getRequiredProps_();
  const res = handleAnalyzeFood_({ mode: 'text', text: '바나나 1개, 삶은 계란 2개' }, props);
  Logger.log('사용된 모델: ' + res.model + (res.fallbackUsed ? ' (보조 모델 자동 전환됨)' : ' (주 모델 성공)'));
  Logger.log(JSON.stringify(res, null, 2));
}

/* ==================== Gemini AI 음식 분석 핸들러 (다중 음식/성분표 사진 & 즉시 폴백) ==================== */

function handleAnalyzeFood_(payload, props) {
  if (!props.geminiApiKey) {
    throw new Error('GAS 스크립트 속성에 GEMINI_API_KEY가 등록되지 않았습니다.');
  }

  const mode = String(payload.mode || '');
  if (['food_photo', 'label_photo', 'text'].indexOf(mode) === -1) {
    throw new Error('지원하지 않는 분석 모드입니다: ' + mode);
  }

  const userText = String(payload.text || '').trim();
  const parts = [];

  if (mode === 'food_photo') {
    const imageList = extractImages_(payload, CONFIG.MAX_FOOD_IMAGES);
    if (imageList.length === 0) {
      throw new Error('분석할 음식 사진 데이터가 없습니다.');
    }

    const promptLines = [
      '당신은 한국 식단(구내식당·가정식·외식·가공식품)에 정통한 전문 스포츠 영양사입니다.',
      '첨부된 ' + imageList.length + '장의 음식 사진을 보고 1인 섭취 기준 영양 성분을 음식 항목별로 분리해 현실적으로 추정하세요.',
      '- 음식명(name)은 자연스러운 한국어로 간결하게 작성하세요 (예: 현미밥, 제육볶음, 아메리카노, 계란후라이).',
      '- kcal은 정수, carbs(탄수화물 g), protein(단백질 g), fat(지방 g)은 소수 첫째 자리 숫자로 작성하세요.',
      '- note에는 추정한 분량 근거를 1줄 한국어로 적으세요 (예: 밥 1공기 약 210g 기준 추정).',
      '- 사진에서 음식을 찾을 수 없으면 items를 빈 배열로 반환하세요.'
    ];

    if (imageList.length > 1) {
      promptLines.push(
        '- 여러 장의 사진은 한 끼 식사(예: 구내식당 식판, 추가 반찬/국, 음료, 식단표 등)를 나누어 찍은 것입니다.',
        '- 같은 음식이 여러 사진에 중복으로 찍혀 있더라도 중복 합산하지 말고 실제 섭취한 1회분으로 통합 계산하세요.',
        '- 식단표(메뉴판) 사진이 함께 포함된 경우 표기된 메뉴명과 칼로리를 참고해 정확도를 높이세요.'
      );
    }

    let prompt = promptLines.join('\n');
    if (userText) {
      prompt += '\n\n[사용자 추가 메모 — 최우선 반영]: ' + userText;
    }

    parts.push({ text: prompt });
    imageList.forEach(function (img) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.base64
        }
      });
    });
  } else if (mode === 'label_photo') {
    const imageList = extractImages_(payload, CONFIG.MAX_LABEL_IMAGES);
    if (imageList.length === 0) {
      throw new Error('분석할 영양성분표 사진 데이터가 없습니다.');
    }

    const promptLines = [
      '당신은 식품 영양성분표 OCR 및 영양 데이터 추출 전문가입니다.',
      '첨부된 ' + imageList.length + '장의 사진에서 표기된 영양정보 수치를 정확히 읽어 JSON으로 추출하세요.',
      '- 각 제품별로 표기된 총 내용량 기준(총 내용량 기준 수치가 없고 100g/1회 제공량 기준만 있으면 표기된 기준 그대로)으로 반환하세요.',
      '- name에는 제품명(사진에 보이면) 또는 "영양성분표 식품"을 적으세요.',
      '- kcal은 정수, carbs(탄수화물 g), protein(단백질 g), fat(지방 g)은 사진의 숫자를 정확히 옮기세요 (단위 g/kcal 제외 숫자만).',
      '- note에는 어떤 기준량의 수치인지 반드시 명시하세요 (예: "총 내용량 100g(1컵) 기준" 또는 "100g당 기준 / 총 내용량 250g").',
      '- 표가 읽히지 않으면 items를 빈 배열로 반환하세요.'
    ];

    if (imageList.length > 1) {
      promptLines.push(
        '- 여러 장의 사진이 같은 제품의 앞면(제품명)과 뒷면(영양성분표), 또는 곡면 포장지 좌우 분할 촬영본이라면 중복 반환하지 말고 1개 항목으로 병합해 추출하세요.',
        '- 서로 다른 여러 제품의 영양성분표 사진이라면 각 제품별로 분리해 items 배열에 각각 담아 반환하세요.'
      );
    }

    let prompt = promptLines.join('\n');
    if (userText) {
      prompt += '\n\n[사용자 추가 메모 — 최우선 반영]: ' + userText;
    }

    parts.push({ text: prompt });
    imageList.forEach(function (img) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.base64
        }
      });
    });
  } else {
    if (!userText) throw new Error('분석할 음식 텍스트를 입력해 주세요.');

    const prompt = [
      '당신은 한국 식단과 국내 시판 식품에 정통한 전문 스포츠 영양사입니다.',
      '사용자가 입력한 식단 텍스트를 음식별 항목으로 분리해 정확한 영양 성분을 계산하세요.',
      '- 사용자가 그램(g)이나 개수를 적었으면 그 양에 정확히 맞춰 계산하세요.',
      '- 국내 유명 제품(햇반, 풀무원, 아임닭, 마이프로틴 등)은 실제 제품 영양성분을 기준으로 계산하세요.',
      '- name은 음식명과 분량을 간결하게 표기하세요 (예: 닭가슴살 150g, 햇반 210g).',
      '- kcal은 정수, carbs/protein/fat은 소수 첫째 자리 숫자로 반환하세요.',
      '- note에는 계산 기준을 1줄로 적으세요.',
      '',
      '[사용자 식단 입력]:',
      userText
    ].join('\n');

    parts.push({ text: prompt });
  }

  const requestBody = {
    contents: [{ role: 'user', parts: parts }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                kcal: { type: 'NUMBER' },
                carbs: { type: 'NUMBER' },
                protein: { type: 'NUMBER' },
                fat: { type: 'NUMBER' },
                note: { type: 'STRING' }
              },
              required: ['name', 'kcal', 'carbs', 'protein', 'fat', 'note']
            }
          }
        },
        required: ['items']
      }
    }
  };

  const modelQueue = buildModelQueue_(props.geminiModel, props.geminiFallbackModels);
  const callResult = callGeminiWithFallback_(modelQueue, props.geminiApiKey, requestBody);

  const candidate = callResult.apiJson.candidates && callResult.apiJson.candidates[0];
  const rawText = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0]
    ? candidate.content.parts[0].text
    : '';

  if (!rawText) {
    throw new Error('AI가 결과를 생성하지 못했습니다. 다시 시도해 주세요.');
  }

  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new Error('AI 응답 JSON 파싱에 실패했습니다. 다시 시도하거나 직접 입력해 주세요.');
  }

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items = rawItems
    .filter(function (it) { return it && String(it.name || '').trim() !== ''; })
    .map(function (it) {
      return {
        name: String(it.name).trim(),
        kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
        carbs: Math.max(0, round1_(Number(it.carbs) || 0)),
        protein: Math.max(0, round1_(Number(it.protein) || 0)),
        fat: Math.max(0, round1_(Number(it.fat) || 0)),
        note: String(it.note || '').trim()
      };
    });

  if (items.length === 0) {
    throw new Error('음식이나 영양 성분을 인식하지 못했습니다. 사진을 더 선명하게 찍거나 메모를 함께 입력해 주세요.');
  }

  return {
    items: items,
    model: callResult.usedModel,
    fallbackUsed: callResult.usedModel !== props.geminiModel
  };
}

function extractImages_(payload, maxCount) {
  const limit = maxCount || 5;
  const list = [];
  if (Array.isArray(payload.images) && payload.images.length > 0) {
    payload.images.slice(0, limit).forEach(function (img) {
      const b64 = stripBase64Prefix_(img && (img.base64 || img.imageBase64));
      if (b64) {
        list.push({ base64: b64, mimeType: (img && img.mimeType) || 'image/jpeg' });
      }
    });
  } else {
    const single = stripBase64Prefix_(payload.imageBase64);
    if (single) {
      list.push({ base64: single, mimeType: payload.mimeType || 'image/jpeg' });
    }
  }
  return list;
}

function buildModelQueue_(primaryModel, fallbackModels) {
  const seen = {};
  const list = [];
  [primaryModel].concat(fallbackModels || []).forEach(function (m) {
    const clean = String(m || '').replace(/^models\//, '').trim();
    if (clean && !seen[clean]) {
      seen[clean] = true;
      list.push(clean);
    }
  });
  return list;
}

function callGeminiWithFallback_(modelQueue, apiKey, requestBody) {
  const errors = [];
  const hasFallbacks = modelQueue.length > 1;

  for (let i = 0; i < modelQueue.length; i++) {
    const modelName = modelQueue[i];
    const maxAttempts = hasFallbacks ? 1 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const result = callGeminiOnce_(modelName, apiKey, requestBody);

      if (result.ok) {
        return { apiJson: result.apiJson, usedModel: modelName };
      }

      const code = result.statusCode;
      errors.push(modelName + '(HTTP ' + code + ')');

      if (code === 401 || code === 402 || code === 403) {
        throw new Error(result.errorMessage);
      }

      const isTransient = (code === 503 || code === 500 || code === 502 || code === 504 || code === 0);
      if (isTransient && attempt < maxAttempts) {
        Utilities.sleep(CONFIG.GEMINI_RETRY_DELAY_MS);
        continue;
      }

      if (isTransient || code === 429 || code === 404) {
        break;
      }

      throw new Error(result.errorMessage);
    }
  }

  throw new Error('모든 Gemini 모델 호출에 실패했습니다 (' + errors.join(' -> ') + '). 잠시 후 다시 시도하거나 직접 입력해 주세요.');
}

function callGeminiOnce_(modelName, apiKey, requestBody) {
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(modelName) +
    ':generateContent?key=' +
    encodeURIComponent(apiKey);

  let res;
  try {
    res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(requestBody),
      muteHttpExceptions: true
    });
  } catch (e) {
    return {
      ok: false,
      statusCode: 0,
      errorMessage: '네트워크 오류 (' + modelName + '): ' + (e.message || String(e))
    };
  }

  const code = res.getResponseCode();
  const bodyText = res.getContentText();

  if (code < 200 || code >= 300) {
    let errMsg = 'Gemini API 오류 [' + modelName + '] (HTTP ' + code + ')';
    try {
      const errJson = JSON.parse(bodyText);
      if (errJson && errJson.error && errJson.error.message) {
        errMsg += ': ' + errJson.error.message;
      }
    } catch (e) {}
    return { ok: false, statusCode: code, errorMessage: errMsg };
  }

  try {
    return { ok: true, statusCode: code, apiJson: JSON.parse(bodyText) };
  } catch (e) {
    return { ok: false, statusCode: 500, errorMessage: 'Gemini API 응답을 해석하지 못했습니다.' };
  }
}

function stripBase64Prefix_(str) {
  if (!str) return '';
  return String(str).replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
}

/* ==================== 시트 액션 핸들러 ==================== */

function handleGetDayStatus_(ss, sheet, dateStr) {
  const table = scanDateTable_(sheet);
  const found = table.rows.find(function (r) { return r.dateStr === dateStr; });

  let base;
  if (!found) {
    base = { exists: false, status: 'unrecorded', row: null, modeName: '', values: null };
  } else {
    const modeName = String(sheet.getRange(found.row, CONFIG.MODE_COL).getValue() || '').trim();
    const rowVals = sheet.getRange(found.row, CONFIG.ACTUAL_START_COL, 1, CONFIG.ACTUAL_NUM_COLS).getValues()[0];
    const isAllEmpty = rowVals.every(function (v) { return v === '' || v === null; });

    if (isAllEmpty) {
      base = { exists: true, status: 'no_record', row: found.row, modeName: modeName, values: null };
    } else {
      base = {
        exists: true,
        status: 'recorded',
        row: found.row,
        modeName: modeName,
        values: {
          kcal: Number(rowVals[0]) || 0,
          carbs: Number(rowVals[1]) || 0,
          protein: Number(rowVals[2]) || 0,
          fat: Number(rowVals[3]) || 0
        }
      };
    }
  }

  // 하위 호환 보호: TDEE/설정 패널 조회 중 오류가 나도 기본 시트 상태 응답은 정상 유지
  try {
    const targets = readTargetsFromPanel_(sheet);
    const tdee = readGarminTdeeForDate_(ss, sheet, found ? found.row : null, dateStr, targets.surplusKcal);
    const rec = recommendMode_(base.modeName, tdee, targets.modes);
    base.tdee = tdee;
    base.recommendedModeName = rec.recommendedModeName;
    base.recommendReason = rec.recommendReason;
  } catch (e) {
    base.tdee = null;
    base.recommendedModeName = base.modeName || '';
    base.recommendReason = base.modeName ? 'sheet_mode' : '';
  }

  return base;
}

function handleGetTargetsAndTdee_(ss, sheet, dateStr) {
  const table = scanDateTable_(sheet);
  const found = table.rows.find(function (r) { return r.dateStr === dateStr; });
  const sheetModeName = found
    ? String(sheet.getRange(found.row, CONFIG.MODE_COL).getValue() || '').trim()
    : '';

  const targets = readTargetsFromPanel_(sheet);
  const tdee = readGarminTdeeForDate_(ss, sheet, found ? found.row : null, dateStr, targets.surplusKcal);
  const rec = recommendMode_(sheetModeName, tdee, targets.modes);

  return {
    date: dateStr,
    targets: targets,
    tdee: tdee,
    sheetModeName: sheetModeName,
    recommendedModeName: rec.recommendedModeName,
    recommendReason: rec.recommendReason
  };
}

function readTargetsFromPanel_(sheet) {
  const values = sheet.getRange(CONFIG.SETTINGS_PANEL_RANGE).getValues();
  let proteinPerKg = 2.2;
  let fatPerKg = 1.0;
  let offsetKcal = 0;
  let surplusKcal = CONFIG.DEFAULT_SURPLUS_KCAL;

  // 라벨 문자열 기준으로 계수 셀 동적 탐색 (행/열 미세 이동 방어)
  for (let r = 0; r < values.length; r++) {
    for (let c = 0; c < values[r].length - 1; c++) {
      const label = String(values[r][c] || '').replace(/\s+/g, '');
      if (!label) continue;
      const rightVal = parseNumOrNull_(values[r][c + 1]);
      if (rightVal === null) continue;
      if (label.indexOf('단백질계수') !== -1) proteinPerKg = rightVal;
      else if (label.indexOf('지방계수') !== -1) fatPerKg = rightVal;
      else if (label.indexOf('보정kcal') !== -1) offsetKcal = rightVal;
      else if (label.indexOf('가민비교잉여') !== -1) surplusKcal = rightVal;
    }
  }

  let headerIdx = -1;
  for (let r = 0; r < values.length; r++) {
    if (String(values[r][0] || '').trim() === '모드명') {
      headerIdx = r;
      break;
    }
  }

  const modes = [];
  if (headerIdx >= 0) {
    for (let r = headerIdx + 1; r < values.length; r++) {
      const row = values[r];
      const name = String(row[0] || '').trim();
      if (!name) continue;
      if (/^[①②③④⑤⑥⑦⑧⑨⑩📋]/.test(name)) break;

      const weightKg = parseNumOrNull_(row[1]);
      const baseKcal = parseNumOrNull_(row[2]);
      if (baseKcal === null || baseKcal <= 0) continue;

      const calcProtein = parseNumOrNull_(row[3]);
      const calcFat = parseNumOrNull_(row[4]);
      const appliedProtein = parseNumOrNull_(row[5]);
      const appliedFat = parseNumOrNull_(row[6]);
      const appliedCarbs = parseNumOrNull_(row[7]);

      const targetKcal = Math.round(baseKcal + offsetKcal);
      const proteinG = round1_(appliedProtein !== null ? appliedProtein : (calcProtein !== null ? calcProtein : 0));
      const fatG = round1_(appliedFat !== null ? appliedFat : (calcFat !== null ? calcFat : 0));
      const carbsG = round1_(
        appliedCarbs !== null
          ? appliedCarbs
          : Math.max(0, (targetKcal - (proteinG * 4 + fatG * 9)) / 4)
      );

      modes.push({
        name: name,
        weightKg: weightKg !== null ? round1_(weightKg) : null,
        targetKcal: targetKcal,
        carbsG: carbsG,
        proteinG: proteinG,
        fatG: fatG
      });
    }
  }

  const weightKg = modes.length > 0 && modes[0].weightKg !== null ? modes[0].weightKg : null;
  return {
    weightKg: weightKg,
    proteinPerKg: round1_(proteinPerKg),
    fatPerKg: round1_(fatPerKg),
    offsetKcal: Math.round(offsetKcal),
    surplusKcal: Math.round(surplusKcal),
    modes: modes
  };
}

function readGarminTdeeForDate_(ss, nutritionSheet, nutritionRow, dateStr, surplusKcal) {
  const surplus = Number(surplusKcal) || 0;

  // 1순위: '칼로리' 탭(A: 날짜, B: 총칼로리, C: 활동칼로리, D: 기초대사) 직접 조회
  const calSheet = ss.getSheetByName(CONFIG.CALORIES_SHEET_NAME);
  if (calSheet) {
    const lastRow = calSheet.getLastRow();
    if (lastRow >= 1) {
      const vals = calSheet.getRange(1, 1, lastRow, 4).getValues();
      for (let i = 0; i < vals.length; i++) {
        const rowDate = normalizeDateCell_(vals[i][0]);
        if (rowDate !== dateStr) continue;

        const totalKcal = parseNumOrNull_(vals[i][1]);
        if (totalKcal !== null && totalKcal > 0) {
          const activeKcal = parseNumOrNull_(vals[i][2]);
          const bmrKcal = parseNumOrNull_(vals[i][3]);
          return {
            source: 'calories_sheet',
            totalKcal: Math.round(totalKcal),
            activeKcal: activeKcal !== null ? Math.round(activeKcal) : null,
            bmrKcal: bmrKcal !== null ? Math.round(bmrKcal) : null,
            surplusKcal: Math.round(surplus),
            targetWithSurplus: Math.round(totalKcal + surplus)
          };
        }
        break;
      }
    }
  }

  // 2순위 폴백: '영양' 탭 P열(TDEE), Q열(+잉여) 수식 결과 읽기 전용 조회
  if (nutritionRow) {
    const pq = nutritionSheet.getRange(nutritionRow, CONFIG.TDEE_COL, 1, 2).getValues()[0];
    const pVal = parseNumOrNull_(pq[0]);
    if (pVal !== null && pVal > 0) {
      const qVal = parseNumOrNull_(pq[1]);
      return {
        source: 'nutrition_sheet',
        totalKcal: Math.round(pVal),
        activeKcal: null,
        bmrKcal: null,
        surplusKcal: Math.round(surplus),
        targetWithSurplus: qVal !== null ? Math.round(qVal) : Math.round(pVal + surplus)
      };
    }
  }

  return null;
}

function recommendMode_(sheetModeName, tdee, modes) {
  if (sheetModeName) {
    return { recommendedModeName: sheetModeName, recommendReason: 'sheet_mode' };
  }
  if (tdee && tdee.targetWithSurplus > 0 && Array.isArray(modes) && modes.length > 0) {
    let best = null;
    let bestDiff = Infinity;
    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const diff = Math.abs((Number(m.targetKcal) || 0) - tdee.targetWithSurplus);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = m;
      }
    }
    if (best) {
      return { recommendedModeName: best.name, recommendReason: 'tdee_match' };
    }
  }
  return { recommendedModeName: '', recommendReason: '' };
}

function handleUpsertDaily_(sheet, payload) {
  const kcal = Math.round(toFiniteNumber_(payload.kcal, 'kcal'));
  const carbs = round1_(toFiniteNumber_(payload.carbs, 'carbs'));
  const protein = round1_(toFiniteNumber_(payload.protein, 'protein'));
  const fat = round1_(toFiniteNumber_(payload.fat, 'fat'));
  const modeName = String(payload.modeName || '').trim();

  const target = ensureDateRow_(sheet, payload.date);
  sheet.getRange(target.row, CONFIG.ACTUAL_START_COL, 1, CONFIG.ACTUAL_NUM_COLS)
    .setValues([[kcal, carbs, protein, fat]]);

  if (modeName) {
    sheet.getRange(target.row, CONFIG.MODE_COL).setValue(modeName);
  }

  return {
    row: target.row,
    actionTaken: target.inserted ? 'inserted' : 'updated',
    modeName: modeName,
    values: { kcal: kcal, carbs: carbs, protein: protein, fat: fat },
    syncedAt: formatNow_()
  };
}

function handleMarkEmpty_(sheet, dateStr) {
  const target = ensureDateRow_(sheet, dateStr);
  sheet.getRange(target.row, CONFIG.ACTUAL_START_COL, 1, CONFIG.ACTUAL_NUM_COLS).clearContent();

  return {
    row: target.row,
    actionTaken: target.inserted ? 'inserted_empty' : 'cleared',
    syncedAt: formatNow_()
  };
}

/* ==================== 시트 테이블 탐색 및 안전한 행 삽입 (A~R열만 처리, T~AS 보호) ==================== */

function scanDateTable_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 1) throw new Error('영양 시트가 비어 있습니다.');

  const colA = sheet.getRange(1, CONFIG.DATE_COL, lastRow, 1).getValues();
  let headerRow = -1;

  for (let i = 0; i < colA.length; i++) {
    if (String(colA[i][0]).trim() === '날짜') {
      headerRow = i + 1;
      break;
    }
  }
  if (headerRow === -1) throw new Error("A열에서 '날짜' 헤더 행을 찾을 수 없습니다.");

  const rows = [];
  for (let r = headerRow + 1; r <= lastRow; r++) {
    const raw = colA[r - 1][0];
    const dateStr = normalizeDateCell_(raw);
    if (dateStr) {
      rows.push({ row: r, dateStr: dateStr, isDateObject: raw instanceof Date });
    } else if (String(raw).trim() !== '') {
      break;
    }
  }

  let isAscending = true;
  if (rows.length >= 2) {
    isAscending = rows[0].dateStr <= rows[rows.length - 1].dateStr;
  }

  return { headerRow: headerRow, rows: rows, isAscending: isAscending };
}

function ensureDateRow_(sheet, dateStr) {
  const table = scanDateTable_(sheet);
  const existing = table.rows.find(function (r) { return r.dateStr === dateStr; });
  if (existing) return { row: existing.row, inserted: false };

  const tableCols = CONFIG.TABLE_NUM_COLS; // A~R열(1~18)만 조작하여 우측 T~AS 테이블 보호
  let newRow;
  let templateRow = null;
  let templateIsDateObj = true;

  if (table.rows.length === 0) {
    newRow = table.headerRow + 1;
    if (newRow > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    }
  } else {
    let insertBeforeEntry = null;
    for (let i = 0; i < table.rows.length; i++) {
      const entry = table.rows[i];
      if (table.isAscending && entry.dateStr > dateStr) {
        insertBeforeEntry = entry;
        break;
      }
      if (!table.isAscending && entry.dateStr < dateStr) {
        insertBeforeEntry = entry;
        break;
      }
    }

    if (insertBeforeEntry) {
      newRow = insertBeforeEntry.row;
      // 전체 행 삽입 대신 A~R열 셀만 아래로 1칸 밀어 우측 T~AS 표의 행/수식 보존
      sheet.getRange(newRow, 1, 1, tableCols).insertCells(SpreadsheetApp.Dimension.ROWS);
      templateRow = newRow + 1;
      templateIsDateObj = insertBeforeEntry.isDateObject;
    } else {
      const lastEntry = table.rows[table.rows.length - 1];
      newRow = lastEntry.row + 1;
      if (newRow > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), 1);
      }
      templateRow = lastEntry.row;
      templateIsDateObj = lastEntry.isDateObject;
    }
  }

  if (templateRow) {
    const srcRange = sheet.getRange(templateRow, 1, 1, tableCols);
    const dstRange = sheet.getRange(newRow, 1, 1, tableCols);
    srcRange.copyTo(dstRange, SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
    srcRange.copyTo(dstRange, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    srcRange.copyTo(dstRange, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);

    CONFIG.MANUAL_CLEAR_COLS.forEach(function (colIdx) {
      if (colIdx <= tableCols) sheet.getRange(newRow, colIdx).clearContent();
    });
  }

  const dateCell = sheet.getRange(newRow, CONFIG.DATE_COL);
  if (templateIsDateObj) {
    const parts = dateStr.split('-');
    dateCell.setValue(new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    if (!dateCell.getNumberFormat()) dateCell.setNumberFormat('yyyy-mm-dd');
  } else {
    dateCell.setValue(dateStr);
  }

  return { row: newRow, inserted: true };
}

/* ==================== 유틸리티 ==================== */

function getRequiredProps_() {
  const sp = PropertiesService.getScriptProperties();
  const spreadsheetId = (sp.getProperty('SPREADSHEET_ID') || '').trim();
  const apiToken = (sp.getProperty('API_TOKEN') || '').trim();
  const geminiApiKey = (sp.getProperty('GEMINI_API_KEY') || '').trim();
  const geminiModel = (sp.getProperty('GEMINI_MODEL') || CONFIG.GEMINI_MODEL_DEFAULT).trim();
  const rawFallbacks = (sp.getProperty('GEMINI_FALLBACK_MODELS') || '').trim();

  const geminiFallbackModels = rawFallbacks
    ? rawFallbacks.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
    : CONFIG.GEMINI_FALLBACK_DEFAULT.slice();

  if (!spreadsheetId || !apiToken) {
    throw new Error('스크립트 속성(SPREADSHEET_ID, API_TOKEN)이 설정되지 않았습니다.');
  }
  return {
    spreadsheetId: spreadsheetId,
    apiToken: apiToken,
    geminiApiKey: geminiApiKey,
    geminiModel: geminiModel,
    geminiFallbackModels: geminiFallbackModels
  };
}

function getNutritionSheet_(spreadsheetId) {
  const ss = SpreadsheetApp.openById(spreadsheetId);
  return getNutritionSheetFromSs_(ss);
}

function getNutritionSheetFromSs_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error("스프레드시트에서 '" + CONFIG.SHEET_NAME + "' 탭을 찾을 수 없습니다.");
  return sheet;
}

function parseNumOrNull_(val) {
  if (val === '' || val === null || val === undefined || typeof val === 'boolean') return null;
  if (typeof val === 'number') return isFinite(val) ? val : null;
  const cleaned = String(val).replace(/[,+\s]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return isFinite(num) ? num : null;
}

function formatToday_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

function normalizeDateCell_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, CONFIG.TIMEZONE, 'yyyy-MM-dd');
  }
  const str = String(val || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : null;
}

function validateDateStr_(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) {
    throw new Error('날짜 형식이 올바르지 않습니다 (YYYY-MM-DD 필요).');
  }
}

function toFiniteNumber_(val, fieldName) {
  const num = Number(val);
  if (!isFinite(num) || num < 0) {
    throw new Error(fieldName + ' 값이 올바른 0 이상의 숫자가 아닙니다.');
  }
  return num;
}

function round1_(num) {
  return Math.round(num * 10) / 10;
}

function formatNow_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
