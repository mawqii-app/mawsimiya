#!/usr/bin/env node
// تحديث بيانات التطبيق بدون أي مفتاح أو حساب.
// يقرأ: data/products.json (أسعار الجملة) + ترند مصر (Google Trends RSS) + اهتمام ويكيبيديا لكل كلمة مفتاحية.
// يكتب: src/data.generated.ts + data/signal.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const today = new Date().toISOString().slice(0, 10);

async function getJSON(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'profit-app/1.0 (free, no account)' } });
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  return res.json();
}
async function getText(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'profit-app/1.0 (free, no account)' } });
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  return res.text();
}

// ١) ترند مصر اليومي — مجاني وبدون مفتاح
async function trends() {
  try {
    const xml = await getText('https://trends.google.com/trending/rss?geo=EG');
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    return items.slice(0, 12).map((it) => ({
      q: (it.match(/<title>(.*?)<\/title>/s) || [])[1] || '',
      traffic: (it.match(/<ht:approx_traffic>(.*?)<\/ht:approx_traffic>/) || [])[1] || '',
      date: (it.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1] || ''
    })).filter((x) => x.q);
  } catch (e) { console.error('trends failed:', e.message); return []; }
}

// ٢) اهتمام ويكيبيديا لآخر ١٢ شهر لكل كلمة — مجاني، CORS مفتوح
async function wiki(article) {
  if (!article) return null;
  try {
    const end = new Date(); end.setDate(1); end.setDate(0);
    const start = new Date(end); start.setMonth(start.getMonth() - 11); start.setDate(1);
    const fmt = (d) => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + '01';
    const url = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ar.wikipedia/all-access/user/'
      + encodeURIComponent(article) + '/monthly/' + fmt(start) + '/' + fmt(end);
    const data = await getJSON(url);
    return (data.items || []).map((i) => ({ m: String(i.timestamp).slice(0, 6), v: i.views }));
  } catch { return null; }
}

// ٣) إعادة حساب السعر المقترح والهامش والدرجة
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/[0-9]/g, (d) => AR[+d]);
function suggest(cost, msrp) {
  let s = Math.round((cost * 2.6) / 5) * 5;
  if (msrp) s = Math.min(s, msrp - 1);
  return Math.max(s, cost + 50);
}
function activeSeasons(d = new Date()) {
  const m = d.getMonth() + 1; const out = [];
  if ([12, 1, 2].includes(m)) out.push('شتا');
  if (m === 1 || m === 2) out.push('معرض الكتاب', 'أجازة نص السنة');
  if (m === 2 || m === 3) out.push('رمضان');
  if (m === 3 || m === 4) out.push('الأعياد');
  return out;
}
export function score(p) {
  const mult = p.suggested / p.cost;
  const inSeason = p.seasons.some((s) => activeSeasons().includes(s));
  const parts = [
    { label: 'الهامش', max: 25, got: mult >= 3 ? 25 : mult >= 2.5 ? 20 : mult >= 2 ? 12 : 5 },
    { label: 'المنافسة', max: 20, got: p.comp === 'منخفضة' ? 20 : p.comp === 'متوسطة' ? 12 : 5 },
    { label: 'الموسم', max: 20, got: inSeason ? 20 : 8 },
    { label: 'الشحن', max: 15, got: p.cost <= 300 ? 15 : 8 },
    { label: 'الهوك', max: 10, got: p.ad ? 10 : 0 },
    { label: 'طلب مثبت', max: 10, got: 0 }
  ];
  return { total: parts.reduce((a, b) => a + b.got, 0), parts };
}

const products = JSON.parse(readFileSync(join(root, 'data/products.json'), 'utf8'));
for (const p of products) {
  p.suggested = suggest(p.cost, p.msrp);
  p.margin = p.suggested - p.cost;
  p.score = score(p);
}

const trendRows = await trends();
const wikiRows = [];
for (const p of products) {
  let row = await wiki(p.keyword);
  if (!row) { await new Promise((r) => setTimeout(r, 400)); row = await wiki(p.keyword); } // 429؟ جرّب تاني بهدوء
  wikiRows.push(row);
  await new Promise((r) => setTimeout(r, 250)); // مفيش طلبات متوازية على ويكيميديا
}
products.forEach((p, i) => { p.signal = wikiRows[i]; });

writeFileSync(join(root, 'data/signal.json'), JSON.stringify({ generatedAt: today, trends: trendRows }, null, 1));
const ts = 'export const generatedAt = ' + JSON.stringify(today) + ';\n'
  + 'export const products = ' + JSON.stringify(products) + ' as any[];\n'
  + 'export const trendsToday = ' + JSON.stringify(trendRows) + ' as any[];\n';
writeFileSync(join(root, 'src/data.generated.ts'), ts);
console.log('updated', products.length, 'products; trends', trendRows.length, '; date', today, '; ar', ar(1));
