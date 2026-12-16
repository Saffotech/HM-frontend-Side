const SMALL = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const WESTERN = [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']];
const INDIAN = [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']];

function numberWords(number, scales) {
  for (const [size, label] of scales) {
    if (number < size) continue;
    const remainder = number % size;
    return [numberWords(Math.floor(number / size), scales), label, remainder && numberWords(remainder, scales)]
      .filter(Boolean).join(' ');
  }
  if (number >= 100) {
    const remainder = number % 100;
    return [SMALL[Math.floor(number / 100)], 'Hundred', remainder && numberWords(remainder, scales)]
      .filter(Boolean).join(' ');
  }
  if (number < 20) return SMALL[number];
  return [TENS[Math.floor(number / 10)], number % 10 ? SMALL[number % 10] : ''].filter(Boolean).join(' ');
}

export function receiptAmountInWords(amount, currencySymbol) {
  const units = Math.round(Number(amount) * 100);
  if (amount == null || amount === '' || !Number.isSafeInteger(units) || units < 0) return '—';
  const whole = Math.floor(units / 100);
  const fraction = units % 100;
  if (currencySymbol === '₹') {
    const paise = fraction ? ` and ${numberWords(fraction, INDIAN)} ${fraction === 1 ? 'Paisa' : 'Paise'}` : '';
    return `${whole === 1 ? 'Rupee' : 'Rupees'} ${numberWords(whole, INDIAN)}${paise} Only`;
  }
  if (currencySymbol !== '$') return '—';
  const cents = fraction ? ` and ${numberWords(fraction, WESTERN)} ${fraction === 1 ? 'Cent' : 'Cents'}` : '';
  return `${numberWords(whole, WESTERN)} ${whole === 1 ? 'Dollar' : 'Dollars'}${cents} Only`;
}
