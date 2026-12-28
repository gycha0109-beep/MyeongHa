import { birthDateIssue, birthDateError, birthInputCopy, birthTimeCanonical } from './birth-input.js';
import { currentSajuSessionIdentity, clearSajuTabChart, readSajuTabChart, writeSajuTabChart, invalidateSajuBirthRevisionV1 } from './saju-tab-chart-cache.js';
import { ensureActiveBearer, getActiveBearer, invalidateGuestSession, invalidateMemberSession, readMemberSession, PRODUCT_AUTH_STORAGE_V1 } from './product-auth.js';
import { getUiLocale } from './ui-i18n.js';
import { resumePreviewHrefV1 } from './reading-preview-continuation.js';
import { readCurrentSajuBirthProfileV1, matchCurrentSajuBirthProfileV1 } from './saju-current-birth-authority.js';
import { mountSajuRadarV1, sajuRadarElementLabelV1, SAJU_RADAR_ELEMENT_COLORS_V1 } from './saju-five-elements-radar.js';

import {
  sajuPillarLabelV1, sajuElementLabelV1, sajuYinYangLabelV1,
  projectSajuPillarDisplayV1, sajuCompletenessLabelV1,
  sajuCurrentYearLabelV1, localizeSajuCopyV1,
} from './saju-calculation-locale.js';

const BIRTH_PROFILE_ID_KEY = 'myeongha.guestBirthProfileId.v1';
const BIRTH_PROFILE_ENDPOINT = '/api/birth-profiles';
const SAJU_CALCULATION_ENDPOINT = '/api/me/saju/calculation';
const STORED_BIRTH_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const ELEMENTS = ['목', '화', '토', '금', '수'];
const PILLARS = [
  ['year', '년주'],
  ['month', '월주'],
  ['day', '일주'],
  ['hour', '시주'],
];

function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing Saju hub element: ${id}`);
  return element;
}

function writeSessionValue(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    return;
  }
}

function removeSessionValue(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    return;
  }
}

function clearBirthSession() {
  clearSajuTabChart();
  removeSessionValue(BIRTH_PROFILE_ID_KEY);
}

function handleUnauthorized(activeBearer) {
  if (activeBearer?.kind === 'member') {
    invalidateMemberSession(activeBearer.token);
  } else if (activeBearer?.kind === 'guest') {
    invalidateGuestSession(activeBearer.token);
  }
  clearBirthSession();
}

function bearerHeaders(token, includeJson = false) {
  const headers = new Headers({ Accept: 'application/json' });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (includeJson) headers.set('Content-Type', 'application/json');
  return headers;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function unwrapSuccess(payload) {
  if (!payload || typeof payload !== 'object' || payload.ok !== true || !('data' in payload)) {
    throw new Error('API success envelope is malformed.');
  }
  return payload.data;
}

function readPublicErrorCode(payload) {
  return payload && typeof payload === 'object' && payload.error && typeof payload.error === 'object'
    ? payload.error.code
    : null;
}

function requestError(operation, status, code, message) {
  const error = new Error(message);
  error.operation = operation;
  error.status = status;
  error.code = code;
  return error;
}

async function createBirthProfile(token, request) {
  const response = await fetch(BIRTH_PROFILE_ENDPOINT, {
    method: 'POST',
    headers: bearerHeaders(token, true),
    credentials: 'same-origin',
    cache: 'no-store',
    body: JSON.stringify(request),
  });
  const payload = await readJson(response);
  if (!response.ok) {
    throw requestError('birth-create', response.status, readPublicErrorCode(payload), `Birth Profile create failed with status ${response.status}.`);
  }
  const data = unwrapSuccess(payload);
  if (!data || typeof data.birthProfileId !== 'string' || data.birthProfileId.length === 0) {
    throw new Error('Birth Profile create receipt is malformed.');
  }
  writeSessionValue(BIRTH_PROFILE_ID_KEY, data.birthProfileId);
  return data;
}

// The calculation endpoint independently authorizes the current subject/revision.
// Failure to fetch optional birth-summary labels must not discard real calculated pillars.
async function readDisplayBirthProfile(token) {
  try {
    return await readCurrentSajuBirthProfileV1(token);
  } catch (error) {
    if (error?.status === 401 || error?.status === 403) throw error;
    return null;
  }
}

async function calculateSaju(token) {
  const response = await fetch(SAJU_CALCULATION_ENDPOINT, {
    method: 'POST',
    headers: bearerHeaders(token),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const payload = await readJson(response);
  if (!response.ok) {
    throw requestError('saju-calculation', response.status, readPublicErrorCode(payload), `Saju calculation failed with status ${response.status}.`);
  }
  const data = unwrapSuccess(payload);
  if (!data || !data.calculation || typeof data.calculation !== 'object') {
    throw new Error('Saju calculation response is malformed.');
  }
  return data.calculation;
}

function selectedCalendarType() {
  const selected = document.querySelector('input[name="saju-calendar"]:checked');
  return selected?.value === 'lunar' ? 'lunar' : 'solar';
}

function digitsOnly(value, length) {
  return String(value ?? '').replace(/\D/gu, '').slice(0, length);
}

function setupBirthDateSegment(input, length, nextInput = null, previousInput = null) {
  input.addEventListener('input', () => {
    const normalized = digitsOnly(input.value, length);
    if (input.value !== normalized) input.value = normalized;
    showBirthDateValidity();
    if (nextInput && normalized.length === length && !input.parentElement.hasAttribute('aria-invalid')) nextInput.focus();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Backspace' && input.value.length === 0 && previousInput) {
      event.preventDefault();
      previousInput.focus();
      previousInput.setSelectionRange(previousInput.value.length, previousInput.value.length);
    }
  });
}

function setupBirthDateInputs() {
  const year = byId('saju-birth-year');
  const month = byId('saju-birth-month');
  const day = byId('saju-birth-day');
  setupBirthDateSegment(year, 4, month);
  setupBirthDateSegment(month, 2, day, year);
  setupBirthDateSegment(day, 2, null, month);
}

function currentBirthDateParts() {
  return ['year','month','day'].map(part => byId('saju-birth-' + part).value);
}

function showBirthDateValidity() {
  const parts = currentBirthDateParts();
  const [year,month,day] = parts;
  const issue = year.length === 4 && (Number(year) < 1800 || Number(year) > new Date().getFullYear()) ? 'year' :
    month.length === 2 && (Number(month) < 1 || Number(month) > 12) ? 'month' :
    day.length === 2 && (Number(day) < 1 || Number(day) > (selectedCalendarType() === 'lunar' ? 30 : 31)) ? 'day' :
    year.length === 4 && month.length && day.length ? birthDateIssue(...parts, selectedCalendarType()) : null;
  const group = byId('saju-birth-year').parentElement;
  if (issue) { group.setAttribute('aria-invalid','true'); setFormError(birthDateError(issue,getUiLocale())); }
  else if (group.hasAttribute('aria-invalid')) { group.removeAttribute('aria-invalid'); setFormError(''); }
}

function birthValidationError(message) {
  const error = new Error(message);
  error.birthValidation = true;
  return error;
}

function buildBirthDate(calendarType) {
  const [year,month,day] = currentBirthDateParts();
  const issue = birthDateIssue(year,month,day,calendarType);
  if (issue) throw birthValidationError(birthDateError(issue,getUiLocale()));
  return `${year}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`;
}

function syncBirthControls() {
  const unknown = byId('saju-time-unknown');
  for (const part of ['period','hour','minute']) {
    const input = byId('saju-birth-time-' + part);
    input.disabled = unknown.checked;
    input.required = !unknown.checked;
    if (unknown.checked) input.setCustomValidity('');
  }
  showBirthDateValidity();

  const lunar = selectedCalendarType() === 'lunar';
  const leap = byId('saju-leap-month');
  leap.disabled = !lunar;
  if (!lunar) leap.checked = false;
  byId('saju-leap-wrap').hidden = !lunar;
}

function buildBirthRequest() {
  const calendarType = selectedCalendarType();
  const birthDate = buildBirthDate(calendarType);
  const timeKnown = !byId('saju-time-unknown').checked;
  const birthTime = timeKnown ? birthTimeCanonical(...['period','hour','minute'].map(part=>byId('saju-birth-time-'+part).value)) : null;
  const sexValue = document.querySelector('input[name="saju-birth-sex"]:checked')?.value;
  if (sexValue !== 'male' && sexValue !== 'female') throw new Error('성별 입력을 확인해 주세요.');

  if (timeKnown && !birthTime) throw birthValidationError(birthInputCopy(getUiLocale()).timeError);
  if (!byId('saju-birth-privacy-consent').checked) throw birthValidationError(birthInputCopy(getUiLocale()).consentError);

  return Object.freeze({
    label: null,
    input: Object.freeze({
      calendarType,
      birthDate,
      birthTime,
      timeKnown,
      isLeapMonth: calendarType === 'lunar' ? byId('saju-leap-month').checked : false,
      sex: sexValue,
    }),
  });
}

function setState(state, message = '') {
  const status = byId('saju-status');
  const retry = byId('saju-calculation-retry');
  retry.hidden = state !== 'error';
  const empty = byId('saju-empty');
  const hub = byId('saju-hub');
  status.dataset.state = state;
  status.hidden = state !== 'loading' && !message;
  status.textContent = message || '당신의 사주를 펼치고 있습니다…';
  empty.hidden = state !== 'empty';
  const reviewCatalog = hub.querySelector('[data-local-catalog-review]');
  if (state !== 'ready') {
    lastRenderedSajuSnapshot = null;
    lastRenderedBirthProfile = null;
  }
  hub.hidden = state !== 'ready' && !reviewCatalog;
  hub.classList.toggle('saju-local-catalog-only',state !== 'ready' && Boolean(reviewCatalog));
}

function setFormError(message) {
  const error = byId('saju-form-error');
  error.hidden = !message;
  error.textContent = message;
}

function resolvedPillar(state) {
  return state && typeof state === 'object' && state.status === 'resolved' && state.value && typeof state.value === 'object'
    ? state.value
    : null;
}

function pillarDisplay(state, locale = getUiLocale()) {
  return projectSajuPillarDisplayV1(state, locale);
}

function renderPillars(snapshot) {
  const grid = byId('saju-pillar-grid');
  grid.replaceChildren();

  for (const [key, label] of PILLARS) {
    const state = snapshot?.pillars?.[key];
    const display = pillarDisplay(state);
    const card = document.createElement('div');
    card.className = `saju-pillar${key === 'day' ? ' is-day' : ''}`;
    card.dataset.sajuPillarKey = key;
    // Keep source display facts on the already-authorized UI nodes to permit
    // locale switches without recalculating or making a new network request.

    const cardLabel = document.createElement('span');
    cardLabel.className = 'saju-pillar-label';
    cardLabel.textContent = sajuPillarLabelV1(key, getUiLocale()) ?? label;

    const value = document.createElement('div');
    value.className = 'saju-pillar-value';
    const strong = document.createElement('strong');
    const resolved = resolvedPillar(state);
    if (resolved) {
      for (const partKey of ['stem', 'branch']) {
        const part = resolved[partKey];
        const character = document.createElement('span');
        character.className = 'saju-pillar-hanja';
        character.dataset.sajuPartElement = ELEMENTS.includes(part?.element) ? part.element : '';
        character.dataset.sajuPartKind = partKey;
        character.dataset.sajuElementLabel = part?.element ? sajuElementLabelV1(part.element, getUiLocale()) : '';
        character.style.setProperty('--saju-element-color',
          SAJU_RADAR_ELEMENT_COLORS_V1[part?.element] ?? '#c9a98a');
        character.textContent = part?.hanja || part?.value || '—';
        strong.append(character);
      }
    } else {
      strong.textContent = display.characters;
    }
    strong.dataset.sajuSourceCharacters = display.characters;
    const text = document.createElement('span');
    text.textContent = display.text;
    text.dataset.sajuKo = pillarDisplay(state, 'ko-KR').text;
    text.dataset.sajuJa = pillarDisplay(state, 'ja-JP').text;
    text.dataset.sajuZh = pillarDisplay(state, 'zh-TW').text;
    text.dataset.sajuEn = pillarDisplay(state, 'en-US').text;
    text.dataset.sajuCn = pillarDisplay(state, 'zh-CN').text;
    value.append(strong, text);

    const meta = document.createElement('span');
    meta.className = 'saju-pillar-meta';
    // Unresolved server reason codes remain in the snapshot, never in the customer UI.
    const displayMeta = (locale) => state?.status === 'unresolved'
      ? localizeSajuCopyV1('계산 정보 없음', locale) : pillarDisplay(state, locale).meta;
    meta.textContent = displayMeta(getUiLocale());
    meta.dataset.sajuKo = displayMeta('ko-KR');
    meta.dataset.sajuJa = displayMeta('ja-JP');
    meta.dataset.sajuZh = displayMeta('zh-TW');
    meta.dataset.sajuEn = displayMeta('en-US');
    meta.dataset.sajuCn = displayMeta('zh-CN');
    card.append(cardLabel, value, meta);
    grid.append(card);
  }
}

function countElements(snapshot) {
  const counts = Object.fromEntries(ELEMENTS.map((element) => [element, 0]));
  for (const [key] of PILLARS) {
    const pillar = resolvedPillar(snapshot?.pillars?.[key]);
    if (!pillar) continue;
    for (const part of [pillar.stem, pillar.branch]) {
      if (part && ELEMENTS.includes(part.element)) counts[part.element] += 1;
    }
  }
  return counts;
}

let selectedSajuElement = null;
let lastRenderedSajuSnapshot = null;

function selectedElementExplanation(element, locale = getUiLocale()) {
  const name = sajuRadarElementLabelV1(element, locale);
  if (locale === 'en-US') return `Highlighting stems and branches belonging to ${name} in the Four Pillars tab.`;
  if (locale === 'ja-JP') return `${name}に対応する天干・地支を四柱八字で強調します。`;
  if (locale === 'zh-TW') return `已在四柱八字中標示屬於${name}的天干與地支。`;
  if (locale === 'zh-CN') return `已在四柱八字中标示属于${name}的天干与地支。`;
  return `${name}에 해당하는 천간·지지를 사주팔자에서 강조합니다.`;
}

function defaultElementExplanation(locale = getUiLocale()) {
  if (locale === 'en-US') return 'Choose an element to highlight the matching stems and branches.';
  if (locale === 'ja-JP') return '五行を選ぶと、対応する天干・地支が強調されます。';
  if (locale === 'zh-TW') return '選擇五行，可在四柱八字中標示對應的天干與地支。';
  if (locale === 'zh-CN') return '选择五行，可在四柱八字中标示对应的天干与地支。';
  return '오행을 선택하면 관련 천간·지지를 명식에서 강조합니다.';
}

function syncSajuElementSelection() {
  const selected = selectedSajuElement;
  const pillars = document.getElementById('saju-pillar-grid');
  if (!pillars) return;
  pillars.dataset.sajuSelectedElement = selected ?? '';
  for (const part of pillars.querySelectorAll('[data-saju-part-element]')) {
    part.classList.toggle('is-element-match',
      Boolean(selected) && part.dataset.sajuPartElement === selected);
  }
  for (const card of pillars.querySelectorAll('[data-saju-pillar-key]')) {
    card.classList.toggle('is-element-linked', Boolean(card.querySelector('.is-element-match')));
  }
  for (const control of document.querySelectorAll('[data-saju-element-select]')) {
    const chosen = control.dataset.sajuElementSelect === selected;
    control.classList.toggle('is-selected', chosen);
    control.setAttribute('aria-pressed', String(chosen));
  }
  const note = document.getElementById('saju-pillar-selection-note');
  if (note) {
    note.hidden = !selected;
    note.textContent = selected ? selectedElementExplanation(selected) : '';
  }
  const feedback = document.getElementById('saju-element-feedback');
  if (feedback) feedback.textContent = selected
    ? selectedElementExplanation(selected) : defaultElementExplanation();
}

function chooseSajuElement(element) {
  selectedSajuElement = selectedSajuElement === element ? null : element;
  syncSajuElementSelection();
  document.dispatchEvent(new CustomEvent('myeongha:saju-element-selected', {
    detail: { element: selectedSajuElement },
  }));
}

function renderElements(snapshot) {
  const choicesRoot = byId('saju-element-bars');
  const chartRoot = byId('saju-element-radar');
  const counts = countElements(snapshot);
  mountSajuRadarV1({
    document,
    chartRoot,
    choicesRoot,
    counts,
    locale: getUiLocale(),
    selectedElement: selectedSajuElement,
    onSelect: chooseSajuElement,
  });
  syncSajuElementSelection();
}

function formatBirthSummary(profile, locale = 'ko-KR') {
  const input = profile?.currentRevision?.input;
  if (!input || typeof input !== 'object') return localizeSajuCopyV1('확인 불가',locale);
  const date = typeof input.birthDate === 'string' ? input.birthDate.replaceAll('-', '.') : null;
  const time = input.timeKnown && typeof input.birthTime === 'string' ? input.birthTime.slice(0, 5) : localizeSajuCopyV1('시간 모름',locale);
  const calendar = input.calendarType === 'lunar' ? localizeSajuCopyV1('음력',locale) : input.calendarType === 'solar' ? localizeSajuCopyV1('양력',locale) : null;
  return [date, time, calendar].filter(Boolean).join(' · ') || localizeSajuCopyV1('확인 불가',locale);
}

let lastRenderedBirthProfile = null;

// Present only server-owned Birth Profile facts; never invent birthplace or sex.
function renderBirthDetails(profile, locale = getUiLocale()) {
  const input = profile?.currentRevision?.input;
  const byLocale = (ko, ja, tw, en, cn) => ({
    'ko-KR': ko, 'ja-JP': ja, 'zh-TW': tw, 'en-US': en, 'zh-CN': cn,
  })[locale] ?? ko;
  const missing = byLocale('확인 불가', '確認できません', '無法確認', 'Cannot verify', '无法确认');
  const unavailable = byLocale('제공되지 않음', '入力項目なし', '未提供', 'Not provided', '未提供');
  const sourceDate = typeof input?.birthDate === 'string' && STORED_BIRTH_DATE_PATTERN.test(input.birthDate)
    ? input.birthDate : null;
  const dateParts = sourceDate?.split('-').map(Number);
  const date = dateParts
    ? byLocale(`${dateParts[0]}년 ${dateParts[1]}월 ${dateParts[2]}일`,
      `${dateParts[0]}年${dateParts[1]}月${dateParts[2]}日`,
      `${dateParts[0]}年${dateParts[1]}月${dateParts[2]}日`,
      `${['January','February','March','April','May','June','July','August','September','October','November','December'][dateParts[1] - 1] ?? dateParts[1]} ${dateParts[2]}, ${dateParts[0]}`,
      `${dateParts[0]}年${dateParts[1]}月${dateParts[2]}日`)
    : missing;
  const calendar = input?.calendarType === 'lunar'
    ? byLocale('음력', '旧暦', '農曆', 'Lunar', '农历')
    : input?.calendarType === 'solar' ? byLocale('양력', '新暦', '國曆', 'Solar', '公历') : missing;
  const time = input?.timeKnown === false ? byLocale('시간 모름', '時刻不明', '時間不詳', 'Unknown time', '时间不详') :
    typeof input?.birthTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/u.test(input.birthTime)
      ? (() => {
          const [hour, minute] = input.birthTime.slice(0,5).split(':').map(Number);
          return byLocale(`${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시 ${String(minute).padStart(2, '0')}분`,
            `${hour}:${String(minute).padStart(2, '0')}`, `${hour}:${String(minute).padStart(2, '0')}`,
            `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`,
            `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
        })() : missing;
  const sex = input?.sex === 'female' ? byLocale('여성', '女性', '女性', 'Female', '女性') :
    input?.sex === 'male' ? byLocale('남성', '男性', '男性', 'Male', '男性') :
    input?.sex === 'unspecified' || input?.sex === null ? byLocale('미입력', '未指定', '未指定', 'Not specified', '未指定') : missing;
  const place = typeof input?.birthPlace === 'string' && input.birthPlace.trim()
    ? input.birthPlace.trim() : unavailable;
  byId('saju-birth-date-display').textContent = date;
  byId('saju-birth-time-display').textContent = time;
  byId('saju-birth-sex-display').textContent = sex;
  byId('saju-birth-place-display').textContent = place;
  byId('saju-birth-calendar-display').textContent = input?.calendarType === 'lunar' && input.isLeapMonth === true
    ? `${calendar} · ${byLocale('윤달', '閏月', '閏月', 'Leap month', '闰月')}` : calendar;
}

function retranslateCalculatedSaju() {
  const hub = document.getElementById('saju-hub');
  if (!hub || hub.hidden) return;
  const locale = getUiLocale();
  const suffix = { 'ko-KR': 'Ko', 'ja-JP': 'Ja', 'zh-TW': 'Zh', 'en-US': 'En', 'zh-CN': 'Cn' }[locale] ?? 'Ko';
  for (const card of hub.querySelectorAll('[data-saju-pillar-key]')) {
    const key = card.dataset.sajuPillarKey;
    const label = card.querySelector('.saju-pillar-label');
    if (label) label.textContent = sajuPillarLabelV1(key,locale) ?? label.textContent;
    const text = card.querySelector('.saju-pillar-value > span');
    if (text) text.textContent = text.dataset['saju' + suffix] ?? text.textContent;
    for (const part of card.querySelectorAll('[data-saju-part-element]')) {
      part.dataset.sajuElementLabel = sajuElementLabelV1(part.dataset.sajuPartElement, locale);
    }
    const meta = card.querySelector('.saju-pillar-meta');
    if (meta) meta.textContent = meta.dataset['saju' + suffix] ?? meta.textContent;
  }
  if (lastRenderedSajuSnapshot) renderElements(lastRenderedSajuSnapshot);
  const dayMaster = byId('saju-day-master');
  dayMaster.textContent = locale === 'ko-KR' ? dayMaster.dataset.sajuKo : dayMaster.dataset.sajuIntl;
  const meta = byId('saju-day-master-meta');
  meta.textContent = meta.dataset.sajuElement
    ? `${sajuElementLabelV1(meta.dataset.sajuElement,locale)} · ${sajuYinYangLabelV1(meta.dataset.sajuYinYang || '음양 미확인',locale)}`
    : localizeSajuCopyV1('일주가 확정될 때 표시됩니다.',locale);
  const completeness = byId('saju-completeness-title');
  completeness.textContent = sajuCompletenessLabelV1(Number(completeness.dataset.sajuResolvedCount),completeness.dataset.sajuComplete === 'true',locale);
  completeness.hidden = completeness.dataset.sajuComplete === 'true';
  byId('saju-completeness-copy').textContent = localizeSajuCopyV1(
    byId('saju-completeness-copy').dataset.sajuTimeKnown === 'false'
      ? '출생시간을 모르는 입력으로 계산되어 시주 등 일부 사실이 제한될 수 있습니다.'
      : '네 기둥 계산 완료',
    locale,
  );
  const birthSummary = byId('saju-birth-summary');
  birthSummary.textContent = birthSummary.dataset['saju' + suffix] ?? birthSummary.textContent;
  renderBirthDetails(lastRenderedBirthProfile, locale);
  byId('saju-flow-year').textContent = sajuCurrentYearLabelV1(new Date().getFullYear(),locale);
}

function renderCalculation(calculation, profile) {
  lastRenderedBirthProfile = profile;
  const snapshot = calculation?.snapshot;
  if (!snapshot || typeof snapshot !== 'object') throw new Error('Saju snapshot is unavailable.');
  selectedSajuElement = null;
  lastRenderedSajuSnapshot = snapshot;
  renderPillars(snapshot);
  renderElements(snapshot);
  document.dispatchEvent(new CustomEvent('myeongha:saju-element-selected', {
    detail: { element: null },
  }));

  const day = resolvedPillar(snapshot.pillars?.day);
  const dayStem = day?.stem;
  const dayMaster = byId('saju-day-master');
  const dayMasterMeta = byId('saju-day-master-meta');
  dayMaster.dataset.sajuKo = dayStem ? `${dayStem.hanja || ''}${dayStem.value || ''}` || '—' : '—';
  dayMaster.dataset.sajuIntl = dayStem ? dayStem.hanja || '—' : '—';
  dayMasterMeta.dataset.sajuElement = dayStem?.element ?? '';
  dayMasterMeta.dataset.sajuYinYang = dayStem?.yinYang ?? '';

  const completeness = snapshot.completeness;
  const resolvedCount = PILLARS.filter(([key]) => resolvedPillar(snapshot.pillars?.[key])).length;
  byId('saju-completeness-title').dataset.sajuResolvedCount = String(resolvedCount);
  byId('saju-completeness-title').dataset.sajuComplete = completeness?.fullyResolved ? 'true' : 'false';
  byId('saju-completeness-copy').dataset.sajuTimeKnown = completeness?.birthTimeKnown === false ? 'false' : 'true';

  const birthSummary = byId('saju-birth-summary');
  birthSummary.textContent = formatBirthSummary(profile);
  birthSummary.dataset.sajuKo = birthSummary.textContent;
  // The date and time remain identical; only calendar/unknown-time labels change.
  birthSummary.dataset.sajuJa = formatBirthSummary(profile, 'ja-JP');
  birthSummary.dataset.sajuZh = formatBirthSummary(profile, 'zh-TW');
  birthSummary.dataset.sajuEn = formatBirthSummary(profile, 'en-US');
  birthSummary.dataset.sajuCn = formatBirthSummary(profile, 'zh-CN');
  setState('ready');
  retranslateCalculatedSaju();
}

function storedProfileHasSupportedBirthDate(profile) {
  const birthDate = profile?.currentRevision?.input?.birthDate;
  return typeof birthDate === 'string' && STORED_BIRTH_DATE_PATTERN.test(birthDate);
}

function showCalculationUnavailable() {
  setState('error', '출생정보는 저장되어 있습니다. 다시 입력하지 말고 계산 재시도 버튼으로 결과를 확인해 주세요.');
}

let loadGeneration = 0;
let displayedMemberSession = null;
let expiryTimer;
function memberSessionSafely() {
  try { return readMemberSession(); } catch { return null; }
}
function watchDisplayedSession(session) {
  clearTimeout(expiryTimer);
  displayedMemberSession = currentSajuSessionIdentity(session);
  if (displayedMemberSession) {
    expiryTimer = setTimeout(onAuthChanged, Math.max(0, displayedMemberSession.expiresAt - Date.now()));
  }
}
function onAuthChanged() {
  if (!displayedMemberSession) return;
  const current = currentSajuSessionIdentity(memberSessionSafely());
  if (!current || current.userId !== displayedMemberSession.userId || current.sessionId !== displayedMemberSession.sessionId) {
    clearSajuTabChart();
    watchDisplayedSession(null);
    setState('empty');
    void loadExistingSaju();
  } else {
    watchDisplayedSession(memberSessionSafely());
  }
}
function stillCurrentBearer(bearer) {
  const current = memberSessionSafely();
  return bearer.kind === 'member' ? current?.accessToken === bearer.token &&
    Date.parse(current.expiresAt) > Date.now() : !current;
}

async function loadExistingSaju() {
  const generation = ++loadGeneration;
  const cached = readSajuTabChart(memberSessionSafely());
  if (cached) {
    try {
      renderCalculation(cached.calculation, cached.profile);
      watchDisplayedSession(memberSessionSafely());
    } catch {
      clearSajuTabChart();
      setState('loading');
    }
  } else setState('loading');
  let activeBearer;
  try {
    activeBearer = await getActiveBearer();
    if (generation !== loadGeneration) return;
  } catch {
    if (generation !== loadGeneration) return;
    clearSajuTabChart();
    setState('error', '현재 등록된 출생정보를 확인하지 못했습니다. 잠시 후 새로고침해 주세요.');
    return;
  }
  if (!activeBearer) {
    clearSajuTabChart();
    setState('empty');
    return;
  }

  const { token } = activeBearer;
  let profile = null;
  if (!cached || activeBearer.kind !== 'member' || !stillCurrentBearer(activeBearer)) setState('loading', '당신의 사주를 펼치고 있습니다…');

  try {
    profile = await readDisplayBirthProfile(token);
    if (generation !== loadGeneration) return;
    if (!stillCurrentBearer(activeBearer)) { clearSajuTabChart(); setState('empty'); return; }
    if (cached && profile?.currentRevision?.revisionId !== cached.calculation.birthRevisionRef) {
      clearSajuTabChart();
      setState('loading');
    }

    if (profile && !storedProfileHasSupportedBirthDate(profile)) {
      clearBirthSession();
      setState('empty', '이전 세션의 생년월일 형식이 올바르지 않아 입력 상태를 초기화했습니다. 네 자리 연도로 다시 입력해 주세요.');
      return;
    }

    const calculation = await calculateSaju(token);
    if (generation !== loadGeneration) return;
    if (!stillCurrentBearer(activeBearer)) { clearSajuTabChart(); setState('empty'); return; }
    const matchingProfile = matchCurrentSajuBirthProfileV1(profile, calculation);
    renderCalculation(calculation, matchingProfile);
    if (activeBearer.kind === 'member') {
      writeSajuTabChart(memberSessionSafely(), matchingProfile, calculation);
      watchDisplayedSession(memberSessionSafely());
    }
    if (!matchingProfile) {
      setState('ready', '현재 출생 정보를 불러올 수 없습니다. 확인되지 않은 값을 대신 표시하지 않습니다.');
    }

  } catch (error) {
    if (generation !== loadGeneration) return;
    clearSajuTabChart();
    if (error?.status === 401) {
      handleUnauthorized(activeBearer);
      setState('empty');
      return;
    }
    if (error?.operation === 'saju-calculation' && (error?.status === 404 || error?.code === 'NOT_FOUND')) {
      if (profile) setState('error', '등록된 출생정보가 있지만 현재 자기 명식 계산 대상과 연결되지 않았습니다. 잠시 후 다시 확인해 주세요.');
      else setState('empty');
      return;
    }
    if (error?.operation === 'saju-calculation') {
      showCalculationUnavailable();
      return;
    }
    setState('error', '현재 등록된 출생정보를 확인하지 못했습니다. 잠시 후 새로고침해 주세요.');
  }
}

async function submitBirthProfile(event) {
  event.preventDefault();
  ++loadGeneration;
  clearSajuTabChart();
  setFormError('');
  const button = byId('saju-create-button');
  const label = button.querySelector('span:first-child');
  button.disabled = true;
  label.textContent = '명식을 계산하는 중…';
  let profileCreated = false;
  let activeBearer = null;

  try {
    const request = buildBirthRequest();
    activeBearer = await ensureActiveBearer();
    const token = activeBearer.token;
    await createBirthProfile(token, request);
    invalidateSajuBirthRevisionV1();
    profileCreated = true;
    const calculation = await calculateSaju(token);
    const profile = await readDisplayBirthProfile(token);
    const matchingProfile = matchCurrentSajuBirthProfileV1(profile, calculation);
    if (!stillCurrentBearer(activeBearer)) { setState('empty'); return; }
    renderCalculation(calculation, matchingProfile);
    if (activeBearer.kind === 'member') {
      writeSajuTabChart(memberSessionSafely(), matchingProfile, calculation);
      watchDisplayedSession(memberSessionSafely());
    }
    if (!matchingProfile) {
      setState('ready', '현재 출생 정보를 불러올 수 없습니다. 확인되지 않은 값을 대신 표시하지 않습니다.');
    }

    const continuedPreview = resumePreviewHrefV1(window.location.search);
    if (continuedPreview) window.location.assign(continuedPreview);
  } catch (error) {
    if (error?.status === 401) {
      handleUnauthorized(activeBearer);
      setFormError('현재 세션을 확인할 수 없습니다. 다시 시도해 주세요.');
      return;
    }
    if (profileCreated && error?.operation === 'saju-calculation') {
      showCalculationUnavailable();
      return;
    }

    if (error?.operation === 'birth-create' && error?.code === 'INVALID_REQUEST') {
      setFormError('입력값을 처리하지 못했습니다. 생년월일·출생시간을 확인하고, 이미 등록한 적이 있다면 새로고침해 주세요.');
      return;
    }
    if (error?.code === 'NOT_FOUND') {
      setFormError('현재 세션에서는 자기 명식록을 만들 수 없습니다.');
      return;
    }
    if (error?.birthValidation) { setFormError(error.message); return; }
    if (error instanceof Error && /입력|연도|월|일|시간|생년월일/u.test(error.message)) {
      setFormError(error.message);
      return;
    }
    setFormError('사주 입력을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  } finally {
    button.disabled = false;
    label.textContent = '내 사주 만들기';
  }
}


let initialized = false;
export function initializeSajuHub() {
if (initialized) return;
initialized = true;
document.addEventListener('myeongha:localechange', retranslateCalculatedSaju);
window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent, onAuthChanged);
window.addEventListener('storage', onAuthChanged);
window.addEventListener('pageshow', (event) => { if (event.persisted) { onAuthChanged(); void loadExistingSaju(); } });
setupBirthDateInputs();
byId('saju-time-unknown').addEventListener('change', syncBirthControls);
for (const input of document.querySelectorAll('input[name="saju-calendar"]')) {
  input.addEventListener('change', syncBirthControls);
}
byId('saju-birth-form').addEventListener('submit', submitBirthProfile);
byId('saju-calculation-retry').addEventListener('click', () => void loadExistingSaju());

syncBirthControls();
void loadExistingSaju();
}
