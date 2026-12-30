import React, { useMemo, useState } from 'react';
import { Bullets, Callout, Closing, FileCard, Group, Header, Heading, KeySentence, NavLink, Paragraph, Route, Routes, TextLink } from '@instinct/files';
import { products, platforms, method, type Product } from './data';
import { competitors, featureRows, seasons, trendsToday } from './data2';
import { seasonPlan, timingDebate } from './timing';

const SEASONS = ['شتا', 'رمضان', 'الأعياد', 'معرض الكتاب', 'أجازة نص السنة'];
const COMPS = ['منخفضة', 'متوسطة', 'عالية'];

const AR = '٠١٢٣٤٥٦٧٨٩';
function ar(n: number | string) { return String(n).replace(/[0-9]/g, (d) => AR[Number(d)]); }
function egp(n: number) { return ar(n.toLocaleString('en-US')) + ' ج.م'; }

function activeSeasons(): string[] {
  const m = new Date().getMonth() + 1; const s: string[] = [];
  if ([12, 1, 2].includes(m)) s.push('شتا');
  if (m === 1 || m === 2) s.push('معرض الكتاب', 'أجازة نص السنة');
  if (m === 2 || m === 3) s.push('رمضان');
  if (m === 3 || m === 4) s.push('الأعياد');
  return s;
}

function scoreOf(p: Product) {
  const mult = p.suggested / p.cost;
  const now = activeSeasons();
  const inSeason = p.seasons.some((s) => now.includes(s));
  const parts = [
    { label: 'الهامش', max: 25, got: mult >= 3 ? 25 : mult >= 2.5 ? 20 : mult >= 2 ? 12 : 5, basis: 'البيع المقترح ' + mult.toFixed(1) + '× التكلفة' },
    { label: 'المنافسة', max: 20, got: p.comp === 'منخفضة' ? 20 : p.comp === 'متوسطة' ? 12 : 5, basis: 'تقدير — مش مقاس' },
    { label: 'الموسم', max: 20, got: inSeason ? 20 : 8, basis: inSeason ? 'داخل موسمه الشهر ده' : 'موسمه لسه' },
    { label: 'الشحن', max: 15, got: p.cost <= 300 ? 15 : 8, basis: 'تكلفة منخفضة = شحن أسهل (تقدير)' },
    { label: 'الهوك', max: 10, got: p.ad ? 10 : 0, basis: 'فيه زاوية إعلان مكتوبة' },
    { label: 'طلب مثبت', max: 10, got: 0, basis: 'غير مؤكد — محتاج فحص إعلانات المنافسين' }
  ];
  const total = parts.reduce((a, b) => a + b.got, 0);
  return { total, parts };
}

function Chips({ label, values, picked, toggle }: { label: string; values: string[]; picked: string[]; toggle: (v: string) => void }) {
  return <div className="pa-f">
    <span className="pa-flabel">{label}</span>
    <div className="pa-chips">
      {values.map((v) => <button key={v} type="button" className="pa-chip" aria-pressed={picked.includes(v)} onClick={() => toggle(v)}>{v}</button>)}
    </div>
  </div>;
}

function Signal({ kw }: { kw: string }) {
  const [state, setState] = useState<{ status: string; rows?: { m: string; v: number }[] }>({ status: 'idle' });
  async function load() {
    setState({ status: 'loading' });
    try {
      const end = new Date(); end.setDate(1); end.setDate(0);
      const start = new Date(end); start.setMonth(start.getMonth() - 11); start.setDate(1);
      const fmt = (d: Date) => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + '01';
      const url = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ar.wikipedia/all-access/user/' + encodeURIComponent(kw) + '/monthly/' + fmt(start) + '/' + fmt(end);
      const res = await fetch(url);
      if (!res.ok) { setState({ status: 'error' }); return; }
      const data = await res.json();
      const rows = (data.items || []).map((it: any) => ({ m: String(it.timestamp).slice(4, 6) + '/' + String(it.timestamp).slice(2, 4), v: it.views }));
      setState(rows.length ? { status: 'ok', rows } : { status: 'empty' });
    } catch { setState({ status: 'error' }); }
  }
  if (state.status === 'idle') return <button type="button" className="pa-btn" onClick={load}>اعرض اهتمام البحث</button>;
  if (state.status === 'loading') return <span className="pa-small">بنجيب الأرقام…</span>;
  if (state.status === 'error') return <span className="pa-small">الرابط ما رجعش بيانات (ممكن الاسم مش موجود في ويكيبيديا).</span>;
  if (state.status === 'empty') return <span className="pa-small">مفيش بيانات لهذا الاسم.</span>;
  const max = Math.max(...state.rows!.map((r) => r.v), 1);
  return <div className="pa-spark">
    {state.rows!.map((r) => <div key={r.m} className="pa-sparkbar" title={r.m + ': ' + r.v.toLocaleString('en-US')}>
      <div className="pa-sparkfill" style={{ height: Math.max(4, Math.round((r.v / max) * 40)) + 'px' }} />
    </div>)}
    <span className="pa-small">آخر ١٢ شهر · أعلى شهر {ar(max.toLocaleString('en-US'))} قراءة · ويكيبيديا العربية (مجاني، بدون حساب)</span>
  </div>;
}

function ProductCard({ p, n }: { p: Product; n: number }) {
  const s = scoreOf(p);
  return <article className="pa-card">
    <div className="pa-cardtop"><span className="pa-num">{n}</span><span className="pa-plat">{p.platform}</span></div>
    <h3 className="pa-name">{p.name}</h3>
    <div className="pa-tags">{p.seasons.map((x) => <span key={x} className="pa-tag">{x}</span>)}<span className="pa-tag pa-tag-cat">{p.cat}</span></div>
    <div className="pa-money">
      <div><span className="pa-k">جملة</span><span className="pa-v">{egp(p.cost)}</span></div>
      <div><span className="pa-k">بيع مقترح</span><span className="pa-v">{egp(p.suggested)}</span></div>
      <div><span className="pa-k">هامش</span><span className="pa-v pa-teal">{egp(p.margin)}</span></div>
    </div>
    <div className="pa-score">
      <div className="pa-scorehead"><span>درجة الفرصة (مبدئية)</span><span className="pa-scoreval">{ar(s.total)}/١٠٠</span></div>
      <div className="pa-bar"><div className="pa-barfill" style={{ width: s.total + '%' }} /></div>
      <ul className="pa-parts">{s.parts.map((x) => <li key={x.label}><b>{x.label}</b> {ar(x.got)}/{ar(x.max)} — {x.basis}</li>)}</ul>
    </div>
    <p className="pa-why">{p.why}</p>
    <p className="pa-ad"><b>زاوية الإعلان:</b> {p.ad}</p>
    <p className="pa-small">الموسم: {p.window} · المنافسة: {p.comp} ({p.comp_basis || 'تقدير'})</p>
    <div className="pa-src">المصدر: <TextLink href={p.url}>صفحة المنتج</TextLink> — قرئ {p.checked}</div>
    {p.keyword ? <div className="pa-sig"><Signal kw={p.keyword} /></div> : null}
  </article>;
}

function Products() {
  const [season, setSeason] = useState<string[]>([]);
  const [cat, setCat] = useState<string[]>([]);
  const [plat, setPlat] = useState<string[]>([]);
  const [comp, setComp] = useState<string[]>([]);
  const [maxCost, setMaxCost] = useState(0);
  const [minMargin, setMinMargin] = useState(0);
  const [minScore, setMinScore] = useState(0);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('score');

  const cats = useMemo(() => Array.from(new Set(products.map((p) => p.cat))).sort(), []);
  const plats = useMemo(() => Array.from(new Set(products.map((p) => p.platform))), []);
  const tog = (set: (f: (v: string[]) => string[]) => void) => (v: string) => set((old) => old.includes(v) ? old.filter((x) => x !== v) : [...old, v]);

  const list = useMemo(() => {
    const rows = products.filter((p) =>
      (season.length === 0 || p.seasons.some((s) => season.includes(s))) &&
      (cat.length === 0 || cat.includes(p.cat)) &&
      (plat.length === 0 || plat.includes(p.platform)) &&
      (comp.length === 0 || comp.includes(p.comp)) &&
      (maxCost === 0 || p.cost <= maxCost) &&
      (minMargin === 0 || p.margin >= minMargin) &&
      (minScore === 0 || scoreOf(p).total >= minScore) &&
      (q.trim() === '' || (p.name + ' ' + p.cat + ' ' + p.why).includes(q.trim()))
    );
    const scored = rows.map((p) => ({ p, s: scoreOf(p).total }));
    scored.sort((a, b) => sort === 'cost' ? a.p.cost - b.p.cost : sort === 'margin' ? b.p.margin - a.p.margin : b.s - a.s);
    return scored.map((x) => x.p);
  }, [season, cat, plat, comp, maxCost, minMargin, minScore, q, sort]);

  const reset = () => { setSeason([]); setCat([]); setPlat([]); setComp([]); setMaxCost(0); setMinMargin(0); setMinScore(0); setQ(''); setSort('score'); };

  return <Group label="المنتجات" heading="٣٧ منتج متحقق — صفّي واختار">
    <Paragraph>كل سعر جملة هنا مقروء من صفحة المنتج نفسها يوم ٣٠ ديسمبر ٢٠٢٦. السعر المقترح والهامش حساب علينا، والدرجة مبدئية لأن «الطلب المثبت» لسه مش متحقق لكل منتج.</Paragraph>
    <div className="pa-filters">
      <Chips label="الموسم" values={SEASONS} picked={season} toggle={tog(setSeason)} />
      <Chips label="الفئة" values={cats} picked={cat} toggle={tog(setCat)} />
      <Chips label="المنصة" values={plats} picked={plat} toggle={tog(setPlat)} />
      <Chips label="المنافسة (تقدير)" values={COMPS} picked={comp} toggle={tog(setComp)} />
      <div className="pa-f"><span className="pa-flabel">أقصى سعر جملة</span>
        <div className="pa-chips">{[0, 100, 300, 600].map((v) => <button key={v} type="button" className="pa-chip" aria-pressed={maxCost === v} onClick={() => setMaxCost(v)}>{v === 0 ? 'الكل' : '≤ ' + ar(v)}</button>)}</div></div>
      <div className="pa-f"><span className="pa-flabel">أقل هامش</span>
        <div className="pa-chips">{[0, 100, 300, 500].map((v) => <button key={v} type="button" className="pa-chip" aria-pressed={minMargin === v} onClick={() => setMinMargin(v)}>{v === 0 ? 'الكل' : '≥ ' + ar(v)}</button>)}</div></div>
      <div className="pa-f"><span className="pa-flabel">أقل درجة</span>
        <div className="pa-chips">{[0, 50, 60, 70].map((v) => <button key={v} type="button" className="pa-chip" aria-pressed={minScore === v} onClick={() => setMinScore(v)}>{v === 0 ? 'الكل' : '≥ ' + ar(v)}</button>)}</div></div>
      <div className="pa-f"><span className="pa-flabel">ترتيب</span>
        <div className="pa-chips">
          {[['score', 'الدرجة'], ['margin', 'الهامش'], ['cost', 'الأرخص']].map(([k, l]) => <button key={k} type="button" className="pa-chip" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}
        </div></div>
      <div className="pa-f"><span className="pa-flabel">بحث</span>
        <input className="pa-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم المنتج أو الفئة" aria-label="بحث" /></div>
    </div>
    <div className="pa-count"><b>{ar(list.length)}</b> من {ar(products.length)} منتج <button type="button" className="pa-btn pa-btn-quiet" onClick={reset}>صفّر الفلاتر</button></div>
    {list.length === 0 ? <Callout title="مفيش منتج بالفلتر ده" tone="warning">جرّب تشيل فلتر أو تصفّر الكل.</Callout> : null}
    <div className="pa-list">{list.map((p, i) => <ProductCard key={p.id} p={p} n={i + 1} />)}</div>
  </Group>;
}

function Seasons() {
  return <Group label="الموسمي" heading="تقويم الموسم المصري">
    <Paragraph>لكل موسم: امتى تختار المنتج، امتى تبدأ الإعلان، وامتى تقف. التواريخ الفلكية (رمضان والأعياد) تقدير لحد ما دار الإفتاء تعلن، ومكتوب على كل سطر حالته.</Paragraph>
    <div className="pa-seasons">{seasons.map((s) => <article key={s.name} className="pa-card">
      <div className="pa-cardtop"><span className="pa-plat">{s.name}</span><span className={'pa-badge pa-badge-' + (s.status === 'مؤكد' ? 'ok' : s.status === 'تقدير' ? 'mid' : 'low')}>{s.status}</span></div>
      <p className="pa-dates">من {s.from} إلى {s.to}</p>
      <p className="pa-small">{s.note}</p>
      <ul className="pa-parts"><li><b>اختار المنتج:</b> {s.pickBy}</li><li><b>ابدأ الإعلان:</b> {s.adsFrom}</li><li><b>اقف:</b> {s.stop}</li></ul>
      <p className="pa-small">المصدر: {s.source}</p>
    </article>)}</div>
    <Heading sub="من ٣٢ فيديو يوتيوب — كل سطر بمصدره">خطة التوقيت العملية</Heading>
    <div className="pa-seasons">{seasonPlan.map((s) => <article key={s.name} className="pa-card">
      <div className="pa-cardtop"><span className="pa-plat">{s.name}</span></div>
      <p className="pa-dates">{s.dates}</p>
      <ul className="pa-parts"><li><b>اختار:</b> {s.pick}</li><li><b>أعلن:</b> {s.ads}</li><li><b>اقف:</b> {s.stop}</li></ul>
      <p className="pa-small">{s.note}</p>
    </article>)}</div>
  </Group>;
}

function Method() {
  return <>
    <Group label="المنهج" heading="إزاي بنختار منتج رابح">
      <KeySentence>المنتج الرابح مش «المنتج اللي شكله حلو» — هو منتج بيحل مشكلة، هامشه ٢٫٥–٣×، طلبه مثبت، شحنه خفيف، وموسمه شغال.</KeySentence>
      <div className="pa-steps">{method.map((s: any) => <article key={s.n} className="pa-card">
        <div className="pa-cardtop"><span className="pa-num">{s.n}</span></div>
        <h3 className="pa-name">{s.title}</h3>
        <p className="pa-why">{s.body}</p>
        <ul className="pa-parts">{s.src.map((x: any, i: number) => <li key={i}>{x.channel}: «{x.video}» — {x.note} <TextLink href={x.url}>الفيديو</TextLink></li>)}</ul>
      </article>)}</div>
    </Group>
    <Group label="الدرجة" heading="الدرجة بتتحسب إزاي">
      <Bullets items={[
        'الهامش (٢٥): البيع المقترح ٣× التكلفة أو أكتر = ٢٥، ٢٫٥× = ٢٠، ٢× = ١٢.',
        'المنافسة (٢٠): منخفضة ٢٠، متوسطة ١٢، عالية ٥ — وكلها تقدير مكتوب على الكارت.',
        'الموسم (٢٠): داخل موسمه الشهر ده ٢٠، وإلا ٨.',
        'الشحن (١٥): تكلفة ≤ ٣٠٠ = ١٥ (تقدير على أساس الوزن والسعر).',
        'الهوك (١٠): فيه زاوية إعلان مكتوبة.',
        'الطلب المثبت (١٠): لسه صفر لكل المنتجات — محتاج فحص إعلانات المنافسين، ومعلم «غير مؤكد».'
      ]} />
      <Callout title="ليه الدرجة مبدئية" tone="note">أي درجة ناقصة ١٠ نقاط (الطلب المثبت) معناها إن أقصى درجة ٩٠ دلوقتي. مش بنزوّد رقم من غير دليل.</Callout>
    </Group>
    <Group label="التضارب" heading="الفيديوهات بتختلف في إيه">
      {timingDebate.map((d: any, i: number) => <article key={i} className="pa-card">
        <h3 className="pa-name">{d.topic}</h3>
        <p className="pa-small"><b>رأي أ:</b> {d.sideA}</p>
        <p className="pa-small"><b>رأي ب:</b> {d.sideB}</p>
        <p className="pa-why"><b>الحكم:</b> {d.verdict}</p>
      </article>)}
    </Group>
  </>;
}

function Competitors() {
  return <>
    <Group label="مين بيعمل كده" heading="١٢ أداة وموقع بتلقط منتجات وترندات">
      <Paragraph>قرينا صفحات الأسعار والمميزات بنفسنا يوم ٣٠ ديسمبر ٢٠٢٦. الأسعار بالدولار زي ما هي على صفحاتهم، والضعف مكتوب من اللي شفناه مش من كلامهم.</Paragraph>
      <div className="pa-seasons">{competitors.map((c) => <article key={c.name} className="pa-card">
        <div className="pa-cardtop"><span className="pa-plat">{c.name}</span><span className="pa-tag">{c.kind}</span></div>
        <p className="pa-dates">{c.price}</p>
        <p className="pa-small">المجاني: {c.free}</p>
        <ul className="pa-parts">{c.features.map((f) => <li key={f}>{f}</li>)}</ul>
        <p className="pa-small"><b>نقطة الضعف:</b> {c.weakness}</p>
        <div className="pa-src"><TextLink href={c.url}>الموقع</TextLink> — {c.source}</div>
      </article>)}</div>
    </Group>
    <Group label="المميزات" heading="المميزات اللي تستاهل — ونقدر نعملها؟">
      <div className="pa-tablewrap"><table className="pa-table">
        <thead><tr><th>الميزة</th><th>مين عنده</th><th>عندنا</th><th>السبب</th></tr></thead>
        <tbody>{featureRows.map((f) => <tr key={f.feature}>
          <td>{f.feature}</td><td>{f.who}</td>
          <td><span className={'pa-badge pa-badge-' + (f.ours === 'أيوه' ? 'ok' : f.ours === 'جزئي' ? 'mid' : 'low')}>{f.ours}</span></td>
          <td>{f.why}</td></tr>)}</tbody>
      </table></div>
    </Group>
  </>;
}

function SignalPage() {
  return <>
    <Group label="الإشارة" heading="إشارة حقيقية مجانية — بتشتغل من غير حساب">
      <Paragraph>فوق كل منتج فيه زر «اعرض اهتمام البحث»: بيقرأ عدد قراءات ويكيبيديا العربية للكلمة المفتاحية شهريًا لآخر ١٢ شهر، مباشرة من واجهة ويكيميديا المفتوحة (مجانية، بدون مفتاح، ومسموح للمتصفح يقرأ منها). ده مؤشر اهتمام بحثي — مش مبيعات.</Paragraph>
      <Callout title="الحد اللي لازم تعرفه" tone="warning">ويكيبيديا مقياس ضعيف لمنتج تجاري (الناس بتقرأ عن «بطانية» مش بتشتريها)، والكلمات العامة زي «شنطة سفر» مش موجودة دايمًا. عشان كده الزر بيرجّع «مفيش بيانات» لو الاسم مش موجود، ومش بيعرض رقم مخترع.</Callout>
      <Heading sub="مصر — لحظة بناء الصفحة ٣٠ ديسمبر ٢٠٢٦">أكثر البحث صعودًا في مصر</Heading>
      <div className="pa-chips">{trendsToday.map((t) => <span key={t.q} className="pa-tag">{t.q} · {t.traffic}</span>)}</div>
      <Paragraph>دي عمليات بحث عامة (رياضة وأخبار أكتر منها منتجات) — بنعرضها زي ما هي عشان تعرف شكل الترند اليومي، مش كإشارة شراء.</Paragraph>
    </Group>
    <Group label="التحديث" heading="إزاي البيانات بتتجدد">
      <Bullets items={[
        'مهمة مجدولة على GitHub Actions (مجانية على الريبو العام) كل ٣–٤ أيام: بتقرأ صفحات المنتجات والأسعار، بتحسب الدرجات، وبتحفظ data.json.',
        'مفيش أي سيرفر مدفوع: المهمة بتشتغل على أجهزة GitHub، والتطبيق بيقرأ الملف الناتج.',
        'النسخة اللي بتشوفها دلوقتي مبنية على قراءة ٣٠ ديسمبر ٢٠٢٦ — التاريخ مكتوب في آخر الصفحة.',
        'بديل بدون أي حساب: إحنا اللي نعيد بناء الصفحة ونطلع لينك جديد كل مرة، زي ما اتعمل قبل كده.'
      ]} />
      <Callout title="اللي مش شغال دلوقتي" tone="warning">التحديث التلقائي مش شغال لوحده على السحابة دلوقتي: تشغيله محتاج ريبو GitHub مجاني (مش حساب مدفوع) — والريبو بالكود جاهز، بس محدش فعّله. يعني الأرقام اللي فوق ثابتة على تاريخ ٣٠ ديسمبر لحد ما نجدّدها.</Callout>
    </Group>
    <Group label="الذكاء الاصطناعي" heading="فين الذكاء الاصطناعي وفين حدوده">
      <Bullets items={[
        'التطبيق نفسه بيشتغل بدون أي AI — الدرجات والفلترة قواعد واضحة عشان كل رقم يبقى قابل للمراجعة.',
        'طبقة AI اختيارية (تلخيص زاوية الإعلان) جاهزة كود في الريبو على Cloudflare Workers AI (خطة مجانية) أو Groq (خطة مجانية) — مش مفعّلة، لأن التفعيل محتاج حساب ومفتاح.',
        'ممنوع نفتح حساب أو نحط بيانات على أي منصة — فالميزة متسابة مقفولة بنص صريح بدل ما نعمل شكل شغال وهي مش شغالة.'
      ]} />
    </Group>
    <Group label="المنصات" heading="منصات الدروبشيبنج والأفلييت المصرية">
      <div className="pa-tablewrap"><table className="pa-table">
        <thead><tr><th>المنصة</th><th>النوع</th><th>الكتالوج</th><th>العمولة/الهامش</th></tr></thead>
        <tbody>{platforms.map((p: any) => <tr key={p.name}>
          <td><TextLink href={p.url}>{p.name}</TextLink></td><td>{p.type}</td>
          <td><span className={'pa-badge pa-badge-' + (p.catalog === 'مقفول' ? 'low' : 'ok')}>{p.catalog}</span></td>
          <td>{p.commission}</td></tr>)}</tbody>
      </table></div>
      <Callout title="المقفول" tone="note">تاجر وآنجزني (وغيرهم) كتالوجهم ورا تسجيل دخول. إحنا مبندخلش حساب ومبنحطش أرقام من غير تحقق — فالمعروض من تاجر هنا هو منتجات ظاهرة في متاجر مسوّقين بأسعار بيع، مش أسعار جملة.</Callout>
    </Group>
  </>;
}

export function App() {
  const now = activeSeasons();
  return <FileCard dir="rtl" lang="ar">
    <Header title="المنتج الرابح في وقته" fact="٣٧ منتج · قراءة ٣٠ ديسمبر ٢٠٢٦" intro="منتجات موسمية للدروبشيبنج في مصر: تكلفة حقيقية، هامش محسوب، درجة شفافة، وتوقيت تقولك امتى تختار وامتى تعلن وامتى تقف." />
    <nav className="file-nav" aria-label="صفحات الملف">
      <NavLink to="/" end>المنتجات</NavLink>
      <NavLink to="/season">الموسمي</NavLink>
      <NavLink to="/method">المنهج</NavLink>
      <NavLink to="/who">مين بيعمل كده</NavLink>
      <NavLink to="/signal">الإشارة</NavLink>
    </nav>
    <Routes>
      <Route path="/" element={<Products />} />
      <Route path="/season" element={<Seasons />} />
      <Route path="/method" element={<Method />} />
      <Route path="/who" element={<Competitors />} />
      <Route path="/signal" element={<SignalPage />} />
    </Routes>
    <Closing>الأرقام مقروءة من صفحات المنتجات يوم ٣٠ ديسمبر ٢٠٢٦. الدرجات والهامش حساب علينا بقواعد المنهج. الموسم النشط دلوقتي: {now.join('، ') || 'مفيش'}. كل حاجة مش متحققة معلّمة «غير مؤكد».</Closing>
  </FileCard>;
}
