// n8n Code 노드 (JavaScript, Mode: Run Once for Each Item)
// 견적 요청 메일이 '영업일 기준 7일 이내'로 급한지 판단한다.
// 입력: Gmail Trigger의 date(받은 날짜)와 text(본문)
// 출력: 희망일, 영업일수, 긴급, 이유

// 2026~2027년 한국 공휴일 (대체공휴일, 선거일, 노동절·제헌절 포함)
const HOLIDAYS = new Set([
  // 2026
  '2026-01-01', '2026-02-16', '2026-02-17', '2026-02-18', '2026-03-01', '2026-03-02',
  '2026-05-01', '2026-05-05', '2026-05-24', '2026-05-25', '2026-06-03', '2026-06-06',
  '2026-07-17', '2026-08-15', '2026-08-17', '2026-09-24', '2026-09-25', '2026-09-26',
  '2026-10-03', '2026-10-05', '2026-10-09', '2026-12-25',
  // 2027
  '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01',
  '2027-05-01', '2027-05-03', '2027-05-05', '2027-05-13', '2027-06-06', '2027-07-17',
  '2027-07-19', '2027-08-15', '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16',
  '2027-10-03', '2027-10-04', '2027-10-09', '2027-10-11', '2027-12-25', '2027-12-27',
]);

const LIMIT_DAYS = 7;

// 날짜를 'YYYY-MM-DD' 글자로 (시간대 영향 없이 UTC 기준으로 계산)
function ymd(d) {
  return d.toISOString().slice(0, 10);
}

// 받은 시각을 한국 날짜(자정)로 바꾼다
function toKoreaDate(value) {
  const t = new Date(value);
  if (isNaN(t)) return null;
  const k = new Date(t.getTime() + 9 * 60 * 60 * 1000); // UTC+9
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()));
}

// 본문에서 "12/15", "12월 15일" 형태의 날짜를 찾는다
function findWishDate(text, received) {
  const patterns = [
    /(\d{1,2})\s*\/\s*(\d{1,2})/,          // 12/15
    /(\d{1,2})\s*월\s*(\d{1,2})\s*일/,      // 12월 15일
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (!m) continue;
    const month = Number(m[1]);
    const day = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    let year = received.getUTCFullYear();
    let wish = new Date(Date.UTC(year, month - 1, day));
    // 받은 날보다 앞 날짜면 다음 해로 본다 (예: 12월에 받은 "1/10")
    if (wish < received) wish = new Date(Date.UTC(year + 1, month - 1, day));
    return { wish, matched: m[0] };
  }
  return null;
}

// 받은 다음 날부터 희망일까지, 주말·공휴일을 뺀 영업일 수
function countBusinessDays(from, to) {
  let count = 0;
  const d = new Date(from.getTime());
  while (d < to) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay(); // 0=일, 6=토
    if (dow !== 0 && dow !== 6 && !HOLIDAYS.has(ymd(d))) count++;
  }
  return count;
}

const mail = $('Gmail Trigger').item.json;
const received = toKoreaDate(mail.date);
const text = String(mail.text || '');

let result;
if (!received) {
  result = { 희망일: '', 영업일수: '', 긴급: '판단불가', 이유: '받은 날짜를 읽지 못함' };
} else {
  const found = findWishDate(text, received);
  if (!found) {
    result = {
      희망일: '',
      영업일수: '',
      긴급: '판단불가',
      이유: '본문에서 "12/15", "12월 15일" 같은 날짜를 찾지 못함',
    };
  } else {
    const days = countBusinessDays(received, found.wish);
    result = {
      희망일: ymd(found.wish),
      영업일수: days,
      긴급: days <= LIMIT_DAYS ? '예' : '아니오',
      이유: `본문 "${found.matched}" → 받은 날(${ymd(received)}) 다음 날부터 영업일 ${days}일 (기준 ${LIMIT_DAYS}일)`,
    };
  }
}

return { json: { ...$json, 영업일판단: result } };
