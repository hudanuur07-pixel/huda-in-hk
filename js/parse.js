// Turns words (spoken or typed), Apple Pay lines and receipt text into data. No screen code here.
import {key, dk, isDate, r2} from './core.js';

const W = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90};
const digits = s => s
  .replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/gi, (_, a, b) => W[a.toLowerCase()] + W[b.toLowerCase()])
  .replace(new RegExp(`\\b(${Object.keys(W).join('|')})\\b(?=\\s*(hundred|hk|dollar|pound|quid|buck|gbp))`, 'gi'), m => W[m.toLowerCase()])
  .replace(/\ba hundred\b/gi, '100').replace(/\b(\d+) hundred(?: and (\d+))?\b/gi, (_, a, b) => +a * 100 + (+b || 0));

const RULES = [
  [/matcha|coffee|latte|bubble tea|milk tea|boba|\btea\b|juice|smoothie|drink|espresso|americano|mocha|soda|water bottle|heytea|starbucks|cafe|café|lemon ?tea/, 'food', 'drinks'],
  [/parkn|parknshop|wellcome|fusion|market place|marketplace|grocer|supermarket|donki|don don|\btaste\b|tesco|sainsbury|\beggs?\b|\brice\b(?! )|\bmilk\b|\bbread\b|veg|fruit|百佳|惠康|yata|citysuper|759/, 'food', 'groc'],
  [/lunch|dinner|breakfast|brunch|supper|noodle|chicken|beef|burger|pizza|ramen|sushi|dim sum|dumpling|kebab|curry|canteen|restaurant|snack|dessert|cake|islam food|mcdonald|kfc|rice/, 'food', 'eat'],
  [/\bbus\b|kmb|minibus|citybus/, 'transport', 'bus'], [/taxi|uber|\bcab\b/, 'transport', 'taxi'], [/\bmtr\b|train|octopus|ferry|\btram\b/, 'transport', 'mtr'],
  [/\bsim\b|top.?up|data plan|roaming/, 'bills', 'sim'], [/phone (plan|bill)/, 'bills', 'plan'],
  [/makeup|lip|mascara|blush|sasa|skincare|serum|sunscreen|\bspf\b|moisturi|cleanser|watsons|mannings|屈臣氏|萬寧|sephora|foundation|perfume/, 'shopping', 'beauty'],
  [/dress|shirt|\btop\b|jeans|skirt|shoes|trainers|jacket|coat|hijab|scarf|uniqlo|zara|h&m|clothes|socks|\bbag\b/, 'shopping', 'clothes'],
  [/ikea|muji|hanger|towel|bedding|pillow|shampoo|conditioner|soap|detergent|tissue|toilet|cleaning|toothpaste|bin bag|washing up/, 'shopping', 'home'],
  [/laundry|washing machine|dryer/, 'misc', 'laundry'], [/print/, 'misc', 'printing']
];
/* Guess a category: first from what she did before, then from keywords. `S` is the app data. */
export const guess = (name, place, S) => {
  const ok = (c, s) => S.cats.some(x => x.id === c && x.subs.some(y => y.id === s));
  for (const k of [key(name), key(place)].filter(Boolean)) {
    const t = [...S.tx].reverse().find(t => !t.ex && !t.receipt && (key(t.name) === k || key(t.place) === k) && ok(t.cat, t.sub));
    if (t) return [t.cat, t.sub];
  }
  for (const s of [name, place]) { const l = String(s || '').toLowerCase(); for (const [re, c, sb] of RULES) if (re.test(l) && ok(c, sb)) return [c, sb]; }
  const m = S.cats.find(c => c.id === 'misc'); return ['misc', (m.subs.find(s => s.id === 'other') || m.subs[0]).id];
};

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const trimWords = s => s.replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/^(?:(?:i|just|have|i've|spent|paid|bought|got|had|on|for|a|an|the|some|my|was|of|and|it|cost|log|add)(?:\s+|$))+/i, '').replace(/(?:\s+(?:for|was|cost|costs|costing|at|from|on|is|and|paid))+$/i, '').trim();
const things = s => s.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map(trimWords).filter(Boolean).map(cap);
const MONEY = /(hk\s?\$|hkd|£|\$)?\s*(\d+(?:[.,]\d{1,2})?)\s*(hkd|hk dollars?|hong kong dollars?|dollars?|bucks?|pounds?|quid|gbp|£)?(?![\w%])/gi;

export const parseSay = raw => {
  const s = digits(String(raw).trim().replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/[.!?]+$/, '').replace(/[’‘]/g, "'"));
  let m;
  if ((m = s.match(/^(?:oh\s+)?(?:i\s+|we\s+|i've\s+|we've\s+|i'm\s+|we're\s+|have\s+)*(?:ran|run|running|all|am|are)?\s*(?:out of|no more|finished the|finished my)\s+(.+)$/i))) return {type: 'out', items: things(m[1].replace(/\s+(?:again|today)$/i, ''))};
  if ((m = s.match(/^(.+?)\s+(?:has|have|is|are)\s+(?:run out|ran out|finished|all gone)$/i))) return {type: 'out', items: things(m[1])};
  if ((m = s.match(/^(?:please\s+)?(?:add|put)\s+(.+?)\s+(?:to|on|onto)\s+(?:my\s+|the\s+)?(?:shopping\s+|grocery\s+|groceries\s+)?list$/i))) return {type: 'list', items: things(m[1])};
  if ((m = s.match(/^(?:i\s+)?(?:need|buy|get)\s+(?!to\b)(.+)$/i)) && !/\d/.test(s)) return {type: 'list', items: things(m[1])};
  if ((m = s.match(/^(?:remind me to|remember to|i need to|i have to|need to|add (?:a )?task(?: to)?|task|to-?do)[:\s]+(.+)$/i))) return {type: 'task', t: cap(m[1].trim())};
  // Money: prefer a number that has a currency with it; otherwise the last plain number.
  const all = [...s.matchAll(MONEY)].filter(x => +x[2].replace(',', '.') > 0);
  const hit = all.find(x => x[1] || x[3]) || all[all.length - 1];
  if (!hit) return s ? {type: 'unknown', text: cap(s)} : null;
  const amt = parseFloat(hit[2].replace(',', '.')), cur = /£|pound|quid|gbp/i.test((hit[1] || '') + (hit[3] || '')) ? 'GBP' : 'HKD';
  let before = s.slice(0, hit.index), after = s.slice(hit.index + hit[0].length), place = '';
  const at = x => { const q = x.match(/^(.*?)(?:^|\s)(?:at|from|in)\s+(.+)$/i); return q; };
  let name = trimWords(before), q;
  if ((q = at(before)) && trimWords(q[1])) { name = trimWords(q[1]); place = trimWords(q[2]); }
  if (!name) { q = at(after); name = trimWords(q ? q[1] : after); if (q) place = trimWords(q[2]); }
  else if (!place) { q = at(after); place = trimWords(q ? q[2] : after); }
  return {type: 'spend', name: cap(name || place || 'Spend'), place: cap(place), amt, cur};
};

/* ---------- Apple Pay ---------- */
export const parseMoney = (s, cur) => {
  s = String(s || '');
  const m = s.replace(/,(?=\d{3})/g, '').match(/\d+(?:[.,]\d{1,2})?/);
  const c = /£|GBP/i.test(s) ? 'GBP' : /HK|HKD/i.test(s) ? 'HKD' : /GBP/i.test(cur || '') ? 'GBP' : 'HKD';
  return m ? {amt: parseFloat(m[0].replace(',', '.')), cur: c} : null;
};
const MN = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const mk = (y, m, d) => { y = +y < 100 ? 2000 + +y : +y; const k = `${y}-${String(+m).padStart(2, '0')}-${String(+d).padStart(2, '0')}`; return +m >= 1 && +m <= 12 && +d >= 1 && isDate(k) ? k : ''; };
export const findDate = s => {
  let m;
  if ((m = s.match(/(20\d{2})[-\/.年]\s?(\d{1,2})[-\/.月]\s?(\d{1,2})/))) return mk(m[1], m[2], m[3]);
  if ((m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?[ -]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?[ -]?(20\d{2}|\d{2})\b/i))) return mk(m[3], MN.indexOf(m[2].toLowerCase()) + 1, m[1]);
  if ((m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}),? (20\d{2})\b/i))) return mk(m[3], MN.indexOf(m[1].toLowerCase()) + 1, m[2]);
  if ((m = s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2}|\d{2})\b/))) return mk(m[3], m[2], m[1]) || mk(m[3], m[1], m[2]);
  return '';
};
export const findTime = s => { const m = s.match(/(?:^|\D)(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i); if (!m) return ''; let h = +m[1]; if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); return h < 24 && +m[2] < 60 ? `${String(h).padStart(2, '0')}:${m[2]}` : ''; };
/* each line: date | amount | shop */
export const parsePay = text => String(text).split(/\r?\n/).map(l => l.trim()).filter(l => l.includes('|')).map(raw => {
  const p = raw.replace(/^HUDA-PAY\|/, '').split('|').map(x => x.trim()), m = parseMoney(p[1]);
  return m && m.amt > 0 ? {raw: raw.slice(0, 380), date: findDate(p[0]) || dk(), time: findTime(p[0]) || '12:00', ...m, name: p.slice(2).join(' ').trim() || 'Apple Pay'} : null;
}).filter(Boolean);

/* A screenshot of the card's list in Wallet: shop and amount on one line, then place and "Yesterday", "2 hours ago" or a date. */
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const shift = n => { const d = new Date(); d.setDate(d.getDate() - n); return dk(d); };
const when = l => {
  let m; const s = l.toLowerCase();
  if (/yesterday/.test(s)) return shift(1);
  if ((m = s.match(/(\d+)\s*(minute|min|hour|hr)s?\s*ago/))) return dk(new Date(Date.now() - m[1] * (m[2][0] === 'm' ? 6e4 : 36e5)));
  if ((m = s.match(/(\d+)\s*days?\s*ago/))) return shift(+m[1]);
  if (/\btoday\b|\bnow\b|an hour ago|a minute ago/.test(s)) return shift(0);
  if (findDate(l)) return findDate(l);
  if ((m = s.match(/\b(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/))) { const y = new Date().getFullYear(), k = mk(y, MN.indexOf(m[2]) + 1, m[1]); return k > dk() ? mk(y - 1, MN.indexOf(m[2]) + 1, m[1]) : k; }
  const i = DAYS.findIndex(d => new RegExp('\\b' + d + '\\b').test(s)); if (i >= 0) return shift(((new Date().getDay() - i + 7) % 7) || 7);
  return '';
};
export const parseWallet = text => {
  const out = []; let item = null, prev = '';
  for (const raw of String(text).split(/\n/)) {
    const l = raw.replace(/\s+/g, ' ').trim(); if (!l) continue;
    const m = l.match(/([+\-–−]\s?)?(HK\s?[$S]|HKD|GBP|£|\$)\s?(\d{1,3}(?:,\d{3})+|\d+)[.,](\d{2})(?!\d)/i);
    if (m) {
      item = null;
      if (/\b(balance|available|credit limit|total|statement|minimum|due|spending)\b/i.test(l + ' ' + prev) || /\+/.test(m[1] || '')) { prev = ''; continue; }
      const tidy = x => x.replace(/^(?:[^\p{L}\p{N}]+|\S\s+(?=\S{2}))+/u, '').replace(/[^\p{L}\p{N})]+$/u, '').trim();
      const name = tidy(l.slice(0, m.index)) || tidy(prev); prev = '';
      const amt = parseFloat(m[3].replace(/,/g, '') + '.' + m[4]); if (!(amt > 0)) continue;
      item = {name: (name || 'Apple Pay').slice(0, 80), amt, cur: /£|GBP/i.test(m[2]) ? 'GBP' : 'HKD', date: when(l.slice(m.index + m[0].length))};
      out.push(item); continue;
    }
    if (item) { if (/declined|refund|cancelled/i.test(l)) { out.pop(); item = null; } else if (!item.date) item.date = when(l); }
    prev = l;
  }
  let last = ''; // newest first: a missing date copies the one above
  return out.map(x => { last = x.date || last || dk(); return `${last} | ${x.cur === 'GBP' ? '£' : 'HK$'}${x.amt.toFixed(2)} | ${x.name}`; }).join('\n');
};

/* ---------- receipts ---------- */
const SHOPS = [[/parkn|百佳/i, 'ParknShop'], [/wel+come|惠康/i, 'Wellcome'], [/\bfusion\b/i, 'Fusion'], [/market ?place/i, 'Market Place'], [/donki|don don/i, 'Don Don Donki'], [/mannings|萬寧|万宁/i, 'Mannings'], [/watsons|屈臣氏/i, 'Watsons'], [/\bikea\b|宜家/i, 'IKEA'], [/uniqlo/i, 'Uniqlo'], [/7-?eleven|7-11/i, '7-Eleven'], [/circle ?k/i, 'Circle K'], [/\baeon\b/i, 'AEON'], [/\bmuji\b|無印/i, 'MUJI'], [/sasa|莎莎/i, 'Sasa'], [/city ?super/i, "city'super"], [/\byata\b|一田/i, 'YATA'], [/marks ?& ?spencer|\bM&S\b/i, 'M&S'], [/hey ?tea|喜茶/i, 'HeyTea'], [/starbucks/i, 'Starbucks'], [/mcdonald|麥當勞/i, "McDonald's"], [/tesco/i, 'Tesco'], [/sainsbury/i, "Sainsbury's"], [/\bboots\b/i, 'Boots'], [/759/i, '759 Store']];
const SKIP = /sub ?-?total|^\W*total|grand total|total due|\btotal\b|\bcash\b|change|octopus|visa|master ?card|amex|alipay|wechat|payme|\bpay(?:ment)?\b|\bcard\b|balance|amount|rounding|\bpoints?\b|\btel\b|\bvat\b|\btax\b|\bdate\b|invoice|receipt no|合[計计]|[總总][計计額额]|小[計计]|找[續续贖]|現金|八達通|餘額|信用卡|service charge fee/i;
const CJK = /[\u3400-\u9fff]/;
export const parseReceipt = (text, S) => {
  const lines = String(text).split(/\n/).map(l => l.replace(/[|_~]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const flat = lines.join('\n'), head = lines.slice(0, 8).join('\n');
  const shop = (SHOPS.find(([re]) => re.test(head)) || SHOPS.find(([re]) => re.test(flat)) || [])[1] ||
    (lines.slice(0, 5).find(l => ((l.match(/\p{L}/gu) || []).length >= 4) && !/\d{4,}|receipt|welcome/i.test(l)) || '').slice(0, 40);
  const cur = /£|GBP/.test(flat) && !/HK\$|HKD/i.test(flat) ? 'GBP' : 'HKD';
  let date = ''; for (const l of lines) if ((date = findDate(l))) break;
  const PRICE = /(?:^|\s)(-)?\s?(?:HK)?[$£S]?\s?(-)?(\d{1,3}(?:,\d{3})+|\d{1,5})\s?[.,]\s?(\d{1,2})\s?(-)?\s?[A-Z*#]{0,2}$/;
  const items = []; let total = 0, prev = '';
  for (const l of lines) {
    const m = l.match(PRICE);
    if (!m) { prev = SKIP.test(l) ? '' : l; continue; }
    let price = parseFloat(m[3].replace(/,/g, '') + '.' + m[4]); if (m[1] || m[2] || m[5]) price = -price;
    let name = l.slice(0, m.index).trim();
    const saving = /discount|\bsave[ds]?\b|\boff\b|coupon|promo|折扣|優惠|減/i.test(name);
    if (SKIP.test(name)) { if (/total|[總总]|合[計计]/i.test(name) && !/sub ?-?total|小[計计]|saving|discount|item/i.test(name)) total = Math.abs(price); prev = ''; continue; }
    if (findDate(l) && !price) continue;
    // "2 @ 12.90   25.80": the name was on the line above
    const qty = /^(?:\d+(?:\.\d+)?\s*(?:kg|pcs?)?\s*[x×@*]\s*)?(?:HK)?[$£]?\s*[\d.]*\s*(?:ea|each)?$/i;
    if (qty.test(name) || ((name.match(/\p{L}/gu) || []).length < 2 && !CJK.test(name))) { if (!prev) continue; name = prev; }
    prev = '';
    name = name.replace(/^\d{6,}\s*/, '').replace(/\s+\d+\s*[x×@*]\s*(?:HK)?[$£]?\d+[.,]\d+$/i, '').replace(/\s+(?:HK)?[$£]$/, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})%]+$/gu, '').trim();
    if (!name || !price) continue;
    if (saving && price > 0) price = -price;
    const z = name.match(/(\d+(?:\.\d+)?)\s?(kg|ml|g|l)\b/i);
    items.push({name: name.length > 3 && name === name.toUpperCase() && !CJK.test(name) ? cap(name.toLowerCase()) : name, price: r2(price), size: z ? +z[1] : '', unit: z ? z[2].toLowerCase() : 'g'});
  }
  for (const i of items) [i.cat, i.sub] = guessItem(i.name, shop, S);
  return {shop, cur, date, time: findTime(flat), total: total || 0, items};
};
export const guessItem = (name, shop, S) => {
  const k = key(name), ok = (c, s) => S.cats.some(x => x.id === c && x.subs.some(y => y.id === s));
  for (const r of [...S.receipts].reverse()) { const i = r.items.find(i => key(i.name) === k); if (i && ok(i.cat, i.sub)) return [i.cat, i.sub]; }
  const g = guess(name, '', {...S, tx: []}), p = guess(shop, '', {...S, tx: []});
  if (p[0] === 'food' && p[1] === 'groc') return g[0] === 'shopping' ? g : p; // everything edible in a supermarket is groceries
  return g[0] !== 'misc' ? g : p;
};
export const perUnit = i => {
  const z = +i.size; if (!z || !(i.gbp > 0)) return '';
  const f = {g: [1000, 'kg'], kg: [1, 'kg'], ml: [1000, 'litre'], l: [1, 'litre'], pcs: [1, 'each']}[i.unit]; if (!f) return '';
  return `£${(i.gbp / z * f[0]).toFixed(2)} ${f[1] === 'each' ? 'each' : 'per ' + f[1]}`;
};
