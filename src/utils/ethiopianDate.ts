import type { Language } from '../types';

export interface EthiopianDateParts {
  year: number;
  month: number; // 1..13 (Pagume = 13)
  day: number; // 1..30 (Pagume = 1..5 or 6)
}

const ETH_MONTHS_EN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
];

const ETH_MONTHS_AM = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜን',
];

const ETH_MONTHS_OM = [
  'Fulbaana',
  'Onkololeessa',
  'Sadaasa',
  'Muddee',
  'Amajjii',
  'Guraandhala',
  'Bitootessa',
  'Ebla',
  'Caamsaa',
  'Waxabajjii',
  'Adoolessa',
  'Hagayya',
  'Qaammee',
];

const ETH_EPOCH_JDN = 1723856;

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Converts a Gregorian calendar date (year, month 1..12, day 1..31) to the Ethiopian calendar.
 */
export function gregorianToEthiopian(
  year: number,
  month: number,
  day: number
): EthiopianDateParts {
  const jdn = gregorianToJdn(year, month, day);
  const r = (jdn - ETH_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const ethYear =
    4 * Math.floor((jdn - ETH_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const ethMonth = Math.floor(n / 30) + 1;
  const ethDay = (n % 30) + 1;
  return { year: ethYear, month: ethMonth, day: ethDay };
}

export function getEthiopianMonthName(month: number, lang: Language = 'en'): string {
  const idx = Math.max(0, Math.min(12, month - 1));
  if (lang === 'am' || lang === 'ti') return ETH_MONTHS_AM[idx];
  if (lang === 'om') return ETH_MONTHS_OM[idx];
  return ETH_MONTHS_EN[idx];
}

/**
 * Formats a YYYY-MM-DD Gregorian date string as a compact Ethiopian calendar label, e.g. "Tahsas 10, 2019 E.C."
 */
export function formatEthiopianDate(
  isoDateStr: string | Date,
  lang: Language = 'en'
): string {
  let y = 0;
  let m = 0;
  let d = 0;
  if (typeof isoDateStr === 'string') {
    const match = isoDateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return '';
    y = Number(match[1]);
    m = Number(match[2]);
    d = Number(match[3]);
  } else if (isoDateStr instanceof Date && !Number.isNaN(isoDateStr.getTime())) {
    y = isoDateStr.getFullYear();
    m = isoDateStr.getMonth() + 1;
    d = isoDateStr.getDate();
  } else {
    return '';
  }

  const eth = gregorianToEthiopian(y, m, d);
  const monthName = getEthiopianMonthName(eth.month, lang);
  const suffix = lang === 'am' || lang === 'ti' ? 'ዓ.ም' : 'E.C.';
  return `${monthName} ${eth.day}, ${eth.year} ${suffix}`;
}
