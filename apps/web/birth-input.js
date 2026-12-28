export function birthTimeCanonical(period, hourText, minuteText) {
  if (!['am', 'pm'].includes(period) || !/^(?:[1-9]|1[0-2])$/u.test(hourText ?? '') || !/^[0-9]{1,2}$/u.test(minuteText ?? '')) return null;
  const minute = Number(minuteText);
  if (minute > 59) return null;
  const hour = Number(hourText) % 12 + (period === 'pm' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function birthTimeParts(value) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d(?:[:].*)?$/u.test(value)) return { period: '', hour: '', minute: '' };
  const [hour, minute] = value.slice(0, 5).split(':');
  return { period: Number(hour) >= 12 ? 'pm' : 'am', hour: String(Number(hour) % 12 || 12), minute };
}

export function birthDateIssue(yearText, monthText, dayText, calendarType, today = new Date()) {
  if (!/^\d{4}$/u.test(yearText) || Number(yearText) < 1800 || Number(yearText) > today.getFullYear()) return 'year';
  if (!/^\d{1,2}$/u.test(monthText) || Number(monthText) < 1 || Number(monthText) > 12) return 'month';
  if (!/^\d{1,2}$/u.test(dayText) || Number(dayText) < 1 || Number(dayText) > (calendarType === 'lunar' ? 30 : 31)) return 'day';
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  if (calendarType !== 'lunar') {
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return 'day';
    if (date > today) return 'future';
  }
  return null;
}

export function birthInputCopy(locale) {
  const copy = {
    'ko-KR': ['오전','오후','오전/오후','시','분','출생시간을 오전/오후, 1~12시, 0~59분으로 입력해 주세요.','출생 연도를 1800년부터 올해 사이로 입력해 주세요.','출생 월을 1~12월 사이로 입력해 주세요.','실제로 존재하는 출생일을 입력해 주세요.','미래 날짜는 출생일로 입력할 수 없습니다.','사주 계산을 위한 개인정보 수집·이용에 동의합니다. (필수)','개인정보처리방침','개인정보 수집·이용에 동의해 주세요.'],
    'en-US': ['AM','PM','AM/PM','Hour','Minute','Enter AM or PM, an hour from 1 to 12 and minutes from 0 to 59.','Enter a birth year between 1800 and this year.','Enter a birth month from 1 to 12.','Enter a valid birth day.','A birth date cannot be in the future.','I consent to the collection and use of personal information for Saju calculations. (Required)','Privacy Policy','Please consent to the collection and use of personal information.'],
    'ja-JP': ['午前','午後','午前/午後','時','分','午前・午後、1〜12時、0〜59分を入力してください。','出生年は1800年から今年までの範囲で入力してください。','出生月は1〜12月を入力してください。','実在する出生日を入力してください。','未来の日付を出生日には指定できません。','四柱推命の計算に必要な個人情報の収集・利用に同意します。（必須）','プライバシーポリシー','個人情報の収集・利用に同意してください。'],
    'zh-TW': ['上午','下午','上午/下午','時','分','請選擇上午或下午、1至12時，並輸入0至59分。','請輸入1800年至今年之間的出生年份。','請輸入1至12月的出生月份。','請輸入實際存在的出生日期。','出生日期不可為未來日期。','我同意為八字計算收集及使用個人資料。（必填）','隱私權政策','請同意收集及使用個人資料。'],
    'zh-CN': ['上午','下午','上午/下午','时','分','请选择上午或下午、1至12时，并输入0至59分。','请输入1800年至今年之间的出生年份。','请输入1至12月的出生月份。','请输入实际存在的出生日期。','出生日期不可为未来日期。','我同意为八字计算收集及使用个人信息。（必填）','隐私政策','请同意收集及使用个人信息。'],
  };
  const [am,pm,period,hour,minute,timeError,yearError,monthError,dayError,futureError,consent,privacy,consentError] = copy[locale] ?? copy['ko-KR'];
  const items = {'ko-KR':'수집 항목: 생년월일, 출생시간(아는 경우), 달력 기준, 성별','en-US':'Collected: birth date, birth time (if known), calendar system and sex.','ja-JP':'収集項目：生年月日、出生時刻（分かる場合）、暦の種類、性別。','zh-TW':'收集項目：出生日期、出生時間（如知悉）、曆法及性別。','zh-CN':'收集项目：出生日期、出生时间（如已知）、历法及性别。'};
  return {am,pm,period,hour,minute,timeError,yearError,monthError,dayError,futureError,consent,privacy,consentError,items:items[locale]??items['ko-KR']};
}

export function birthDateError(issue, locale) {
  const copy = birthInputCopy(locale);
  return issue ? copy[`${issue}Error`] : '';
}
