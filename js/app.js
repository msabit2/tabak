// Tabak — arayüz ve uygulama durumu (v2)
(() => {
  const LS = 'tabak:v1';
  const $app = document.getElementById('app');
  const $tab = document.getElementById('tabbar');
  const $modal = document.getElementById('modal-root');
  const $toast = document.getElementById('toast');

  // ---------- Durum ----------
  const defaultProfile = () => ({
    store: 'bim', adults: 1, kids: 0, budget: 2000,
    goal: 'al', sex: 'erkek', height: 175, weight: 65, age: 25, workouts: 3, job: 'masa', targetWeight: null, rate: null, kcalAdjust: 0,
    meals: { breakfast: true, ara1: true, lunch: true, ara2: true, dinner: true, gece: true }, lunchStyle: 'sicak', snacks: true,
    wake: '09:00', sleep: '00:00', exercise: true, trainDays: [1, 3, 5], walkMin: 25, gear: [], fitStart: null, notify: false,
    diet: 'hepsi', allergens: [], excluded: [], excludedRecipes: [], dislikeWords: [],
    likes: [], dislikes: [], equipment: ['ocak', 'firin', 'izgara'],
    repetition: 'orta', startDay: new Date().getDay(), customTargets: null, useAI: true, aiPlan: true,
  });
  const fresh = () => ({ profile: null, plan: null, custom: [], checked: {}, pantry: {}, extras: {}, chat: [], ai: { key: '', model: DEFAULT_MODEL }, doneDays: {},
    weights: {}, goalStart: null, lastAdjust: null, fit: { level: {}, log: {} }, food: {}, water: {}, daylog: {}, overrides: {}, meas: {}, lastBackup: null });
  let S;
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(LS) || '{}')); } catch { S = fresh(); }
  if (S.profile) S.profile = Object.assign(defaultProfile(), S.profile);
  if (!S.ai.model || S.ai.model === 'gemini-2.5-flash') S.ai.model = DEFAULT_MODEL;
  S.fit = Object.assign({ level: {}, log: {} }, S.fit);
  // Gemini + Google ile doğrulanıp onaylanan fiyat/besin değerleri
  for (const [id, ov] of Object.entries(S.overrides || {})) if (INGREDIENTS[id] && ov && ov.v) Object.assign(INGREDIENTS[id], ov.v);
  // eski planlar: tek "snack" öğünü → ikindi ara öğünü; "yedim" işareti → öğün kaydı
  if (S.plan) for (const d of S.plan.days) for (const m of d.meals) { if (m.slot === 'snack') m.slot = 'ara2'; if (m.done && !m.log) m.log = { ate: 1 }; }
  const save = () => { localStorage.setItem(LS, JSON.stringify(S)); Planner.setCustomRecipes(S.custom); };
  Planner.setCustomRecipes(S.custom);

  const ui = {
    ob: { step: 1, d: defaultProfile(), swipe: 0, hist: [] }, pd: null,
    selDay: null, planMode: 'hafta', recTab: 'plan', steps: {},
    aiMode: 'istek', aiType: 'main', aiBusy: false, aiResult: [], chatBusy: false,
    prep: null, lastRoute: '', miss: null, tr: null,
  };

  // ---------- Yardımcılar ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tl = (n) => '₺' + Math.round(n).toLocaleString('tr-TR');
  const tl2 = (n) => '₺' + n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const r0 = (n) => Math.round(n).toLocaleString('tr-TR');
  const g5 = (g) => Math.max(5, Math.round(g / 5) * 5);
  const DAY = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const DAY3 = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const MON = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const SLOT = { breakfast: 'Kahvaltı', ara1: 'Kuşluk ara öğünü', lunch: 'Öğle yemeği', ara2: 'İkindi ara öğünü', dinner: 'Akşam yemeği', gece: 'Gece ara öğünü', snack: 'Ara öğün' };
  const SLOT_IC = { breakfast: '☕', ara1: '🍎', lunch: '🌤️', ara2: '🥪', dinner: '🌙', gece: '🥛', snack: '🥜' };
  const ORDER = Planner.SLOTS;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const dayDate = (i) => addDays(parseISO(S.plan.startDate), i);
  const dayLabel = (i, long) => { const d = dayDate(i); return `${(long ? DAY : DAY3)[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
  const planDayIndex = () => (S.plan ? Math.round((today0() - parseISO(S.plan.startDate)) / 864e5) : -1);
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const thumbBg = (rid) => { const h = hue(rid); return `background: linear-gradient(135deg, hsl(${h} 75% 90%), hsl(${(h + 35) % 360} 70% 80%));`; };
  const T = () => Planner.targets(S.profile);
  const storeName = (id) => Planner.store(id).name;
  const searchName = (id) => INGREDIENTS[id].name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const sortMeals = (ms) => ms.slice().sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot));
  const unitHint = (id, g) => { const u = INGREDIENTS[id].unit; return u ? ` (≈ ${Math.max(1, Math.round(g / u.g))} ${u.name})` : ''; };

  function nextStartDate(startDay) {
    const t = today0();
    return iso(addDays(t, (startDay - t.getDay() + 7) % 7));
  }

  const lowTr = (x) => String(x || '').toLocaleLowerCase('tr');
  function toast(msg) {
    $toast.textContent = msg;
    $toast.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => $toast.classList.remove('show'), 2800);
  }

  function md(text) {
    const lines = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n');
    let out = '', inList = false;
    for (const ln of lines) {
      const m = ln.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
      if (m) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${m[1]}</li>`; continue; }
      if (inList) { out += '</ul>'; inList = false; }
      out += ln.trim() ? ln + '<br>' : '<br>';
    }
    if (inList) out += '</ul>';
    return out.replace(/(<br>)+$/, '');
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
    }
  }

  // ---------- Yönlendirme ----------
  const route = () => (location.hash || '').replace(/^#\/?/, '') || (S.profile && S.plan ? 'bugun' : 'hosgeldin');
  const go = (r) => { if (location.hash === '#/' + r) render(); else location.hash = '#/' + r; };
  window.addEventListener('hashchange', () => render());

  const TABS = [
    { r: 'bugun', t: 'Bugün', i: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>' },
    { r: 'plan', t: 'Menü', i: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>' },
    { r: 'liste', t: 'Alışveriş', i: '<path d="M3 4h2.5l2.2 11h10.6L21 7.5H6.4"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>' },
    { r: 'ilerleme', t: 'İlerleme', i: '<path d="M3 20h18"/><path d="M5 16l4.5-5 3.5 3 6-7"/><path d="M15 7h4v4"/>' },
    { r: 'profil', t: 'Profil', i: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>' },
  ];

  function render() {
    let r = route();
    if (r === 'hafta') { ui.planMode = 'hafta'; r = 'plan'; }
    const needsSetup = !S.profile || !S.plan;
    if (needsSetup && !['hosgeldin', 'kurulum', 'hazir'].includes(r)) r = S.profile ? 'kurulum' : 'hosgeldin';
    const views = { hosgeldin: vWelcome, kurulum: vOnboarding, hazir: vReveal, bugun: vToday, plan: vPlan, liste: vList, ilerleme: vProgress, tarifler: vRecipes, asistan: vAssistant, profil: vProfile };
    if (r === 'profil' && ui.lastRoute !== 'profil') ui.pd = JSON.parse(JSON.stringify(S.profile));
    $app.innerHTML = ui.prep ? vPrep() : (views[r] || vPlan)();
    const showTabs = !ui.prep && !needsSetup && TABS.some((t) => t.r === r);
    $tab.hidden = !showTabs;
    $app.classList.toggle('no-tabs', !showTabs);
    if (showTabs) {
      $tab.innerHTML = '<div class="in">' + TABS.map((t) => `<a href="#/${t.r}" class="${t.r === r ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${t.i}</svg>${t.t}</a>`).join('') + '</div>';
    }
    if (ui.lastRoute !== r) window.scrollTo(0, 0);
    ui.lastRoute = r;
    if (r === 'asistan') { const c = document.getElementById('chat-end'); if (c && S.chat.length) c.scrollIntoView({ block: 'end' }); }
    if (r === 'kurulum' && STEPS[ui.ob.step][2] === fSwipe) bindSwipe();
  }

  const brand = () => `<span class="brandmark"><i>🍽</i>Tabak</span>`;

  // ---------- Karşılama ----------
  function vWelcome() {
    return `
    <div class="stack-lg">
      <div class="hero stack">
        ${brand()}
        <h1 style="font-size:32px">Hedef kilona sağlıklı yoldan.<br>Sonra orada kal.</h1>
        <p class="muted">Hedefini, gün düzenini, marketini ve bütçeni söyle; Tabak saat saat öğünlerini, evde yapacağın antrenmanı, yürüyüşünü ve alışveriş listeni hazırlasın. Her sabah tartıl, öğünden sonra "yedim" de; gerisini Tabak ayarlar.</p>
      </div>
      <div class="card stack">
        ${[
          ['📈', 'Hedef kilo ve takip', 'Günlük tartı, 7 günlük ortalama, haftalık hız; gerekirse kaloriyi kendisi ayarlar.'],
          ['⏰', 'Saat saat gün', 'Uyanıştan uykuya: 6 öğün, ara öğünler, salata, su ve hatırlatmalar.'],
          ['🏋️', 'Evde spor + yürüyüş', 'Ekipmansız, aşamalı kuvvet programı ve tempolu yürüyüş; harcanan kalori MET ile.'],
          ['🛒', 'Marketine göre liste', 'Gerçek paket boyutları, bütçe ve tek dokunuşla Getir sepeti.'],
          ['✨', 'Gemini (isteğe bağlı)', 'Haftalık menü, yediğinin kalorisi, güncel fiyat doğrulama.'],
        ].map(([e, t, d]) => `<div class="row" style="align-items:flex-start"><div style="font-size:24px">${e}</div><div class="grow"><b>${t}</b><p class="muted small">${d}</p></div></div>`).join('')}
      </div>
      <button class="btn primary block" data-a="go" data-to="kurulum">Başlayalım</button>
      <p class="tiny muted center">Tabak bir planlama aracıdır, tıbbi tavsiye değildir. Fiyatlar tahminîdir.</p>
    </div>`;
  }

  // ---------- Ortak form parçaları ----------
  const opt = (k, v, cur, t, d) => `<button class="option ${cur === v ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${esc(v)}"><span class="t">${t}</span>${d ? `<span class="d">${d}</span>` : ''}</button>`;
  const numField = (k, v, label, suffix, extra = '') => `<label class="field">${label}<div class="input-wrap"><input class="input num" type="number" inputmode="decimal" data-f="${k}" data-type="num" value="${esc(v)}" ${extra}><span class="suffix">${suffix}</span></div></label>`;
  const sw = (a, on, extra = '') => `<button class="switch ${on ? 'on' : ''}" data-a="${a}" ${extra} aria-pressed="${on}"></button>`;

  function fStore(d) {
    const known = STORES.some((s) => s.id === d.store);
    return `
      <div class="stores">${STORES.map((s) => `<button class="slogo ${d.store === s.id ? 'on' : ''}" data-a="set" data-k="store" data-v="${s.id}" style="color:${s.color === '#ffcc00' ? '#d4a300' : s.color}">${s.name}</button>`).join('')}</div>
      <input class="input" placeholder="🏪 Başka bir market yaz…" data-f="store" value="${known ? '' : esc(d.store)}">
      <p class="tiny muted">Fiyatlar marketin genel fiyat seviyesine göre ayarlanmış tahminlerdir; canlı raf fiyatı değildir.</p>`;
  }

  function fHousehold(d) {
    return `
      <div class="card"><div class="bigcount">
        <button class="icon-btn" data-a="step" data-k="adults" data-d="-1" ${d.adults <= 1 ? 'disabled' : ''}>−</button>
        <span class="v num">${d.adults}</span>
        <button class="icon-btn" data-a="step" data-k="adults" data-d="1" ${d.adults >= 8 ? 'disabled' : ''}>+</button>
      </div><p class="small muted center">yetişkin (sen dahil)</p></div>
      <div class="toggle-row"><b>Çocuk var mı?</b>${sw('kids-toggle', d.kids > 0)}</div>
      ${d.kids > 0 ? `<div class="stepper"><span><b>Çocuk sayısı</b></span><div class="row"><button class="icon-btn" data-a="step" data-k="kids" data-d="-1" ${d.kids <= 1 ? 'disabled' : ''}>−</button><span class="v">${d.kids}</span><button class="icon-btn" data-a="step" data-k="kids" data-d="1">+</button></div></div>` : ''}
      <p class="tiny muted">Tarifler ve alışveriş listesi haneye göre büyür; protein ara öğünü yalnızca senin için planlanır.</p>`;
  }

  function budgetLevel(d) {
    const per = d.budget / Math.max(1, d.adults + d.kids * 0.6);
    return per < 1100 ? 'Ekonomik' : per < 1900 ? 'Standart' : 'Rahat';
  }
  function fBudget(d) {
    return `
      <div class="card stack" style="padding:26px 18px">
        <div class="budget-big" id="budget-big">${tl(d.budget)}</div>
        <p class="center muted small">haftalık · <b id="budget-lvl">${budgetLevel(d)}</b></p>
        <input type="range" min="400" max="8000" step="50" value="${d.budget}" data-f="budget" data-type="num" aria-label="Haftalık bütçe">
        <div class="row between tiny muted"><span>₺400</span><span>₺8.000</span></div>
        <div class="row" style="justify-content:center"><button class="btn sm ghost" data-a="step" data-k="budget" data-d="-50">− ₺50</button><button class="btn sm ghost" data-a="step" data-k="budget" data-d="50">+ ₺50</button></div>
      </div>
      <p class="tiny muted">Bütçeye yalnızca bu hafta yenecek yiyecek sayılır; paketlerden artanlar sonraki haftalara kalır.</p>`;
  }

  function fBody(d, fn) {
    return `
      <div class="stack"><b>Hedefin</b>
        ${opt('goal', 'al', d.goal, '📈 Kilo almak', 'Sağlıklı fazla + kuvvet antrenmanı → kas ağırlıklı kilo')}
        ${opt('goal', 'koru', d.goal, '⚖️ Kiloyu korumak', 'Dengeli, sürdürülebilir')}
        ${opt('goal', 'ver', d.goal, '📉 Kilo vermek', 'Kontrollü açık, yüksek protein')}
      </div>
      <div class="grid-2">${opt('sex', 'erkek', d.sex, 'Erkek')}${opt('sex', 'kadin', d.sex, 'Kadın')}</div>
      <div class="grid-2">${numField('height', d.height, 'Boy', 'cm')}${numField('weight', d.weight, 'Şu anki kilo', 'kg', 'step="0.1"')}</div>
      <div class="grid-2">
        ${numField('age', d.age, 'Yaş', 'yaş')}
        <label class="field">Gün içinde<select class="input" data-f="job">${Object.entries(Planner.JOB).map(([k, v]) => `<option value="${k}" ${d.job === k ? 'selected' : ''}>${v.n[0].toUpperCase() + v.n.slice(1)}</option>`).join('')}</select></label>
      </div>
      <p class="tiny muted">${fn === 'profile' ? 'Spor programın aşağıda, “Günün ve hareketin” bölümünde.' : 'Spor programını bir sonraki adımlarda birlikte kuracağız; burada sadece gündelik hareketini seç.'}</p>`;
  }

  const bmiRange = (h) => { const m = h / 100; return [Math.round(18.5 * m * m * 10) / 10, Math.round(24.9 * m * m * 10) / 10]; };
  const fmtKg = (x) => (Math.round(x * 10) / 10).toLocaleString('tr-TR');
  function fGoal(d) {
    const [lo, hi] = bmiRange(d.height || 175);
    const bmi = d.weight / ((d.height / 100) ** 2);
    if (d.goal !== 'al' && d.goal !== 'ver') {
      return `<div class="card soft stack small"><b>Koruma modu</b><p class="muted">Kalori, harcadığın kadar olacak. Kilonu her sabah girersen Tabak 7 günlük ortalamaya bakar; kilon kayarsa küçük ayar önerir.</p>
        <p class="muted">Sağlıklı aralık (BKİ 18,5–24,9): <b>${fmtKg(lo)}–${fmtKg(hi)} kg</b> · senin BKİ: <b>${bmi.toFixed(1).replace('.', ',')}</b></p></div>`;
    }
    const gain = d.goal === 'al';
    const rec = Planner.defaultRate(d);
    const rates = gain ? [[0.25, 'Yavaş', 'En az yağ artışı'], [rec, 'Önerilen', `Kilonun ~%0,5'i / hafta`], [0.5, 'Hızlı', 'Daha çok yağ da eklenir']] : [[0.25, 'Yavaş', 'Kolay sürdürülür'], [rec, 'Önerilen', `Kilonun ~%0,75'i / hafta`], [0.75, 'Hızlı', 'Zorlayıcı']];
    const uniq = rates.filter((r, i) => rates.findIndex((x) => x[0] === r[0]) === i);
    const rate = d.rate || rec;
    const tw = +d.targetWeight;
    const diff = tw ? tw - d.weight : 0;
    const weeks = tw && rate ? Math.abs(diff) / rate : 0;
    const eta = weeks ? addDays(today0(), Math.round(weeks * 7)) : null;
    let warn = '';
    if (tw && gain && tw <= d.weight) warn = 'Hedef kilo şu anki kilondan yüksek olmalı.';
    else if (tw && !gain && tw >= d.weight) warn = 'Hedef kilo şu anki kilondan düşük olmalı.';
    else if (tw && tw > hi) warn = `Bu hedef boyuna göre sağlıklı aralığın (≤ ${fmtKg(hi)} kg) üstünde. Kas kütlesi yüksek sporcular dışında bir doktora danışmanı öneririz.`;
    else if (tw && tw < lo) warn = `Bu hedef sağlıklı aralığın (≥ ${fmtKg(lo)} kg) altında. Lütfen bir doktora danış.`;
    return `
      ${numField('targetWeight', d.targetWeight || '', 'Hedef kilo', 'kg', `step="0.5" placeholder="${fmtKg(gain ? Math.min(hi, d.weight + 5) : Math.max(lo, d.weight - 5))}"`)}
      <p class="tiny muted">Boyuna göre sağlıklı aralık (BKİ 18,5–24,9): <b>${fmtKg(lo)}–${fmtKg(hi)} kg</b> · şu an BKİ ${bmi.toFixed(1).replace('.', ',')}</p>
      ${warn ? `<div class="card warn small">${warn}</div>` : ''}
      <div class="stack"><b>Ne hızla?</b>
        ${uniq.map(([v, t, ds]) => `<button class="option ${Math.abs(rate - v) < 1e-6 ? 'on' : ''}" data-a="setn" data-k="rate" data-v="${v}"><span class="t">${t} · ${String(v).replace('.', ',')} kg/hafta</span><span class="d">${ds} · günde ${gain ? '+' : '−'}${Math.round(v * Planner.KCAL_PER_KG / 7)} kcal</span></button>`).join('')}
      </div>
      ${tw && !warn ? `<div class="card brand small"><b>${fmtKg(Math.abs(diff))} kg</b> ${gain ? 'almak' : 'vermek'} ≈ <b>${Math.ceil(weeks)} hafta</b> · tahmini varış <b>${eta.getDate()} ${MON[eta.getMonth()]} ${eta.getFullYear()}</b><p class="tiny muted" style="margin-top:4px">Hedefe gelince Tabak seni koruma moduna geçirmeyi önerir.</p></div>` : ''}`;
  }

  const TIMES = (from, to) => { const out = []; for (let m = from; m <= to; m += 30) out.push(Fitness.hhmm(m)); return out; };
  function fDay(d) {
    const train = d.trainDays || [];
    const wm = Fitness.weeklyMinutes(d);
    const DOW = [1, 2, 3, 4, 5, 6, 0];
    return `
      <div class="grid-2">
        <label class="field">Uyanış<select class="input" data-f="wake">${TIMES(300, 720).map((t) => `<option ${d.wake === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="field">Uyku<select class="input" data-f="sleep">${TIMES(1260, 1590).map((t) => `<option ${d.sleep === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <p class="tiny muted">Öğün, hareket ve hatırlatma saatleri bu aralığa göre yerleşir. Yetişkinler için önerilen uyku 7–9 saat.</p>
      <div class="toggle-row"><div><b>🏋️ Hareket programı</b><p class="tiny muted">Evde ekipmansız kuvvet + dışarıda yürüyüş</p></div>${sw('ex-toggle', d.exercise !== false)}</div>
      ${d.exercise !== false ? `
      <div class="stack"><b>Kuvvet antrenmanı günleri</b><p class="tiny muted">Haftada 2–4 gün; arka arkaya olmaması iyi olur. Diğer günler yürüyüş.</p>
        <div class="chips">${DOW.map((n) => `<button class="chip ${train.includes(n) ? 'on' : ''}" data-a="tday" data-v="${n}">${DAY3[n]}</button>`).join('')}</div></div>
      <label class="field">Yürüyüşe başlangıç süresi<select class="input" data-f="walkMin" data-type="num">${[15, 20, 25, 30, 40].map((n) => `<option value="${n}" ${+d.walkMin === n ? 'selected' : ''}>${n} dk (her 2 haftada +5 dk, en çok 45)</option>`).join('')}</select></label>
      <div class="stack"><b>Evde ekipman var mı?</b><div class="chips">
        ${[['dambil', '🏋️ Dambıl'], ['barfiks', '🪜 Barfiks barı']].map(([k, n]) => `<button class="chip ${(d.gear || []).includes(k) ? 'on' : ''}" data-a="toggle" data-k="gear" data-v="${k}">${n}</button>`).join('')}
        <span class="tiny muted" style="align-self:center">Yoksa sırt çantası + su şişeleri yeter.</span></div></div>
      <div class="card soft small">Haftada <b>${wm.mod} dk</b> orta tempolu hareket + <b>${wm.str} gün</b> kuvvet. DSÖ önerisi: ≥150 dk + 2 gün kuvvet ${wm.mod >= 150 && wm.str >= 2 ? '✓' : '— süre her 2 haftada artacak'}.</div>` : ''}`;
  }

  function fMeals(d) {
    const t = Planner.targets({ ...d, customTargets: d.customTargets });
    const on = Planner.enabledSlots(d);
    const row = (k, desc) => `<div class="toggle-row"><div><b>${SLOT_IC[k]} ${SLOT[k]}</b><p class="tiny muted">${desc}${on.includes(k) ? ` · ~${r0(t.kcal * t.shares[k])} kcal` : ''}</p></div>${sw('meal-toggle', on.includes(k), `data-k="${k}"`)}</div>`;
    return `
      ${row('breakfast', 'Simit-peynir, yumurta, menemen, tost…')}
      ${row('ara1', 'Meyve + bir avuç kuruyemiş')}
      ${row('lunch', 'Sandviç, dürüm, pilav, tencere yemeği + salata')}
      ${on.includes('lunch') ? `<div class="seg sm green"><button class="${d.lunchStyle !== 'soguk' ? 'on' : ''}" data-a="set" data-k="lunchStyle" data-v="sicak">🔥 Sıcak öğle</button><button class="${d.lunchStyle === 'soguk' ? 'on' : ''}" data-a="set" data-k="lunchStyle" data-v="soguk">❄️ Soğuk / götürülebilir</button></div>` : ''}
      ${row('ara2', 'Antrenman sonrası: simit-peynir, sandviç, yoğurt, shake')}
      ${row('dinner', 'Ev yemeği + salata')}
      ${row('gece', 'Yatmadan önce süt, yoğurt, kefir')}
      <p class="small muted">ⓘ Kilo alırken 3 büyük öğünü zorlamak yerine 5–6 öğüne bölmek hem iştahı hem sindirimi rahatlatır. Öğle ve akşam yemeğinin yanına salata otomatik eklenir.</p>`;
  }

  function fAvoid(d, full) {
    const ingIds = Object.keys(INGREDIENTS).sort((a, b) => INGREDIENTS[a].name.localeCompare(INGREDIENTS[b].name, 'tr'));
    return `
      <div class="stack"><b>Beslenme şeklin</b>
        <div class="chips">${DIETS.map((x) => `<button class="chip ${d.diet === x.id ? 'on' : ''}" data-a="set" data-k="diet" data-v="${x.id}">${x.name}</button>`).join('')}</div>
      </div>
      <div class="stack"><b>Alerjenler (tamamen hariç)</b>
        <div class="chips">${ALLERGENS.map((a) => `<button class="chip ${d.allergens.includes(a.id) ? 'on' : ''}" data-a="toggle" data-k="allergens" data-v="${a.id}">${a.name}</button>`).join('')}</div>
      </div>
      <div class="stack"><b>Görmek istemediğin yiyecekler</b>
        <div class="chips">${ingIds.map((id) => `<button class="chip ${d.excluded.includes(id) ? 'on x' : ''}" data-a="toggle" data-k="excluded" data-v="${id}">${esc(searchName(id))}</button>`).join('')}</div>
      </div>
      ${full && (d.dislikeWords || []).length ? `<div class="stack"><b>Beğenmediğin diğer şeyler</b><div class="chips">${d.dislikeWords.map((w) => `<button class="chip on x" data-a="toggle" data-k="dislikeWords" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div></div>` : ''}
      ${full && d.excludedRecipes.length ? `<div class="stack"><b>Önerilmeyecek tarifler</b><div class="chips">${d.excludedRecipes.map((id) => { const r = Planner.recipe(id); return r ? `<button class="chip on x" data-a="toggle" data-k="excludedRecipes" data-v="${id}">${esc(r.name)}</button>` : ''; }).join('')}</div></div>` : ''}`;
  }

  function fSwipe(d) {
    const i = ui.ob.swipe;
    if (i >= PREFS.length) {
      const liked = PREFS.filter((p) => d.likes.includes(p.id));
      const dis = PREFS.filter((p) => d.dislikes.includes(p.id));
      return `
        <div class="card stack center">
          <div style="font-size:54px">🍽️</div>
          <h2>Tercihlerin</h2>
          <p class="small muted">Bir seçim kural değil; planı bu yöne doğru eğer. İstediğin zaman Profil'den değiştirebilirsin.</p>
          <div class="chips" style="justify-content:center">${liked.map((p) => `<span class="chip on">♥ ${p.name}</span>`).join('') || '<span class="small muted">Beğendiğin bir tarz yok</span>'}</div>
          ${dis.length ? `<p class="tiny muted" style="margin-top:6px">DAHA AZ</p><div class="chips" style="justify-content:center">${dis.map((p) => `<span class="chip">✕ ${p.name}</span>`).join('')}</div>` : ''}
          <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm ghost" data-a="swipe-restart">↻ Tekrar kaydır</button><button class="btn sm ghost" data-a="swipe-undo">↶ Geri al</button></div>
        </div>`;
    }
    const card = (p, cls) => `
      <div class="swipe-card ${cls}" ${cls ? '' : 'id="swipe-top"'} style="${thumbBg('pref' + p.id)}">
        <span class="stamp yes">EVET</span><span class="stamp no">HAYIR</span>
        <div class="big">${p.emoji}</div>
        <div><div class="lbl">${p.name}</div><div class="dsc">${p.d}</div></div>
      </div>`;
    return `
      <div class="swipe-wrap">${PREFS[i + 1] ? card(PREFS[i + 1], 'back') : ''}${card(PREFS[i], '')}</div>
      <div class="swipe-btns">
        <button class="no" data-a="swipe" data-v="no" aria-label="İstemem">✕</button>
        <button class="undo" data-a="swipe-undo" aria-label="Geri al" ${i === 0 ? 'disabled' : ''}>↶</button>
        <button class="yes" data-a="swipe" data-v="yes" aria-label="Beğendim">♥</button>
      </div>
      <p class="tiny muted center">${i + 1} / ${PREFS.length} · Sağa kaydır: beğendim, sola: istemem</p>`;
  }

  function fKitchen(d) {
    return `
      <div class="equip">${EQUIPMENT.map((e) => `<button class="${d.equipment.includes(e.id) ? 'on' : ''}" data-a="toggle" data-k="equipment" data-v="${e.id}"><span>${e.emoji}</span>${e.name}</button>`).join('')}</div>
      <p class="tiny muted">Fırın ya da airfryer yoksa fırın tarifleri plana girmez.</p>`;
  }

  function fRhythm(d) {
    return `
      <div class="stack"><b>Ne kadar tekrar kabul edersin?</b>
        ${opt('repetition', 'az', d.repetition, 'Az tekrar', 'Daha çeşitli, ~15 yemek, daha çok mutfak')}
        ${opt('repetition', 'orta', d.repetition, 'Dengeli', '~10 yemek; çoğu bir kez pişir iki öğün ye')}
        ${opt('repetition', 'cok', d.repetition, 'Bol tekrar', '~6 yemek, en az mutfak saati, en ucuz liste')}
      </div>
      <label class="field">Hafta hangi gün başlasın?
        <select class="input" data-f="startDay" data-type="num">${[1, 2, 3, 4, 5, 6, 0].map((n) => `<option value="${n}" ${+d.startDay === n ? 'selected' : ''}>${DAY[n]}</option>`).join('')}</select>
      </label>`;
  }

  function fTargets(d, editable = true) {
    const t = Planner.targets({ ...d, customTargets: null });
    const custom = !!d.customTargets;
    return `
      <div class="card brand">
        <div class="row between"><div><p class="muted small">Günlük protein</p><div style="font-size:30px;font-weight:800">${custom ? d.customTargets.protein : t.protein} g</div></div>
        <div style="text-align:right"><p class="muted small">Günlük kalori</p><div style="font-size:30px;font-weight:800">${r0(custom ? d.customTargets.kcal : t.kcal)}</div></div></div>
      </div>
      <details ${custom ? '' : 'open'}><summary>Bu sayılar nereden geliyor?</summary>
        <div class="card soft stack small" style="margin-top:10px">${t.steps.map((s) => `<div>• ${esc(s)}</div>`).join('')}
        <p class="tiny muted">Protein her gün bir <b>taban</b>dır; kalori ±%6 bandında tutulur.</p></div>
      </details>
      ${editable ? `<label class="check"><input type="checkbox" data-a="custom-targets" ${custom ? 'checked' : ''}> Kendi hedeflerimi gireceğim</label>
      ${custom ? `<div class="grid-2">${numField('ct_kcal', d.customTargets.kcal, 'Kalori', 'kcal')}${numField('ct_protein', d.customTargets.protein, 'Protein', 'g')}</div>` : ''}` : ''}`;
  }

  function fObAI(d) {
    return `<div class="card stack" style="margin-top:4px">
      <div class="row between"><b>✨ Menüyü Gemini yazsın</b>${sw('aiplan-toggle', d.aiPlan !== false)}</div>
      <p class="tiny muted">İsteğe bağlı. Gemini (${esc(S.ai.model)}) tercihlerine göre bu haftaya özel tarifler yazar; porsiyon, protein ve fiyatı Tabak hesaplar.</p>
      ${d.aiPlan !== false ? `<input class="input" id="ob-key" type="password" placeholder="Gemini API anahtarı (AIza…)" value="${esc(S.ai.key)}" autocomplete="off">
      <p class="tiny muted">Anahtar yalnızca bu cihazda saklanır ve sadece Google'a gönderilir. <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Anahtar al</a></p>` : ''}
    </div>`;
  }

  // ---------- Kurulum ----------
  const STEPS = [
    null,
    ['Alışverişi nereden yapıyorsun?', 'Fiyatları marketine göre hesaplayalım.', fStore],
    ['Kimler yiyecek?', 'Porsiyonlar ve liste buna göre büyür.', fHousehold],
    ['Haftalık market bütçesi', 'Planı bu tutarın içinde tutmaya çalışırız.', fBudget],
    ['Seni biraz tanıyalım', 'Kalori ve protein hedefin için.', fBody],
    ['Hedef kilon', 'Sağlıklı bir hızla, adım adım.', fGoal],
    ['Günün ve hareketin', 'Saatlerine göre öğün ve spor programı.', fDay],
    ['Günde kaç öğün?', 'Planlamak istemediklerini kapat.', fMeals],
    ['Hiç görmek istemediğin bir şey var mı?', 'Seçtiklerin planına hiç girmez.', fAvoid],
    ['Nasıl bir hafta istersin?', 'Kartları kaydır; beğendiklerini daha sık görürsün.', fSwipe],
    ['Mutfağında neler var?', 'Olanları seç, ona göre tarif seçelim.', fKitchen],
    ['Haftanın ritmi', 'Tekrar ve başlangıç günü.', fRhythm],
    ['Günlük hedeflerin', 'Her gün bu tabana ve banda göre kontrol edilir.', (d) => fTargets(d) + fObAI(d)],
  ];
  const NSTEP = STEPS.length - 1;

  function vOnboarding() {
    const { step, d } = ui.ob;
    const [title, sub, fn] = STEPS[step];
    return `
      <div class="ob-top">
        <button class="icon-btn" data-a="ob-back" aria-label="Geri">←</button>
        <div class="progress"><i style="width:${(step / NSTEP) * 100}%"></i></div>
        <span class="small muted num">${step}/${NSTEP}</span>
      </div>
      <div class="stack-lg">
        <div class="stack" style="gap:14px"><h1 class="ob-title">${title}</h1><p class="ob-sub">${sub}</p></div>
        ${fn(d)}
      </div>
      <div class="ob-actions">
        ${step < NSTEP ? `<button class="btn primary block" data-a="ob-next">Devam et</button>` : `<button class="btn primary block" data-a="generate">Haftamı oluştur</button>`}
      </div>`;
  }

  // Kaydırma hareketi (sürükle-bırak)
  function bindSwipe() {
    const el = document.getElementById('swipe-top');
    if (!el) return;
    let x0 = null, dx = 0;
    const yes = el.querySelector('.stamp.yes'), no = el.querySelector('.stamp.no');
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
    el.addEventListener('pointermove', (e) => {
      if (x0 == null) return;
      dx = e.clientX - x0;
      el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      yes.style.opacity = Math.max(0, Math.min(1, dx / 90));
      no.style.opacity = Math.max(0, Math.min(1, -dx / 90));
    });
    const end = () => {
      if (x0 == null) return;
      x0 = null; el.style.transition = '';
      if (Math.abs(dx) > 90) swipe(dx > 0 ? 'yes' : 'no');
      else { el.style.transform = ''; yes.style.opacity = 0; no.style.opacity = 0; }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function swipe(v) {
    const d = ui.ob.d, p = PREFS[ui.ob.swipe];
    if (!p) return;
    const el = document.getElementById('swipe-top');
    d.likes = d.likes.filter((x) => x !== p.id); d.dislikes = d.dislikes.filter((x) => x !== p.id);
    (v === 'yes' ? d.likes : d.dislikes).push(p.id);
    ui.ob.hist.push(p.id);
    ui.ob.swipe++;
    if (el) { el.style.transform = `translateX(${v === 'yes' ? 420 : -420}px) rotate(${v === 'yes' ? 18 : -18}deg)`; el.style.opacity = 0; setTimeout(render, 220); } else render();
  }

  // ---------- Hazırlanıyor ----------
  function vPrep() {
    const p = ui.prep.profile;
    const t = Planner.targets(p);
    const n = Planner.enabledSlots(p).length * 7;
    const items = [
      ['Hedef', (Planner.GOAL_NAME[p.goal] || '') + (p.targetWeight && (p.goal === 'al' || p.goal === 'ver') ? ` · ${fmtKg(p.weight)} → ${fmtKg(p.targetWeight)} kg` : '')],
      ['Protein alt sınırı', t.protein + ' g'],
      ['Kalori', r0(t.kcal) + ' kcal'],
      ['Öğünler', `günde ${Planner.enabledSlots(p).length} öğün · ${n} öğün`],
      ['Mutfak', EQUIPMENT.filter((e) => p.equipment.includes(e.id)).map((e) => e.name).slice(0, 3).join(', ') || '—'],
      ['Bütçe', tl(p.budget)],
    ];
    if (ui.prep.useAI) items.push(['✨ Gemini menüyü yazıyor', ui.prep.ai === 'ok' ? ui.prep.aiCount + ' tarif' : ui.prep.ai === 'fail' ? 'ulaşılamadı' : S.ai.model]);
    const i = ui.prep.i;
    if (ui.prep.ai === 'fail' && !ui.prep.result) {
      const tr = ui.prep.tried || [];
      return `<div class="prep">
        <div>${brand()}</div>
        <div class="card warn stack">
          <h2>Gemini şu an yanıt vermiyor</h2>
          <p class="small">${esc(ui.prep.aiErr)}</p>
          ${tr.length ? `<p class="small muted">Denenen modeller: ${tr.map((m) => `<b>${esc(m)}</b>`).join(', ')}${tr.length === 1 ? ' (anahtarınla erişilebilen yeni nesil başka model bulunamadı)' : ''}.</p>` : ''}
          <p class="small muted">Google tarafındaki yoğunluk genelde birkaç dakikada geçer.</p>
        </div>
        <button class="btn primary block" data-a="prep-retry">↻ Tekrar dene</button>
        <button class="btn ghost block" data-a="prep-local">Bu hafta Tabak'ın hazır tarifleriyle devam et</button>
        <button class="link-btn small" data-a="prep-cancel">Vazgeç</button>
      </div>`;
    }
    return `<div class="prep">
      <div>${brand()}</div>
      <div><h1 style="font-size:24px">Haftan hazırlanıyor</h1><p class="small muted" style="margin-top:6px">Hedeflerini, yemek tercihlerini ve bütçeni bir araya getiriyoruz.</p></div>
      <div class="card list">${items.map(([k, v], j) => `<div class="li ${j === 6 ? (ui.prep.ai !== 'pending' ? 'done' : i >= 6 ? 'cur' : '') : j < i ? 'done' : j === i ? 'cur' : ''}"><span class="c">✓</span>${k}<b>${esc(v)}</b></div>`).join('')}</div>
      <p class="tiny muted">${ui.prep.useAI && ui.prep.ai === 'pending' && i >= 6 ? 'Gemini senin için bu haftanın tariflerini yazıyor; bu 10-40 saniye sürebilir…' : i >= items.length ? 'Tercihlerin hazır, haftan açılıyor…' : 'Yüzlerce kombinasyon bütçe, protein ve kaloriye göre deneniyor…'}</p>
    </div>`;
  }

  function doGenerate(profile, next = 'hazir') {
    // Güncel kilo = sabah tartılarının 7 günlük ortalaması (varsa)
    const cw = Progress.current(S.weights, null);
    if (cw) profile.weight = Math.round(cw * 10) / 10;
    if (!profile.fitStart) profile.fitStart = nextStartDate(profile.startDay);
    if (!S.goalStart) S.goalStart = { kg: profile.weight, d: todayISO() };
    const useAI = !!S.ai.key && profile.aiPlan !== false && profile.useAI !== false && !profile._noAI;
    delete profile._noAI; // yalnızca bu hafta için
    ui.prep = { i: 0, profile, next, result: null, useAI, ai: useAI ? 'pending' : 'off', aiCount: 0, aiErr: '', tried: [] };
    render();
    const build = (boost) => { ui.prep.result = Planner.generateWeek({ ...profile, _boost: boost }); };
    if (useAI) {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Gemini 4 dakikada yanıt vermedi.')), 240000));
      Promise.race([Gemini.generateWeekMenu({ key: S.ai.key, model: S.ai.model, profile, targets: Planner.targets(profile) }), timeout])
        .then((recs) => {
          if (!ui.prep) return;
          // önceki haftaların Gemini menü tariflerini temizle (kendi ürettiğin tarifler kalır)
          S.custom = S.custom.filter((r) => !r.weekly).concat(recs);
          Planner.setCustomRecipes(S.custom);
          ui.prep.ai = 'ok'; ui.prep.aiCount = recs.length; ui.prep.aiIds = recs.map((r) => r.id);
          build(ui.prep.aiIds);
        })
        // Gemini hiçbir modelden yanıt vermediyse kendi kendine yerel plana geçme: kullanıcıya sor
        .catch((e) => { if (!ui.prep) return; ui.prep.ai = 'fail'; ui.prep.aiErr = e.message; ui.prep.tried = e.tried || Gemini.tried || []; render(); });
    } else setTimeout(() => build([]), 60);
    const tick = setInterval(() => {
      if (!ui.prep) return clearInterval(tick);
      if (ui.prep.ai === 'fail' && !ui.prep.result) { clearInterval(tick); render(); return; }
      ui.prep.i++;
      if (ui.prep.i > 6 && ui.prep.result) {
        clearInterval(tick);
        const w = ui.prep.result;
        const aiInfo = { ai: ui.prep.ai, count: 0, err: ui.prep.aiErr, model: Gemini.lastModel || S.ai.model };
        ui.prep = null;
        if (w.error) { toast(w.error); render(); return; }
        S.profile = profile;
        S.plan = { days: w.days, generatedAt: w.generatedAt, startDate: nextStartDate(profile.startDay) };
        aiInfo.count = new Set(w.days.flatMap((d) => d.meals).filter((m) => (Planner.recipe(m.rid) || {}).weekly).map((m) => m.rid)).size;
        S.plan.ai = aiInfo;
        S.checked = {}; S.extras = {};
        ui.selDay = null;
        save();
        if (aiInfo.ai === 'ok' && aiInfo.model !== S.ai.model) toast(`${S.ai.model} yoğundu; menüyü ${aiInfo.model} yazdı.`);
        go(next);
        return;
      }
      render();
    }, 380);
  }

  // ---------- Plan hazır ----------
  function vReveal() {
    if (!S.plan) return vWelcome();
    const sm = Planner.weekSummary(S.plan, S.profile);
    const fails = sm.checks.filter((c) => !c.ok);
    const meals = S.plan.days.reduce((a, d) => a + d.meals.filter((m) => !Planner.isSnackSlot(m.slot)).length, 0);
    const snacks = S.plan.days.reduce((a, d) => a + d.meals.filter((m) => Planner.isSnackSlot(m.slot)).length, 0);
    return `
      <div class="stack-lg">
        <div class="hero stack">${brand()}<h1>Haftan hazır. 🎉</h1>
          <p class="muted">${sm.distinct} yemek, ${meals} ana öğün${snacks ? ` + ${snacks} ara öğün` : ''}, yaklaşık ${Math.max(1, Math.round(sm.minutes / 60))} saat mutfak. ${esc(storeName(S.profile.store))} fiyatlarıyla.</p>
          ${S.plan.ai && S.plan.ai.ai === 'ok' ? `<p class="small"><span class="badge ai">✨ ${esc(S.plan.ai.model || S.ai.model)}</span> Bu haftanın ${S.plan.ai.count} yemeğini Gemini senin için yazdı; porsiyon, protein ve fiyat hesapları Tabak'ta yapıldı.</p>` : ''}
          ${S.plan.ai && S.plan.ai.ai === 'fail' ? `<p class="small muted">Gemini'ye ulaşılamadı (${esc(S.plan.ai.err)}); plan hazır tariflerle oluşturuldu.</p>` : ''}</div>
        <div class="card">
          ${S.plan.days.map((d, i) => { const c = sm.checks[i]; return `<div class="reveal-day" style="animation-delay:${i * 70}ms"><div><b>${dayLabel(i, true)}</b><p class="small muted num">${r0(c.t.p)} g protein · ${r0(c.t.kcal)} kcal</p></div><span class="badge ${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓ hedefte' : '! ' + r0(c.pGap) + ' g eksik'}</span></div>`; }).join('')}
        </div>
        ${fails.length ? `<div class="card warn small"><b>${fails.length} gün protein tabanının altında kalıyor</b> (en fazla ${r0(Math.max(...fails.map((c) => c.pGap)))} g). Bu kısıtlarla bulunabilen en iyi hafta bu; kısıtları gevşetebilir ya da Asistan'dan yüksek proteinli tarif üretebilirsin.</div>` : ''}
        ${costCard(sm.cost)}
        <button class="btn primary block" data-a="go" data-to="bugun">Bugüne git</button>
      </div>`;
  }

  function costCard(cost) {
    const b = S.profile.budget;
    const over = cost > b;
    return `<div class="card stack">
      <div class="row between"><span class="small muted">Bu hafta yenecek yiyecek</span><span class="pill ${over ? 'bad' : 'ok'}">${over ? `${tl(cost - b)} aşıyor` : `✓ ${tl(b)} bütçeye uyuyor`}</span></div>
      <div class="bigprice">${tl2(cost)}</div>
      <div class="bar ${over ? 'over' : ''}"><i style="width:${Math.min(100, (cost / b) * 100)}%"></i></div>
      ${over ? `<p class="tiny muted">Bu hedefler ve haneyle bulunabilen en ucuz hafta bu. Bütçeyi artırmak, daha uygun bir market ya da "Bol tekrar" seçmek maliyeti düşürür.</p>` : ''}
    </div>`;
  }

  // ---------- Plan ----------
  function leftoverNote(di, slot) {
    const m = S.plan.days[di].meals.find((x) => x.slot === slot);
    if (!m || !m.batch) return '';
    const order = [];
    S.plan.days.forEach((d, i) => sortMeals(d.meals).forEach((x) => { if (x.batch) order.push([i, x]); }));
    const idx = order.findIndex(([i, x]) => i === di && x === m);
    for (let j = idx - 1; j >= 0; j--) if (order[j][1].batch === m.batch) return order[j][0] === di ? 'öğlenden kalan' : 'önceden pişmiş';
    return '';
  }

  const ateOf = (m) => (m.log ? m.log.ate : m.done ? 1 : 0);
  const ATE_TXT = { 0: 'atlandı', 0.5: 'yarısı yendi', 1: 'yendi', 1.25: 'fazlası yendi' };
  function mealCard(di, m, time) {
    const r = Planner.recipe(m.rid);
    if (!r) return '';
    const mac = Planner.mealMacros(m);
    const side = m.side ? Planner.recipe(m.side) : null;
    const lo = leftoverNote(di, m.slot);
    const a = `data-rid="${r.id}" data-day="${di}" data-slot="${m.slot}"`;
    const snack = Planner.isSnackSlot(m.slot);
    const st = m.log ? (m.log.replaced ? 'yerine başka şey yendi' : ATE_TXT[m.log.ate] || 'yendi') : '';
    return `
      <div class="mcard ${ateOf(m) > 0 ? 'done' : ''} ${m.eatenOut || (m.log && !m.log.ate) ? 'out' : ''} ${snack ? 'snack' : ''}">
        <div class="mthumb" style="${thumbBg(r.id)}" data-a="recipe" ${a}>${r.emoji}<button class="mcheck ${ateOf(m) > 0 ? 'on' : ''}" data-a="tick" data-day="${di}" data-slot="${m.slot}" aria-label="Yedim">✓</button></div>
        <div class="mbody">
          <div class="mslot">${time ? `<b class="num">${time}</b> · ` : ''}${SLOT_IC[m.slot] || ''} ${SLOT[m.slot] || ''}${lo ? ` · <span style="color:var(--accent)">${lo}</span>` : ''}${r.source === 'ai' ? ' <span class="badge ai">AI</span>' : ''}</div>
          <div class="mname" data-a="recipe" ${a}>${esc(r.name)}${snack && Math.abs(m.scale - 1) > 0.01 ? ` <span class="small muted">×${String(Math.round(m.scale * 100) / 100).replace('.', ',')}</span>` : ''}</div>
          ${side ? `<div class="small muted mside" data-a="recipe" data-rid="${side.id}">+ ${side.emoji} ${esc(side.name)}</div>` : ''}
          <div class="mmeta num">${m.eatenOut ? '🍴 Dışarıda yendi' : `🔥 ${r0(mac.kcal)} kcal · 💪 ${r0(mac.p)} g protein`}${snack ? '' : ` · ⏱ ${r.minutes} dk`}</div>
          ${st ? `<div class="tiny" style="color:var(--brand);font-weight:700">✓ ${st}</div>` : ''}
          <div class="mact"><button class="btn sm ghost" data-a="recipe" ${a}>${snack ? 'Detay' : 'Tarifi gör'}</button><button class="more" data-a="meal-menu" data-day="${di}" data-slot="${m.slot}" aria-label="Seçenekler">⋯</button></div>
        </div>
      </div>`;
  }

  // Bir günün saatli akışı: öğün kartları + o günün spor/yürüyüş satırı (Menü ekranı için)
  function dayAgenda(di) {
    const day = S.plan.days[di];
    const date = dayDate(di), key = iso(date);
    const sess = Fitness.session(S.profile, date, S.profile.fitStart);
    const slots = sortMeals(day.meals).map((m) => m.slot);
    const fitLog = S.fit.log[key];
    return Fitness.timeline(S.profile, slots, sess).map((x) => {
      if (x.slot) { const m = day.meals.find((mm) => mm.slot === x.slot); return m ? mealCard(di, m, x.hhmm) : ''; }
      if (x.key === 'hareket') {
        const kc = Fitness.sessionKcal(sess, S.profile.weight);
        return `<div class="tl-item act agenda-fit" data-a="workout" data-date="${key}"><span class="tl-ic">${x.ic}</span><div class="grow"><div class="small"><b class="num">${x.hhmm}</b> · <b>${esc(x.title)}</b>${fitLog && fitLog.done ? ' <span style="color:var(--brand)">✓</span>' : ''}</div><div class="tiny muted">${esc(x.sub)} · ~${kc.gross} kcal</div></div><span class="muted">›</span></div>`;
      }
      if (x.key === 'uyan' || x.key === 'uyku') return `<div class="agenda-line tiny muted"><span>${x.ic}</span> <b class="num">${x.hhmm}</b> · ${esc(x.title)}</div>`;
      return '';
    }).join('');
  }

  function streak() {
    let n = 0, d = today0();
    if (!S.doneDays[iso(d)]) d = addDays(d, -1);
    while (S.doneDays[iso(d)]) { n++; d = addDays(d, -1); }
    return n;
  }

  function listStats() {
    const L = shopping();
    const all = L.items.filter((x) => !S.pantry[x.id]);
    return { n: all.length, got: all.filter((x) => S.checked[x.id]).length };
  }

  function vPlan() {
    const idx = planDayIndex();
    const sm = Planner.weekSummary(S.plan, S.profile);
    const h = new Date().getHours();
    const hello = h < 11 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
    const st = streak();
    const seg = `<div class="seg"><button class="${ui.planMode === 'hafta' ? 'on' : ''}" data-a="plan-mode" data-m="hafta">Haftalık</button><button class="${ui.planMode === 'gun' ? 'on' : ''}" data-a="plan-mode" data-m="gun">Gün gün</button></div>`;
    const header = `<div class="greet"><div><p class="small muted">${hello}${st ? ` · <span class="streak" style="padding:3px 9px">🔥 ${st} gün</span>` : ''}</p><h1>Haftanın menüsü</h1><p class="small muted" style="margin-top:4px">${dayLabel(0)} – ${dayLabel(6)} · ${esc(storeName(S.profile.store))}</p></div><div class="row" style="gap:6px"><button class="btn sm ghost" data-a="go" data-to="tarifler">📖 Tarifler</button><button class="btn sm ghost" data-a="regen">↻ Yenile</button></div></div>`;
    if (ui.planMode === 'hafta') {
      return `<div class="stack-lg">${header}${seg}
        <div class="card"><div class="stat-row">
          <div class="stat"><b class="num">${sm.okDays}/7</b><span class="tiny muted">gün hedefte</span></div>
          <div class="stat"><b class="num">${sm.distinct}</b><span class="tiny muted">farklı yemek</span></div>
          <div class="stat"><b class="num">~${Math.max(1, Math.round(sm.minutes / 60))} sa</b><span class="tiny muted">mutfak</span></div>
        </div></div>
        ${costCard(sm.cost)}
        ${S.plan.days.map((d, i) => { const c = sm.checks[i]; return `
          <div class="stack">
            <div class="row between" style="padding:0 4px"><div><b>${dayLabel(i, true)}</b> <span class="small muted num">· ${r0(c.t.p)} g protein · ${r0(c.t.kcal)} kcal</span></div><span class="badge ${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '! ' + r0(c.pGap) + ' g'}</span></div>
            ${dayAgenda(i)}
          </div>`; }).join('')}
      </div>`;
    }
    const sel = ui.selDay ?? Math.max(0, Math.min(6, idx));
    const day = S.plan.days[sel];
    const { k: eatK, p: eatP } = eaten(sel);
    const t = sm.T;
    const ls = listStats();
    const allOut = day.meals.every((m) => m.eatenOut);
    let banner = '';
    if (idx < 0) banner = `<div class="card soft small">Planın <b>${dayLabel(0, true)}</b> günü başlıyor. Bu arada alışverişini yapabilirsin.</div>`;
    if (idx > 6) banner = `<div class="card warn stack"><b>Bu haftanın planı bitti.</b><button class="btn primary" data-a="regen">Yeni hafta oluştur</button></div>`;
    return `
      <div class="stack-lg">
        ${header}${seg}${banner}
        <div class="weekstrip">
          ${S.plan.days.map((_, i) => { const d = dayDate(i); const c = sm.checks[i]; return `<button class="daychip ${i === sel ? 'sel' : ''} ${i === idx ? 'today' : ''}" data-a="sel-day" data-i="${i}"><span>${DAY3[d.getDay()]}</span><span class="n">${d.getDate()}</span><span class="s">${c.ok ? '✓' : '!'}</span></button>`; }).join('')}
        </div>
        <div class="meters">
          <div class="meter"><p class="small muted">Protein</p><div class="big num">${r0(eatP)}<span class="small muted"> / ${t.protein} g</span></div><div class="bar"><i style="width:${Math.min(100, (eatP / t.protein) * 100)}%"></i></div></div>
          <div class="meter"><p class="small muted">Kalori</p><div class="big num">${r0(eatK)}<span class="small muted"> / ${r0(t.kcal)}</span></div><div class="bar accent"><i style="width:${Math.min(100, (eatK / t.kcal) * 100)}%"></i></div></div>
        </div>
        <div class="section-title"><h2>${sel === idx ? '☀️ Bugünün öğünleri' : dayLabel(sel, true)}</h2><span class="small muted num">${day.meals.filter((m) => ateOf(m) > 0).length}/${day.meals.length} yendi</span></div>
        <div class="stack">${dayAgenda(sel)}</div>
        <button class="btn ghost" data-a="day-out" data-day="${sel}">${allOut ? '↩︎ Planlı güne dön' : '🍽️ Tüm gün dışarıdayım'}</button>
        <div class="card shopcard" data-a="go" data-to="liste">
          <div class="ic">🛒</div>
          <div class="grow"><b>Alışveriş listesi</b><p class="small muted">${ls.n} ürün, reyonlara göre</p><div class="bar" style="margin-top:6px"><i style="width:${ls.n ? (ls.got / ls.n) * 100 : 0}%"></i></div></div>
          <div class="pct num">${ls.n ? Math.round((ls.got / ls.n) * 100) : 0}%</div>
        </div>
      </div>`;
  }

  // ---------- Günlük kayıt (yenenler, kilo, su, hareket) ----------
  const todayISO = () => iso(today0());
  const mealTime = (slot) => { const x = Fitness.timeline(S.profile, [slot], null).find((i) => i.slot === slot); return x ? x.hhmm : ''; };
  function eaten(di) {
    const d = S.plan.days[di]; const key = iso(dayDate(di));
    let k = 0, p = 0;
    for (const m of d.meals) {
      if (m.eatenOut) continue;
      const a = ateOf(m); if (!a) continue;
      const x = Planner.mealMacros(m); k += x.kcal * a; p += x.p * a;
    }
    for (const f of S.food[key] || []) { k += +f.kcal || 0; p += +f.p || 0; }
    return { k, p };
  }
  function updateDayLog(di) {
    const key = iso(dayDate(di)); const e = eaten(di); const t = T();
    const logged = S.plan.days[di].meals.some((m) => m.log) || (S.food[key] || []).length;
    if (logged) S.daylog[key] = { k: Math.round(e.k), p: Math.round(e.p), tk: t.kcal, tp: t.protein }; else delete S.daylog[key];
  }
  function setLog(di, slot, ate, extra = {}) {
    const m = S.plan.days[di].meals.find((x) => x.slot === slot);
    if (!m) return;
    if (ate == null) { delete m.log; m.done = false; } else { m.log = { ate, at: Date.now(), ...extra }; m.done = ate > 0; m.eatenOut = false; }
    markDayDone(di); updateDayLog(di); save();
  }
  function nowMinutes() {
    const n = new Date(); let x = n.getHours() * 60 + n.getMinutes();
    if (x < Fitness.toMin(S.profile.wake || '09:00') - 180) x += 1440; // gece yarısından sonra: hâlâ "bugün"
    return x;
  }
  function adherence(days = 14) {
    const from = addDays(today0(), -days);
    const xs = Object.entries(S.daylog || {}).filter(([d]) => parseISO(d) >= from && d !== todayISO());
    if (xs.length < 4) return null;
    const pct = xs.reduce((a, [, v]) => a + v.k / v.tk, 0) / xs.length;
    const pp = xs.reduce((a, [, v]) => a + v.p / v.tp, 0) / xs.length;
    return { pct, pp, n: xs.length };
  }
  const water = () => S.water[todayISO()] || 0;
  const waterGoal = () => Math.max(8, Math.min(14, Math.round((S.profile.weight * 35) / 250)));

  function weightCard(compact) {
    const key = todayISO();
    const last = Progress.latest(S.weights);
    if (S.weights[key]) {
      const cur = Progress.current(S.weights, S.profile.weight);
      return compact ? '' : `<div class="card soft small row between"><span>⚖️ Bugün <b>${fmtKg(S.weights[key])} kg</b></span><span class="muted">7 günlük ortalama ${fmtKg(cur)} kg</span></div>`;
    }
    return `<div class="card stack">
      <div class="row between"><b>⚖️ Günaydın, tartıldın mı?</b>${last ? `<span class="tiny muted">son: ${fmtKg(last.kg)} kg</span>` : ''}</div>
      <div class="row"><div class="input-wrap grow"><input class="input num" id="w-in" type="number" step="0.1" inputmode="decimal" placeholder="${fmtKg(last ? last.kg : S.profile.weight)}"><span class="suffix">kg</span></div><button class="btn primary" data-a="w-save">Kaydet</button></div>
      <p class="tiny muted">Her sabah tuvaletten sonra, kahvaltıdan önce, aynı kıyafetle. Günlük ±1 kg oynama normaldir (su, tuz, sindirim); Tabak 7 günlük ortalamaya bakar.</p>
    </div>`;
  }

  function checkinCard(di, m, time) {
    const r = Planner.recipe(m.rid); const side = m.side ? Planner.recipe(m.side) : null;
    const b = (v, t) => `<button class="btn sm ${v === 1 ? 'primary' : 'ghost'}" data-a="log" data-day="${di}" data-slot="${m.slot}" data-v="${v}">${t}</button>`;
    return `<div class="card checkin stack">
      <div class="row between"><b>${SLOT_IC[m.slot]} ${SLOT[m.slot]} nasıl geçti?</b><span class="tiny muted num">${time}</span></div>
      <p class="small muted">${r.emoji} ${esc(r.name)}${side ? ' + ' + esc(side.name) : ''}</p>
      <div class="ci-btns">${b(1, '✅ Hepsini yedim')}${b(0.5, '½ Yarısını')}${b(1.25, '➕ Fazlasını')}<button class="btn sm ghost" data-a="food-open" data-day="${di}" data-slot="${m.slot}">🔄 Başka bir şey yedim</button>${b(0, '⏭ Atladım')}</div>
    </div>`;
  }

  // ---------- Hızlı ekleme ve "açığı kapat" ----------
  // Ölçüler ev ölçüsüdür; kalori/protein veritabanındaki 100 g değerlerinden hesaplanır.
  const QUICK = [
    { id: 'sut', n: '1 büyük bardak süt', e: '🥛', ing: { sut: 250 } },
    { id: 'muz_sut', n: 'Muz + 1 bardak süt', e: '🍌', ing: { muz: 120, sut: 250 } },
    { id: 'findik', n: '1 avuç fındık (30 g)', e: '🌰', ing: { findik: 30 } },
    { id: 'ceviz_uzum', n: 'Ceviz + kuru üzüm (avuç)', e: '🍇', ing: { ceviz: 20, kuru_uzum: 30 } },
    { id: 'fe_ekmek', n: 'Fıstık ezmeli ekmek (1 dilim)', e: '🥜', ing: { ekmek: 50, fistik_ezmesi: 20 } },
    { id: 'tahin_pekmez', n: 'Tahin-pekmez + 1 dilim ekmek', e: '🍯', ing: { tahin: 15, pekmez: 20, ekmek: 50 } },
    { id: 'yumurta2', n: '2 haşlanmış yumurta', e: '🥚', ing: { yumurta: 120 } },
    { id: 'suzme_bal', n: 'Süzme yoğurt (200 g) + bal', e: '🍶', ing: { suzme_yogurt: 200, bal: 10 } },
    { id: 'simit_peynir', n: 'Simit + 2 üçgen peynir', e: '🥯', ing: { simit: 110, ucgen_peynir: 25 } },
    { id: 'kefir', n: '1 büyük bardak kefir', e: '🥤', ing: { kefir: 250 } },
    { id: 'peynir_ekmek', n: 'Beyaz peynirli ekmek (2 dilim)', e: '🧀', ing: { ekmek: 100, beyaz_peynir: 40 } },
  ];
  function quickMac(q) {
    let kcal = 0, p = 0;
    for (const [id, g] of Object.entries(q.ing)) { const i = INGREDIENTS[id]; if (!i) return null; kcal += (i.kcal * g) / 100; p += (i.p * g) / 100; }
    return { kcal: Math.round(kcal / 5) * 5, p: Math.round(p) };
  }
  function quickOk(q) {
    const pr = S.profile;
    return Object.keys(q.ing).every((id) => {
      const i = INGREDIENTS[id]; if (!i) return false;
      if ((pr.excluded || []).includes(id)) return false;
      if ((pr.allergens || []).some((a) => (i.al || []).includes(a))) return false;
      if (pr.diet === 'vegan' && i.animal) return false;
      if ((pr.dislikeWords || []).some((w) => lowTr(i.name).includes(lowTr(w)))) return false;
      return true;
    });
  }
  const quickList = () => QUICK.filter(quickOk).map((q) => ({ ...q, ...quickMac(q) })).filter((q) => q.kcal);
  function gapCard(di, tl, nm, e, t) {
    const day = S.plan.days[di];
    if (!day.meals.some((m) => m.log) || day.meals.every((m) => m.eatenOut)) return '';
    // Henüz saati gelmemiş ve işaretlenmemiş öğünler zaten yenilecek sayılır
    let leftK = 0, leftP = 0;
    for (const x of tl) {
      if (!x.slot || x.t + 45 <= nm) continue;
      const m = day.meals.find((mm) => mm.slot === x.slot); if (!m || m.log || m.eatenOut) continue;
      const mac = Planner.mealMacros(m); leftK += mac.kcal; leftP += mac.p;
    }
    const gk = t.kcal - e.k - leftK, gp = t.protein - e.p - leftP;
    if (gk < 200 && gp < 20) return '';
    const sleepT = tl.length ? tl[tl.length - 1].t : 1440;
    const late = nm > sleepT - 60;
    const want = Math.min(gk, late ? 300 : 600);
    const opts = quickList().map((q) => ({ q, sc: Math.abs(q.kcal - want) / 100 - (gp > 15 ? q.p / 12 : 0) + (late && q.kcal > 350 ? 2 : 0) })).sort((a, b) => a.sc - b.sc).slice(0, 4).map((x) => x.q);
    return `<div class="card gap stack">
      <div class="row between"><b>🎯 Hedefe kalan</b><span class="small num"><b>${r0(Math.max(0, gk))} kcal</b> · ${r0(Math.max(0, gp))} g protein</span></div>
      <p class="small muted">${leftK ? `Sıradaki öğünler sayıldıktan sonra kalan açık. ` : ''}${late ? 'Uykuya az kaldı; hafif ve proteinli bir şey yeterli.' : 'Kilo almak için en zor kısım yeterince yemek; aşağıdakilerden birini ekle:'}</p>
      <div class="quick">${opts.map((q) => `<button class="qchip" data-a="quick" data-q="${q.id}" data-day="${di}"><span>${q.e}</span><span class="grow">${esc(q.n)}</span><b class="num">${q.kcal} kcal · ${q.p} g</b></button>`).join('')}</div>
    </div>`;
  }

  function vToday() {
    const now = new Date();
    const h = now.getHours();
    const hello = h < 5 ? 'İyi geceler' : h < 11 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
    const st = streak();
    const head = `<div class="greet"><div><p class="small muted">${hello}${st ? ` · <span class="streak" style="padding:3px 9px">🔥 ${st} gün</span>` : ''}</p><h1>${DAY[now.getDay()]}, ${now.getDate()} ${MON[now.getMonth()]}</h1></div><button class="icon-btn" data-a="go" data-to="asistan" aria-label="Asistan">✨</button></div>`;
    const idx = planDayIndex();
    if (idx < 0 || idx > 6) {
      return `<div class="stack-lg">${head}${weightCard()}
        ${idx < 0 ? `<div class="card soft stack"><b>Planın ${dayLabel(0, true)} başlıyor.</b><p class="small muted">Bu arada alışverişini yapabilirsin.</p><button class="btn ghost" data-a="go" data-to="liste">🛒 Alışveriş listesi</button></div>` : `<div class="card warn stack"><b>Bu haftanın planı bitti.</b><p class="small muted">Yeni hafta güncel kilon ve tartı trendinle hesaplanır.</p><button class="btn primary" data-a="regen">Yeni hafta oluştur</button></div>`}
      </div>`;
    }
    const di = idx, day = S.plan.days[di], key = todayISO();
    const t = T(); const e = eaten(di);
    const sess = Fitness.session(S.profile, today0(), S.profile.fitStart);
    const slots = sortMeals(day.meals).map((m) => m.slot);
    const tl = Fitness.timeline(S.profile, slots, sess);
    const nm = nowMinutes();
    const pend = tl.filter((x) => x.slot && nm >= x.t + 45).map((x) => ({ x, m: day.meals.find((m) => m.slot === x.slot) })).filter(({ m }) => m && !m.log && !m.eatenOut).slice(-2);
    const next = tl.find((x) => x.t + 30 > nm);
    const fitLog = S.fit.log[key];
    const kc = Fitness.sessionKcal(sess, S.profile.weight);
    const foods = S.food[key] || [];
    const wg = waterGoal(), wn = water();
    const rowOf = (x) => {
      const past = x.t + 30 <= nm, cur = next === x;
      if (x.slot) {
        const m = day.meals.find((mm) => mm.slot === x.slot);
        return `<div class="tl-row ${past ? 'past' : ''} ${cur ? 'cur' : ''}"><div class="tl-dot"></div><div class="tl-body">${mealCard(di, m, x.hhmm)}</div></div>`;
      }
      const done = (x.key === 'hareket' && fitLog && fitLog.done) || (x.key === 'uyan' && S.weights[key]);
      const click = x.key === 'hareket' ? `data-a="workout" data-date="${key}"` : '';
      return `<div class="tl-row ${past ? 'past' : ''} ${cur ? 'cur' : ''}"><div class="tl-dot"></div><div class="tl-body"><div class="tl-item ${x.key === 'hareket' ? 'act' : ''}" ${click}>
        <span class="tl-ic">${x.ic}</span><div class="grow"><div class="small"><b class="num">${x.hhmm}</b> · <b>${esc(x.title)}</b>${done ? ' <span style="color:var(--brand)">✓</span>' : ''}</div><div class="tiny muted">${esc(x.sub)}${x.key === 'hareket' ? ` · ~${kc.gross} kcal` : ''}</div></div>${x.key === 'hareket' ? '<span class="muted">›</span>' : ''}</div></div></div>`;
    };
    return `
      <div class="stack-lg">
        ${head}
        ${pend.map(({ x, m }) => checkinCard(di, m, x.hhmm)).join('')}
        ${weightCard(true)}
        <div class="meters">
          <div class="meter"><p class="small muted">Protein</p><div class="big num">${r0(e.p)}<span class="small muted"> / ${t.protein} g</span></div><div class="bar"><i style="width:${Math.min(100, (e.p / t.protein) * 100)}%"></i></div></div>
          <div class="meter"><p class="small muted">Kalori</p><div class="big num">${r0(e.k)}<span class="small muted"> / ${r0(t.kcal)}</span></div><div class="bar accent"><i style="width:${Math.min(100, (e.k / t.kcal) * 100)}%"></i></div></div>
        </div>
        ${gapCard(di, tl, nm, e, t)}
        <div class="card water"><div class="row between"><b>💧 Su</b><span class="small muted num">${wn}/${wg} bardak · ${(wn * 0.25).toLocaleString('tr-TR')} L</span></div>
          <div class="glasses">${Array.from({ length: wg }, (_, i) => `<button class="gl ${i < wn ? 'on' : ''}" data-a="water" data-v="${i + 1 === wn ? i : i + 1}" aria-label="${i + 1}. bardak"></button>`).join('')}</div></div>
        ${foods.length ? `<div class="card stack small"><b>Plan dışı yediklerin</b>${foods.map((f, i) => `<div class="row between"><span>${esc(f.text)}${f.src === 'gemini' ? ' <span class="badge ai">AI</span>' : ''}</span><span class="num muted">${r0(f.kcal)} kcal · ${r0(f.p)} g <button class="link-btn" data-a="food-del" data-i="${i}">✕</button></span></div>`).join('')}</div>` : ''}
        <div class="section-title"><h2>Günün akışı</h2><span class="small muted">${esc(S.profile.wake || '09:00')} – ${esc(S.profile.sleep || '00:00')}</span></div>
        <div class="timeline">${tl.map(rowOf).join('')}</div>
        <div class="grid-2"><button class="btn ghost" data-a="food-open" data-day="${di}">➕ Plan dışı yedim</button><button class="btn ghost" data-a="day-out" data-day="${di}">${day.meals.every((m) => m.eatenOut) ? '↩︎ Planlı güne dön' : '🍽️ Tüm gün dışarıdayım'}</button></div>
        <p class="tiny muted center">Hedefin: ${Planner.GOAL_NAME[S.profile.goal]}${S.profile.targetWeight && S.profile.goal !== 'koru' ? ` · ${fmtKg(S.profile.targetWeight)} kg` : ''} · ${r0(t.kcal)} kcal, ${t.protein} g protein</p>
      </div>`;
  }

  // ---------- Plan dışı yemek ----------
  function openFood(di, slot) {
    ui.food = ui.food && ui.food.di === di && ui.food.slot === slot ? ui.food : { di, slot, text: '', est: null, busy: false, kcal: '', p: '' };
    const f = ui.food;
    const m = slot ? S.plan.days[di].meals.find((x) => x.slot === slot) : null;
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><h2>Ne yedin?</h2><p class="small muted">${m ? `${SLOT[slot]} yerine yediğin. Planlı öğün "yenmedi" sayılır.` : 'Plan dışı atıştırmalık, dışarıda yemek, içecek…'} Ne kadar olduğunu da yazarsan tahmin daha iyi olur.</p></div>
      <textarea class="input" id="food-txt" rows="2" placeholder="Ör: 1 lahmacun, yarım porsiyon ezme, 1 ayran">${esc(f.text)}</textarea>
      ${m ? '' : `<details class="small"><summary>⚡ Hızlı seç (ev ölçüleri)</summary><div class="quick" style="margin-top:8px">${quickList().map((q) => `<button class="qchip" data-a="quick-fill" data-q="${q.id}"><span>${q.e}</span><span class="grow">${esc(q.n)}</span><b class="num">${q.kcal} kcal · ${q.p} g</b></button>`).join('')}</div></details>`}
      ${S.ai.key ? `<button class="btn ghost" data-a="food-ai" ${f.busy ? 'disabled' : ''}>${f.busy ? '<span class="spinner"></span> Hesaplanıyor' : '✨ Gemini ile kalorisini hesapla'}</button>` : '<p class="tiny muted">Gemini anahtarı eklersen yazdığını kalemlere ayırıp kalorisini tahmin eder.</p>'}
      ${f.est ? `<div class="card soft small stack" style="gap:4px">${f.est.items.map((x) => `<div class="row between"><span>${esc(x.name)} <span class="muted">(${esc(x.amount)})</span></span><span class="num">${r0(x.kcal)} kcal · ${r0(x.protein)} g</span></div>`).join('')}
        <div class="row between"><b>Toplam</b><b class="num">${r0(f.est.kcal)} kcal · ${r0(f.est.protein)} g protein</b></div>
        <p class="tiny muted">Güven: ${{ yuksek: 'yüksek', orta: 'orta', dusuk: 'düşük' }[f.est.confidence] || '—'}${f.est.note ? ' · ' + esc(f.est.note) : ''}. Rakamları aşağıda düzeltebilirsin.</p></div>` : ''}
      <div class="grid-2">${`<label class="field">Kalori<div class="input-wrap"><input class="input num" id="food-k" type="number" inputmode="decimal" value="${esc(f.kcal)}"><span class="suffix">kcal</span></div></label>`}${`<label class="field">Protein<div class="input-wrap"><input class="input num" id="food-p" type="number" inputmode="decimal" value="${esc(f.p)}"><span class="suffix">g</span></div></label>`}</div>
      <button class="btn primary block" data-a="food-save">Kaydet</button>
    </div>`);
  }

  // ---------- Hareket ----------
  function openWorkout(dateISO) {
    const pr = S.profile; const date = parseISO(dateISO); ui.wDate = dateISO;
    const s = Fitness.session(pr, date, pr.fitStart);
    const kc = Fitness.sessionKcal(s, pr.weight);
    const log = S.fit.log[dateISO];
    let body = '';
    if (s.type === 'guc') {
      const w = WORKOUTS[s.tpl];
      body = `
        <div class="stack" style="gap:6px"><p class="small muted">${DAY[date.getDay()]} · programın ${s.week + 1}. haftası</p><h2>🏋️ ${esc(w.name)}</h2>
          <p class="small muted">~${s.minutes} dk · her hareket <b>${s.sets} set</b>${s.week < 2 ? ' (ilk 2 hafta alışma)' : ''} · setler arası 60–90 sn dinlen · ~${kc.gross} kcal</p></div>
        <div class="card soft small"><b>Isınma (5 dk)</b><div class="muted">${WARMUP.join(' · ')}</div></div>
        ${w.ex.map((id, n) => {
          const ex = EXERCISES[id]; const v = Fitness.variant(id, S.fit.level[id], pr.gear);
          return `<div class="card stack" style="gap:6px">
            <div class="row between"><div><p class="tiny muted">${n + 1}. ${esc(ex.name)} · ${esc(ex.muscle)}</p><b>${esc(v.n)}</b></div><b class="num" style="white-space:nowrap">${s.sets} × ${esc(v.r)}</b></div>
            <details><summary class="small">Nasıl yapılır?</summary><ol class="small muted" style="margin:6px 0 0 18px">${ex.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="tiny" style="margin-top:4px">💡 ${esc(ex.cue)}</p></details>
            <div class="row" style="gap:6px"><button class="btn sm ghost" data-a="lvl" data-ex="${id}" data-d="-1" ${v.idx <= 0 ? 'disabled' : ''}>↓ Zor geldi</button><button class="btn sm ghost" data-a="lvl" data-ex="${id}" data-d="1" ${v.idx >= v.max ? 'disabled' : ''}>↑ Kolay geldi</button><span class="tiny muted">seviye ${v.idx + 1}/${v.max + 1}</span></div>
          </div>`;
        }).join('')}
        <div class="card soft small"><b>Soğuma (3 dk)</b><div class="muted">${COOLDOWN.join(' · ')}</div><div class="muted" style="margin-top:4px">Ardından ${s.walk} dk hafif yürüyüş.</div></div>
        <p class="tiny muted">Aşamalı yüklenme: tüm setlerde aralığın üst sınırını temiz formla yapabildiğinde "Kolay geldi" ile bir sonraki zorluğa geç. Ağrı (eklem, keskin) varsa dur; kas yorgunluğu normaldir.</p>`;
    } else if (s.type === 'yuruyus' || s.type === 'mobilite') {
      const wm = s.type === 'yuruyus' ? s.minutes : s.walk;
      body = `
        <div class="stack" style="gap:6px"><p class="small muted">${DAY[date.getDay()]} · programın ${s.week + 1}. haftası</p><h2>${s.type === 'mobilite' ? '🧘 Dinlenme günü' : s.long ? '🚶 Uzun yürüyüş' : '🚶 Tempolu yürüyüş'}</h2>
          <p class="small muted">${wm} dk yürüyüş${s.type === 'mobilite' ? ` + ${s.minutes} dk esneme` : ''} · ≈ ${r0(wm * 110)} adım · ~${kc.gross} kcal</p></div>
        <div class="card small stack" style="gap:4px">
          <div>• Tempo: konuşabilirsin ama şarkı söyleyemezsin (~5,5 km/s, dakikada ~110 adım).</div>
          <div>• İlk 3 dk yavaş başla, son 3 dk yavaşla.</div>
          <div>• Rahat ayakkabı; kışın katmanlı giyin. Hava kötüyse evde aynı süre yerinde tempolu yürüyüş ya da merdiven.</div>
          ${s.type === 'mobilite' ? `<div>• Esneme: ${COOLDOWN.join(', ')}, kedi-deve 10 tekrar, omuz çevirme.</div>` : ''}
        </div>
        <label class="field">Bugün kaç dakika yürüdün?<div class="input-wrap"><input class="input num" id="walk-min" type="number" inputmode="numeric" value="${log && log.min ? log.min : wm}"><span class="suffix">dk</span></div></label>`;
    } else body = '<p>Hareket programı kapalı. Profil → Günün ve hareketin bölümünden açabilirsin.</p>';
    openModal(`<div class="sheet-c">${body}
      ${s.type !== 'yok' ? `<div class="stack">
        ${log && log.done ? `<div class="card soft small">✓ Tamamlandı${log.feel ? ' · ' + { kolay: 'kolay geldi', iyi: 'iyi geçti', zor: 'zorlandım' }[log.feel] : ''}${log.min ? ' · ' + log.min + ' dk' : ''}</div><button class="btn ghost" data-a="fit-undo" data-date="${dateISO}">Geri al</button>` : `
        <p class="small"><b>Nasıl geçti?</b></p>
        <div class="grid-3"><button class="btn ghost" data-a="fit-done" data-date="${dateISO}" data-v="kolay">😎 Kolay</button><button class="btn primary" data-a="fit-done" data-date="${dateISO}" data-v="iyi">💪 İyi</button><button class="btn ghost" data-a="fit-done" data-date="${dateISO}" data-v="zor">🥵 Zor</button></div>
        <button class="link-btn small" data-a="fit-skip" data-date="${dateISO}">Bugün yapamadım</button>`}
      </div>` : ''}
    </div>`);
  }

  // ---------- İlerleme ----------
  function weightChart() {
    const xs = Progress.entries(S.weights);
    if (xs.length < 2) return `<div class="card soft small center">Grafik için en az 2 gün tartı gir. Her sabah aynı koşulda tartılman yeterli.</div>`;
    const last = xs[xs.length - 1].t;
    const from = Math.max(xs[0].t, last - 89 * 864e5);
    const pts = xs.filter((e) => e.t >= from);
    const tw = S.profile.targetWeight && S.profile.goal !== 'koru' ? +S.profile.targetWeight : null;
    const trend = pts.map((e) => ({ t: e.t, kg: Progress.trendAt(S.weights, e.d) }));
    const vals = pts.map((e) => e.kg).concat(trend.map((e) => e.kg)).concat(tw ? [tw] : []);
    let lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5;
    const W = 340, H = 170, pl = 34, pr = 8, pt = 10, pb = 22;
    const span = Math.max(1, last - from);
    const X = (t) => pl + ((t - from) / span) * (W - pl - pr);
    const Y = (kg) => pt + (1 - (kg - lo) / (hi - lo)) * (H - pt - pb);
    const ticks = [lo + 0.5, (lo + hi) / 2, hi - 0.5];
    const d0 = new Date(from), d1 = new Date(last);
    return `<svg class="wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kilo grafiği">
      ${ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${pl - 4}" y="${Y(v) + 3}" text-anchor="end" class="ax">${fmtKg(v)}</text>`).join('')}
      ${tw ? `<line x1="${pl}" x2="${W - pr}" y1="${Y(tw)}" y2="${Y(tw)}" class="goal"/><text x="${W - pr}" y="${Y(tw) - 4}" text-anchor="end" class="ax goal-t">hedef ${fmtKg(tw)}</text>` : ''}
      ${pts.map((e) => `<circle cx="${X(e.t)}" cy="${Y(e.kg)}" r="2.6" class="pt"/>`).join('')}
      <polyline points="${trend.map((e) => `${X(e.t)},${Y(e.kg)}`).join(' ')}" class="trend"/>
      <text x="${pl}" y="${H - 6}" class="ax">${d0.getDate()} ${MON[d0.getMonth()]}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end" class="ax">${d1.getDate()} ${MON[d1.getMonth()]}</text>
    </svg>
    <div class="row tiny muted" style="gap:14px;justify-content:center"><span><i class="lg pt"></i> günlük tartı</span><span><i class="lg trend"></i> 7 günlük ortalama</span>${tw ? '<span><i class="lg goal"></i> hedef</span>' : ''}</div>`;
  }

  function adaptive() {
    const pr = S.profile;
    if (pr.customTargets) return null;
    const rate = Progress.weeklyRate(S.weights);
    if (rate == null) return null;
    const t = T();
    const want = pr.goal === 'al' ? t.rate : pr.goal === 'ver' ? -t.rate : pr.goal === 'kas' ? 0.15 : 0;
    const diff = rate - want;
    const since = S.lastAdjust ? (today0() - parseISO(S.lastAdjust)) / 864e5 : 99;
    const adh = adherence(14);
    if (Math.abs(diff) < 0.15) return { ok: true, rate, want };
    if (since < 10) return { wait: true, rate, want, days: Math.ceil(10 - since) };
    const under = (want - rate) > 0; // beklenenden az alıyor / fazla veriyor
    if (adh && adh.pct < 0.9 && under && pr.goal !== 'ver') return { eat: true, rate, want, adh };
    let delta = -Math.round((diff * Planner.KCAL_PER_KG) / 7 / 50) * 50;
    delta = Math.max(-250, Math.min(250, delta));
    if (!delta) return { ok: true, rate, want };
    return { delta, rate, want, adh };
  }

  // ---------- Haftalık özet ve vücut ölçüleri ----------
  function weekCard() {
    const pr = S.profile; const k0 = todayISO(), k7 = iso(addDays(today0(), -7));
    const xs = Progress.entries(S.weights);
    const has7 = xs.some((e) => e.d <= k7);
    const a7 = has7 ? wAt(k7) : null, a0 = wAt(k0) ?? Progress.current(S.weights, null);
    const dW = a7 != null && a0 != null ? a0 - a7 : null;
    let planned = 0, done = 0, wsum = 0, wdays = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(today0(), -i), k = iso(d);
      const s = Fitness.session(pr, d, pr.fitStart);
      if (s.type === 'guc' && i > 0) { planned++; if ((S.fit.log[k] || {}).done) done++; }
      if (S.water[k]) { wsum += S.water[k]; wdays++; }
    }
    const adh = adherence(7);
    const st = (v, l) => `<div class="stat"><b class="num">${v}</b><span class="tiny muted">${l}</span></div>`;
    return `<div class="card stack"><h3>📅 Son 7 gün</h3><div class="stat-row">
      ${st(dW == null ? '—' : (dW > 0 ? '+' : dW < 0 ? '−' : '') + fmtKg(Math.abs(dW)) + ' kg', 'kilo (ortalama)')}
      ${st(adh ? '%' + Math.round(adh.pct * 100) : '—', 'planı yeme')}
      ${st(planned ? `${done}/${planned}` : '—', 'kuvvet')}
      ${st(wdays ? (Math.round((wsum / wdays) * 2.5) / 10).toLocaleString('tr-TR') + ' L' : '—', 'su / gün')}
    </div></div>`;
  }
  // Bir tarihteki kilo: 7 günlük ortalama; o tarihte tartı yoksa ondan sonraki ilk tartı
  const wAt = (d) => Progress.trendAt(S.weights, d) ?? ((Progress.entries(S.weights).find((e) => e.d >= d) || {}).kg ?? null);
  const MEAS = [['bel', 'Bel', 'göbek deliği hizası'], ['kol', 'Kol', 'pazu, gergin, en kalın yer'], ['gogus', 'Göğüs', 'meme ucu hizası, nefes verince']];
  function measCard() {
    const ds = Object.keys(S.meas || {}).sort();
    const first = ds.length ? S.meas[ds[0]] : null, last = ds.length ? S.meas[ds[ds.length - 1]] : null;
    const days = ds.length ? Math.floor((today0() - parseISO(ds[ds.length - 1])) / 864e5) : 99;
    let note = '';
    if (ds.length >= 2 && first.bel && last.bel) {
      const dBel = last.bel - first.bel;
      const w0 = wAt(ds[0]), w1 = wAt(ds[ds.length - 1]);
      const dKg = w0 != null && w1 != null ? w1 - w0 : 0;
      const dKol = first.kol && last.kol ? last.kol - first.kol : null;
      if (S.profile.goal === 'al' && dKg > 0.8) {
        const per = dBel / dKg;
        note = per > 1.2 ? `<p class="small" style="color:var(--warn,#b45309)">Bel, aldığın her kiloda ~${fmtKg(per)} cm artmış. Bu, artışın daha çok yağ olduğuna işaret edebilir: kilo alma hızını 0,25 kg/haftaya düşürmeyi ve kuvvet günlerini aksatmamayı düşün.</p>`
          : `<p class="small" style="color:var(--brand)">✓ Bel artışı kilo artışına göre makul (${fmtKg(Math.max(0, per))} cm/kg)${dKol != null ? `, kol ${dKol >= 0 ? '+' : '−'}${fmtKg(Math.abs(dKol))} cm` : ''}. Kaba bir ölçüttür; aynı koşullarda ölçmek önemli.</p>`;
      }
    }
    return `<div class="card stack">
      <div class="row between"><h3>📏 Vücut ölçüleri</h3>${ds.length ? `<span class="tiny muted">${days === 0 ? 'bugün ölçüldü' : days + ' gün önce'}</span>` : ''}</div>
      ${ds.length >= 1 ? `<div class="stat-row">${MEAS.map(([k, n]) => { const a = first[k], b = last[k]; return `<div class="stat"><b class="num">${b ? fmtKg(b) : '—'}</b><span class="tiny muted">${n} cm${a && b && ds.length > 1 ? ` (${b - a >= 0 ? '+' : '−'}${fmtKg(Math.abs(b - a))})` : ''}</span></div>`; }).join('')}</div>` : ''}
      ${note}
      ${days >= 13 ? `<p class="small muted">${ds.length ? 'Yeni ölçüm zamanı.' : 'Tartı tek başına kas mı yağ mı aldığını söylemez.'} 2 haftada bir, sabah aç karnına mezura ile ölç:</p>
      <div class="grid-3">${MEAS.map(([k, n, h]) => `<label class="field">${n}<div class="input-wrap"><input class="input num" id="m-${k}" type="number" step="0.5" inputmode="decimal" placeholder="${last && last[k] ? fmtKg(last[k]) : ''}"><span class="suffix">cm</span></div><span class="tiny muted">${h}</span></label>`).join('')}</div>
      <button class="btn ghost" data-a="meas-save">Ölçüleri kaydet</button>` : `<p class="tiny muted">Bir sonraki ölçüm ${14 - days} gün sonra.</p>`}
    </div>`;
  }

  function vProgress() {
    const pr = S.profile;
    const xs = Progress.entries(S.weights);
    const cur = Progress.current(S.weights, pr.weight);
    const rate = Progress.weeklyRate(S.weights);
    const t = T();
    const start = (S.goalStart && isFinite(S.goalStart.kg)) ? S.goalStart : { kg: xs.length ? xs[0].kg : pr.weight, d: xs.length ? xs[0].d : todayISO() };
    const tw = pr.targetWeight && (pr.goal === 'al' || pr.goal === 'ver') ? +pr.targetWeight : null;
    const sgn = (x) => (x > 0 ? '+' : x < 0 ? '−' : '±') + fmtKg(Math.abs(x));
    let goalCard = '';
    if (tw) {
      const total = tw - start.kg, done = cur - start.kg;
      const pct = total ? Math.max(0, Math.min(1, done / total)) : 0;
      const left = tw - cur;
      const reached = pr.goal === 'al' ? cur >= tw - 0.2 : cur <= tw + 0.2;
      const useRate = rate != null && Math.sign(rate) === Math.sign(left) && Math.abs(rate) > 0.05 ? Math.abs(rate) : t.rate;
      const eta = addDays(today0(), Math.round((Math.abs(left) / useRate) * 7));
      goalCard = reached ? `<div class="card brand stack"><h2>🎉 Hedefine ulaştın!</h2><p class="small">7 günlük ortalaman ${fmtKg(cur)} kg. Şimdi kazandığını korumak için kaloriyi bakım seviyesine çekelim; antrenmanlara aynen devam.</p><button class="btn primary" data-a="maintain">Koruma moduna geç</button></div>`
        : `<div class="card stack">
          <div class="row between"><div><p class="small muted">Şu an (7 gün ort.)</p><div class="bigprice">${fmtKg(cur)} kg</div></div><div style="text-align:right"><p class="small muted">Hedef</p><div class="bigprice">${fmtKg(tw)} kg</div></div></div>
          <div class="bar"><i style="width:${pct * 100}%"></i></div>
          <div class="row between small"><span class="muted">Başlangıç ${fmtKg(start.kg)} kg · ${sgn(done)} kg</span><b>${fmtKg(Math.abs(left))} kg kaldı</b></div>
          <p class="small muted">Tahmini varış: <b>${eta.getDate()} ${MON[eta.getMonth()]} ${eta.getFullYear()}</b> (${rate != null && useRate === Math.abs(rate) ? 'gerçek hızına göre' : 'plan hızına göre'})</p>
        </div>`;
    }
    const ad = adaptive();
    let adCard = '';
    if (ad && ad.delta) adCard = `<div class="card warn stack"><b>📊 Haftalık kontrol</b><p class="small">Son haftalarda haftada <b>${sgn(ad.rate)} kg</b> değiştin; plan <b>${sgn(ad.want)} kg</b>. Günlük kaloriyi <b>${ad.delta > 0 ? '+' : ''}${ad.delta} kcal</b> ayarlayalım mı?${ad.adh ? ` (Son ${ad.adh.n} günde planın ortalama %${Math.round(ad.adh.pct * 100)}'ini yedin.)` : ''}</p><div class="row"><button class="btn primary" data-a="adjust" data-v="${ad.delta}">Uygula</button><button class="btn ghost" data-a="adjust-skip">Şimdilik bekle</button></div></div>`;
    else if (ad && ad.eat) adCard = `<div class="card warn stack"><b>📊 Haftalık kontrol</b><p class="small">Beklenenden yavaş ilerliyorsun (${sgn(ad.rate)} kg/hafta, plan ${sgn(ad.want)}). Ama son ${ad.adh.n} günde planın sadece <b>%${Math.round(ad.adh.pct * 100)}</b>'ini yemişsin. Kalori eklemeden önce planı tamamlamayı dene: ara öğünleri atlama, iştahın yoksa kuruyemiş, süt, shake gibi az hacimli ama enerjili seçenekleri kullan.</p></div>`;
    else if (ad && ad.ok) adCard = `<div class="card soft small">✓ Hızın planla uyumlu: haftada ${sgn(ad.rate)} kg (plan ${sgn(ad.want)} kg).</div>`;
    else if (ad && ad.wait) adCard = `<div class="card soft small">Son ayardan sonra vücudun uyum sağlıyor; ${ad.days} gün sonra yeniden değerlendireceğiz.</div>`;
    else adCard = `<div class="card soft small">Kalori ayarı için en az 9 güne yayılmış 5 tartı gerekiyor (${xs.length} tartı var). Günlük dalgalanmalar yanıltıcı olduğu için Tabak 2–3 haftalık eğilime bakar.</div>`;
    // hareket özeti (son 4 hafta)
    let planned = 0, done = 0, walkMin = 0, weekMod = 0;
    for (let i = 0; i < 28; i++) {
      const d = addDays(today0(), -i); const k = iso(d);
      const s = Fitness.session(pr, d, pr.fitStart); const lg = S.fit.log[k];
      if (s.type === 'guc') { planned++; if (lg && lg.done) done++; }
      if (lg && lg.done) { const m = lg.min || (s.type === 'yuruyus' ? s.minutes : s.walk || 0); walkMin += m; if (i < 7) weekMod += m; }
    }
    const adh = adherence(7);
    return `
      <div class="stack-lg">
        <div class="greet"><div><h1>İlerleme</h1><p class="small muted" style="margin-top:4px">${Planner.GOAL_NAME[pr.goal]} · ${r0(t.kcal)} kcal · ${t.protein} g protein</p></div></div>
        ${goalCard}
        <div class="card stack">${weightChart()}</div>
        ${xs.length >= 7 && (!S.lastBackup || (today0() - parseISO(S.lastBackup)) / 864e5 > 14) ? `<div class="card soft small row between"><span>💾 ${xs.length} tartın sadece bu tarayıcıda. Yedek almak 2 saniye.</span><button class="btn sm ghost" data-a="backup">İndir</button></div>` : ''}
        ${adCard}
        ${weekCard()}
        <div class="card stack">
          <h3>⚖️ Tartı ekle</h3>
          <div class="row"><input class="input" id="w-date" type="date" value="${todayISO()}" max="${todayISO()}" style="flex:1.2"><div class="input-wrap" style="flex:1"><input class="input num" id="w-in2" type="number" step="0.1" inputmode="decimal" placeholder="${fmtKg(cur)}"><span class="suffix">kg</span></div><button class="btn primary" data-a="w-save2">Ekle</button></div>
          ${xs.length ? `<div class="wlist">${xs.slice(-8).reverse().map((e) => { const d = parseISO(e.d); return `<div class="row between small"><span>${DAY3[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}</span><span class="num"><b>${fmtKg(e.kg)} kg</b> <button class="link-btn" data-a="w-del" data-d="${e.d}">✕</button></span></div>`; }).join('')}</div>` : ''}
        </div>
        ${measCard()}
        <div class="card stack">
          <h3>🏋️ Hareket</h3>
          <div class="stat-row">
            <div class="stat"><b class="num">${done}/${planned}</b><span class="tiny muted">kuvvet (4 hafta)</span></div>
            <div class="stat"><b class="num">${weekMod}</b><span class="tiny muted">dk bu hafta (hedef 150)</span></div>
            <div class="stat"><b class="num">${walkMin < 120 ? Math.round(walkMin) + ' dk' : (Math.round(walkMin / 6) / 10).toLocaleString('tr-TR') + ' sa'}</b><span class="tiny muted">toplam hareket (4 hafta)</span></div>
          </div>
          <div class="bar"><i style="width:${Math.min(100, (weekMod / 150) * 100)}%"></i></div>
        </div>
        <div class="card stack">
          <h3>🍽️ Beslenme (son 7 gün)</h3>
          ${adh ? `<div class="stat-row"><div class="stat"><b class="num">%${Math.round(adh.pct * 100)}</b><span class="tiny muted">kalori hedefi</span></div><div class="stat"><b class="num">%${Math.round(adh.pp * 100)}</b><span class="tiny muted">protein hedefi</span></div><div class="stat"><b class="num">${adh.n}</b><span class="tiny muted">gün kayıtlı</span></div></div>` : '<p class="small muted">Öğün sonrası "yedim / yarısı / atladım" cevapların burada özetlenir (en az 4 gün gerekir).</p>'}
        </div>
        <details class="card"><summary>Nasıl hesaplanıyor?</summary><div class="small muted stack" style="margin-top:8px">
          <p>• Kilo, sabah tartılarının <b>7 günlük ortalaması</b>yla izlenir; tek günlük artış ya da düşüş çoğunlukla su ve sindirimdir.</p>
          <p>• Haftalık hız, son 21 günün tartılarına uydurulan doğru çizgisinin eğimidir.</p>
          <p>• Hız plandan haftada 0,15 kg'dan fazla saparsa kalori, fark × ${Planner.KCAL_PER_KG} kcal ÷ 7 kadar (en çok ±250 kcal) ayarlanır; iki ayar arasında en az 10 gün beklenir.</p>
          <p>• Kilo alırken haftada %0,25–0,5 hız ve kuvvet antrenmanı, alınan kilonun daha büyük kısmının kas olmasına yardım eder.</p>
        </div></details>
      </div>`;
  }

  // ---------- Hatırlatmalar (uygulama açıkken) ----------
  const NK = 'tabak:notified';
  function notifyOnce(id, title, body) {
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(NK) || '{}'); } catch {}
    const day = todayISO(); if (seen.d !== day) seen = { d: day, k: [] };
    if (seen.k.includes(id)) return;
    seen.k.push(id); localStorage.setItem(NK, JSON.stringify(seen));
    // iPhone (ana ekrana eklenmiş uygulama) yalnızca servis çalışanı üzerinden bildirim gösterir
    const opts = { body, tag: id, icon: 'icon-192.png', badge: 'icon-192.png' };
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => {});
      return;
    }
    try { const n = new Notification(title, opts); n.onclick = () => { window.focus(); go('bugun'); n.close(); }; } catch {}
  }
  function ticker() {
    if (!S.profile || !S.plan || !S.profile.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const idx = planDayIndex(); if (idx < 0 || idx > 6) return;
    const day = S.plan.days[idx]; const nm = nowMinutes();
    const sess = Fitness.session(S.profile, today0(), S.profile.fitStart);
    for (const x of Fitness.timeline(S.profile, sortMeals(day.meals).map((m) => m.slot), sess)) {
      if (x.slot) {
        const m = day.meals.find((mm) => mm.slot === x.slot); if (!m || m.eatenOut) continue;
        const r = Planner.recipe(m.rid);
        if (nm >= x.t - 5 && nm < x.t + 25 && !m.log) notifyOnce(x.slot + ':pre', `${SLOT_IC[x.slot]} ${SLOT[x.slot]} vakti`, `${r.name} · ${r0(Planner.mealMacros(m).kcal)} kcal`);
        if (nm >= x.t + 60 && nm < x.t + 150 && !m.log) notifyOnce(x.slot + ':ask', `${SLOT[x.slot]} yedin mi?`, 'Tabak\'ta işaretle: hepsi, yarısı ya da başka bir şey.');
      } else if (x.key === 'uyan' && nm >= x.t + 10 && nm < x.t + 150 && !S.weights[todayISO()]) notifyOnce('tarti', '⚖️ Tartılma zamanı', 'Kahvaltıdan önce tartıl ve Tabak\'a gir.');
      else if (x.key === 'hareket' && nm >= x.t - 10 && nm < x.t + 30 && !(S.fit.log[todayISO()] || {}).done) notifyOnce('hareket', `${x.ic} ${x.title}`, x.sub);
      else if (x.key === 'ekran' && nm >= x.t && nm < x.t + 30) notifyOnce('ekran', '📵 Uykuya hazırlık', x.sub);
    }
  }
  setInterval(ticker, 60000);
  setTimeout(ticker, 3000);

  // ---------- Alışveriş ----------
  function shopping() {
    const L = Planner.shoppingList(S.plan, S.profile);
    const items = L.groups.flatMap((g) => g.items);
    const mult = Planner.store(S.profile.store).mult;
    const extras = Object.entries(S.extras || {}).filter(([id]) => INGREDIENTS[id]).map(([id, g]) => {
      const i = INGREDIENTS[id];
      const packs = Math.max(1, Math.ceil((g - 1) / i.packG));
      return { id, name: i.name, g, packs, packLabel: i.packLabel || Planner.fmtG(i.packG), checkout: packs * i.packTL * mult, extra: true };
    });
    const checkout = items.filter((x) => !S.pantry[x.id]).reduce((a, x) => a + x.checkout, 0) + extras.reduce((a, x) => a + x.checkout, 0);
    return { groups: L.groups, items, extras, consumed: L.consumed, checkout };
  }

  function itemRow(it) {
    const got = S.checked[it.id];
    return `<div class="item ${got ? 'got' : ''}">
      <button class="rc" data-a="list-check" data-id="${it.id}" aria-label="Sepete aldım">✓</button>
      <div class="grow" data-a="list-check" data-id="${it.id}" style="cursor:pointer"><div class="nm">${esc(it.name)}</div><div class="tiny muted">${it.packs} × ${esc(it.packLabel)} · ${Planner.fmtG(it.g)}${unitHint(it.id, it.g)} kullanılacak</div></div>
      <div style="display:grid;justify-items:end;gap:4px"><div class="pr num">${tl(it.checkout)}</div><button class="home" data-a="pantry" data-id="${it.id}">Evde var</button></div>
    </div>`;
  }

  function vList() {
    const L = shopping();
    const ls = listStats();
    const pantryItems = L.items.filter((x) => S.pantry[x.id]);
    return `
      <div class="stack-lg">
        <div class="greet"><div><h1>Alışveriş listesi</h1><p class="small muted" style="margin-top:4px">${esc(storeName(S.profile.store))} · ${S.profile.adults} yetişkin${S.profile.kids ? ', ' + S.profile.kids + ' çocuk' : ''}</p></div><button class="icon-btn" data-a="share-list" aria-label="Paylaş">⤴︎</button></div>
        ${costCard(L.consumed)}
        <div class="card soft stack" style="gap:6px">
          <div class="row between"><b>Kasada toplam</b><b class="num">${tl2(L.checkout)}</b></div>
          <p class="tiny muted">Evdeki ürünler hariç, tam paketler. Artanlar sonraki haftalara kalır.</p>
          <details><summary class="small">Neden iki tutar?</summary><p class="small muted" style="margin-top:6px">Market ürünleri paketle satılır: 380 g brokoli için 500 g'lık paketi alırsın. Bütçeden yalnızca bu hafta yenen 380 g düşülür; kalan 120 g gelecek haftanın planında değerlendirilir.</p></details>
        </div>
        <button class="btn getir block" data-a="getir-list">🟣 Getir sepetime ekle</button>
        <div class="row"><button class="btn tgo grow" data-a="tgo-list">🛵 Trendyol Go'ya aktar</button><button class="btn ghost" data-a="share-list">Paylaş</button></div>
        <div class="stack" style="gap:6px"><div class="row between small"><b>${ls.got}/${ls.n} ürün sepette</b>${ls.got ? '<button class="link-btn small" data-a="list-reset">Sıfırla</button>' : ''}</div><div class="bar"><i style="width:${ls.n ? (ls.got / ls.n) * 100 : 0}%"></i></div></div>
        ${L.extras.length ? `<div class="aisle"><h3>🧾 Tariften eklenen eksikler</h3><div class="card" style="padding:0">${L.extras.map((it) => `<div class="item ${S.checked['x_' + it.id] ? 'got' : ''}"><button class="rc" data-a="list-check" data-id="x_${it.id}">✓</button><div class="grow"><div class="nm">${esc(it.name)}</div><div class="tiny muted">${it.packs} × ${esc(it.packLabel)} · ${Planner.fmtG(it.g)} gerekli</div></div><div style="display:grid;justify-items:end;gap:4px"><div class="pr num">${tl(it.checkout)}</div><button class="home" data-a="extra-del" data-id="${it.id}">Kaldır</button></div></div>`).join('')}</div></div>` : ''}
        ${L.groups.map((g) => { const its = g.items.filter((x) => !S.pantry[x.id]); return its.length ? `<div class="aisle"><h3>${g.name}</h3><div class="card" style="padding:0">${its.map(itemRow).join('')}</div></div>` : ''; }).join('')}
        ${pantryItems.length ? `<div class="aisle"><h3>🏠 Mutfağında zaten olanlar</h3><div class="card" style="padding:0">${pantryItems.map((it) => `<div class="item got"><div class="grow"><div class="nm">${esc(it.name)}</div><div class="tiny muted">${Planner.fmtG(it.g)} gerekli · evde olduğunu belirttin</div></div><button class="home" data-a="pantry" data-id="${it.id}">Geri al</button></div>`).join('')}</div></div>` : ''}
        <p class="tiny muted center">Tuz, karabiber ve baharatlar listede yok. Fiyatlar ${esc(storeName(S.profile.store))} için tahminîdir.</p>
      </div>`;
  }

  function listText(onlyOpen) {
    const L = shopping();
    let t = `🛒 Tabak alışveriş listesi — ${storeName(S.profile.store)}\n${dayLabel(0)} – ${dayLabel(6)}\n`;
    for (const g of L.groups) {
      const its = g.items.filter((x) => !S.pantry[x.id] && !(onlyOpen && S.checked[x.id]));
      if (!its.length) continue;
      t += `\n${g.name.toUpperCase()}\n`;
      for (const it of its) t += `${S.checked[it.id] ? '✓' : '☐'} ${it.name} — ${it.packs} × ${it.packLabel}\n`;
    }
    if (L.extras.length) { t += '\nEKSİKLER\n'; for (const it of L.extras) t += `☐ ${it.name} — ${it.packs} × ${it.packLabel}\n`; }
    return t + `\nTahmini kasa toplamı: ${tl2(L.checkout)}`;
  }

  // ---------- Modal ----------
  function openModal(html) {
    $modal.innerHTML = `<div class="modal-bg" data-a="close-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-h"><button class="icon-btn" data-a="close" aria-label="Kapat">✕</button></div>${html}</div></div>`;
    document.body.style.overflow = 'hidden';
  }
  function closeModal() { $modal.innerHTML = ''; document.body.style.overflow = ''; ui.miss = null; ui.tr = null; ui.food = null; ui.verify = null; }

  // ---------- Tarif ----------
  function openRecipe(rid, di, slot) {
    const r = Planner.recipe(rid);
    if (!r) return;
    const meal = di != null && slot ? S.plan.days[di].meals.find((m) => m.slot === slot) : null;
    const scale = meal ? meal.scale : 1;
    const mac = Planner.macros(r, scale);
    const sheet = Planner.mathSheet(r, scale);
    let times = 0;
    for (const d of S.plan.days) for (const m of d.meals) if (m.rid === rid) times++;
    const people = meal && meal.slot !== 'snack' ? 1 + Planner.householdExtra(S.profile) : 1;
    const ok = Planner.eligible(r, S.profile);
    const slots = r.type === 'breakfast' ? ['breakfast'] : r.type === 'main' ? ['lunch', 'dinner'] : [];
    const done = ui.steps[rid] || [];
    const ovenNote = (r.needs || []).includes('firin') && !S.profile.equipment.includes('firin') ? '<div class="card warn small">Fırının yok: bu tarifi airfryer\'da 180°C\'de, süreyi ~%20 kısaltarak yapabilirsin.</div>' : '';
    openModal(`
      <div class="hero-img" style="${thumbBg(r.id)}">${r.emoji}</div>
      <div class="sheet-c">
        <div class="stack" style="gap:6px">
          <div class="row wrap" style="gap:6px">${meal ? `<span class="badge">${SLOT_IC[meal.slot]} ${SLOT[meal.slot]} · ${dayLabel(di)} · ${mealTime(meal.slot)}</span>` : ''}${r.source === 'ai' ? '<span class="badge ai">Yapay zekâ tarifi</span>' : ''}${ok ? '' : '<span class="badge bad">Diyetine uymuyor</span>'}</div>
          <h2 style="font-size:24px">${esc(r.name)}</h2>
          <p class="small muted">⏱ ${r.minutes} dk${times ? ` · bu hafta ${times} kez planda` : ''} · porsiyon ~${tl(Planner.recipeCost(r, scale, S.profile, 1))}</p>
        </div>
        <div class="macros num">
          <div><b>${r0(mac.p)}</b><span class="tiny muted">g protein</span></div>
          <div><b>${r0(mac.kcal)}</b><span class="tiny muted">kcal</span></div>
          <div><b>${r0(mac.c)}</b><span class="tiny muted">g karb.</span></div>
          <div><b>${r0(mac.f)}</b><span class="tiny muted">g yağ</span></div>
        </div>
        ${ovenNote}
        ${meal && meal.side ? (() => { const sd = Planner.recipe(meal.side); const sm = Planner.macros(sd); return `<div class="card soft row between" data-a="recipe" data-rid="${sd.id}" style="cursor:pointer"><div><p class="tiny muted">YANINDA</p><b>${sd.emoji} ${esc(sd.name)}</b><p class="tiny muted num">${r0(sm.kcal)} kcal · ${r0(sm.p)} g protein · ${sd.minutes} dk</p></div><span class="muted">›</span></div>`; })() : ''}
        <div class="card">
          <div class="row between" style="margin-bottom:4px"><h3>Malzemeler</h3><button class="btn sm tgo" data-a="missing" data-rid="${r.id}" ${meal ? `data-day="${di}" data-slot="${meal.slot}"` : ''}>🛒 Evde eksikler</button></div>
          ${people > 1 ? `<p class="tiny muted">Senin porsiyonun · <b>tencere (${Math.round(people * 10) / 10} kişi)</b></p>` : ''}
          ${sheet.map((x) => `<div class="ing"><span>${esc(x.name)}</span><span class="num muted">${r0(g5(x.g))} g${people > 1 ? ` · <b style="color:var(--text)">${r0(g5(x.g * people))} g</b>` : ''}<small>${unitHint(x.id, x.g * people)}</small></span></div>`).join('')}
          <p class="tiny muted" style="margin-top:8px">Gramajlar çiğ/kuru ağırlıktır. Tuz ve baharatlar serbest.</p>
        </div>
        <div class="card"><h3 style="margin-bottom:8px">Yapılışı</h3>
          <ol class="steps-c">${r.steps.map((s, i) => `<li class="${done.includes(i) ? 'done' : ''}" data-a="step-done" data-rid="${r.id}" data-i="${i}" ${meal ? `data-day="${di}" data-slot="${meal.slot}"` : ''}><span class="n">${done.includes(i) ? '✓' : i + 1}</span><span>${esc(s)}</span></li>`).join('')}</ol>
          <p class="tiny muted" style="margin-top:6px">Pişirirken adımlara dokun.</p>
        </div>
        <details class="card"><summary>Bunu nasıl hesaplıyoruz?</summary>
          <p class="small muted" style="margin:10px 0">Her malzeme için: porsiyondaki gram × 100 g'daki değer ÷ 100. Değerler USDA FoodData Central kayıtlarına dayanır (yuvarlanmış).</p>
          <div style="overflow-x:auto"><table class="math">
            <thead><tr><th>Malzeme</th><th>Gram</th><th>P/100g</th><th>Protein</th><th>kcal</th></tr></thead>
            <tbody>${sheet.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.g.toFixed(0)}</td><td>${x.per100.p}</td><td>${x.p.toFixed(1)}</td><td>${x.kcal.toFixed(0)}</td></tr>`).join('')}</tbody>
            <tfoot><tr><td>Toplam</td><td>${mac.g.toFixed(0)}</td><td></td><td>${mac.p.toFixed(1)}</td><td>${mac.kcal.toFixed(0)}</td></tr></tfoot>
          </table></div>
          ${meal ? `<p class="tiny muted" style="margin-top:8px">Porsiyon çarpanı ×${scale.toFixed(2)}: günün protein tabanına ve kalori bandına uyması için ayarlandı.</p>` : ''}
        </details>
        ${meal ? `<div class="grid-2"><button class="btn ghost" data-a="swap" data-day="${di}" data-slot="${meal.slot}">⇄ Değiştir</button><button class="btn ghost" data-a="out" data-day="${di}" data-slot="${meal.slot}">${meal.eatenOut ? 'Planlı öğüne dön' : '🍴 Dışarıda yedim'}</button></div>` : ''}
        ${!meal && slots.length ? `<div class="card stack"><h3>Plana ekle</h3>
          <div class="grid-2"><select class="input" id="add-day">${S.plan.days.map((_, i) => `<option value="${i}">${dayLabel(i)}</option>`).join('')}</select>
          <select class="input" id="add-slot">${slots.map((s) => `<option value="${s}">${SLOT[s]}</option>`).join('')}</select></div>
          <button class="btn primary" data-a="add-to-plan" data-rid="${r.id}">Bu öğünle değiştir</button></div>` : ''}
 ${r.type !== 'side' ? `<button class="btn ghost" data-a="dislike" data-rid="${r.id}" ${meal ? `data-day="${di}" data-slot="${meal.slot}"` : ''}>👎 Beğenmedim</button>` : ''}
        ${r.source === 'ai' ? `<button class="btn danger" data-a="del-recipe" data-rid="${r.id}">Tarifi sil</button>` : ''}
      </div>`);
  }

  function openMealMenu(di, slot) {
    const m = S.plan.days[di].meals.find((x) => x.slot === slot);
    const r = Planner.recipe(m.rid);
    openModal(`<div class="sheet-c">
      <div class="row"><div class="thumb" style="${thumbBg(r.id)}">${r.emoji}</div><div><p class="small muted">${SLOT[slot]} · ${dayLabel(di, true)}</p><h3>${esc(r.name)}</h3></div></div>
      <div class="menu">
        <button class="btn ghost" data-a="recipe" data-rid="${r.id}" data-day="${di}" data-slot="${slot}">📖 Tarifi aç</button>
        <button class="btn ghost" data-a="missing" data-rid="${r.id}" data-day="${di}" data-slot="${slot}">🛒 Evde eksik malzemeler</button>
        <button class="btn ghost" data-a="swap" data-day="${di}" data-slot="${slot}">⇄ Bu öğünü değiştir</button>
        <button class="btn ghost" data-a="food-open" data-day="${di}" data-slot="${slot}">🔄 Yerine başka bir şey yedim</button>
        <button class="btn ghost" data-a="out" data-day="${di}" data-slot="${slot}">${m.eatenOut ? '↩︎ Planlı öğüne dön' : '🍴 Dışarıda yedim'}</button>
        <button class="btn ghost" data-a="dislike" data-rid="${r.id}" data-day="${di}" data-slot="${slot}">👎 Beğenmedim</button>
      </div></div>`);
  }

  // ---------- Eksik malzemeler → Trendyol Go ----------
  function missingItems(rid, di, slot) {
    const r = Planner.recipe(rid);
    const meal = di != null && slot ? S.plan.days[di].meals.find((m) => m.slot === slot) : null;
    const scale = meal ? meal.scale : 1;
    const people = meal && meal.slot !== 'snack' ? 1 + Planner.householdExtra(S.profile) : 1;
    const mult = Planner.store(S.profile.store).mult;
    return Object.entries(r.ing).map(([id, g]) => {
      const i = INGREDIENTS[id];
      const need = g * scale * people;
      const packs = Math.max(1, Math.ceil((need - 1) / i.packG));
      return { id, name: i.name, g: need, packs, packLabel: i.packLabel || Planner.fmtG(i.packG), price: packs * i.packTL * mult };
    });
  }

  function openMissing(rid, di, slot) {
    const r = Planner.recipe(rid);
    const items = missingItems(rid, di, slot);
    if (!ui.miss || ui.miss.rid !== rid) ui.miss = { rid, di, slot, sel: [] };
    const sel = ui.miss.sel;
    const total = items.filter((x) => sel.includes(x.id)).reduce((a, x) => a + x.price, 0);
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><p class="small muted">${r.emoji} ${esc(r.name)}</p><h2>Evde hangileri eksik?</h2><p class="small muted">Olmayanları seç; Getir sepetine doğrudan ekleyelim ya da listene yazalım. Siparişi sen verirsin.</p></div>
      <div class="row" style="gap:8px"><button class="btn sm ghost" data-a="miss-all">Tümünü seç</button><button class="btn sm ghost" data-a="miss-none">Temizle</button></div>
      <div class="card" style="padding:4px 14px">
        ${items.map((x) => `<div class="miss-row ${sel.includes(x.id) ? 'on' : ''}" data-a="miss-toggle" data-id="${x.id}"><span class="rc">✓</span><div class="grow"><b>${esc(x.name)}</b><div class="tiny muted">${Planner.fmtG(x.g)}${unitHint(x.id, x.g)} gerekli · ${x.packs} × ${esc(x.packLabel)}</div></div><span class="num small">${tl(x.price)}</span></div>`).join('')}
      </div>
      <div class="stack">
        <button class="btn getir block" data-a="miss-getir" ${sel.length ? '' : 'disabled'}>🟣 Getir sepetime ekle${sel.length ? ` (${sel.length} ürün · ~${tl(total)})` : ''}</button>
        <button class="btn tgo block" data-a="miss-tgo" ${sel.length ? '' : 'disabled'}>🛵 Trendyol Go'ya aktar</button>
        <button class="btn ghost block" data-a="miss-list" ${sel.length ? '' : 'disabled'}>🧾 Alışveriş listeme ekle</button>
      </div>
    </div>`);
  }

  function tgoAppUrl() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) return 'https://apps.apple.com/tr/app/trendyol-go/id6463031298';
    if (/Android/i.test(ua)) return 'https://play.google.com/store/apps/details?id=com.trendyol.go';
    return 'https://www.trendyolgo.com/';
  }

  function openTransfer(items) {
    ui.tr = ui.tr && ui.tr.key === items.map((x) => x.id).join() ? ui.tr : { key: items.map((x) => x.id).join(), items, done: [] };
    const done = ui.tr.done;
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><h2>🛵 Trendyol Go'ya aktar</h2>
        <p class="small muted">Trendyol Go, dış uygulamaların sepetine ürün eklemesine izin veren bir bağlantı sunmuyor; bu yüzden ürünleri senin hesabına biz koyamıyoruz. En hızlı yol: listeyi kopyala, uygulamayı aç, her ürünü aratıp sepete ekle ve burada işaretle.</p></div>
      <button class="btn tgo block" data-a="tr-open">📋 Listeyi kopyala ve Trendyol Go'yu aç</button>
      <div class="card" style="padding:4px 14px">
        ${ui.tr.items.map((x) => `<div class="tr-row ${done.includes(x.id) ? 'ok' : ''}">
          <button class="rc" data-a="tr-done" data-id="${x.id}" style="width:24px;height:24px;border-radius:50%;border:2px solid var(--line);background:${done.includes(x.id) ? 'var(--brand)' : 'none'};color:${done.includes(x.id) ? '#fff' : 'transparent'};font-weight:900;font-size:12px;flex:none">✓</button>
          <div class="grow"><div class="nm" style="font-weight:650">${esc(searchName(x.id))}</div><div class="tiny muted">${x.packs} × ${esc(x.packLabel)}</div></div>
          <button class="btn sm ghost" data-a="tr-copy" data-id="${x.id}">Kopyala</button>
          <a class="btn sm ghost" href="https://www.trendyol.com/sr?q=${encodeURIComponent(searchName(x.id))}" target="_blank" rel="noopener" title="Trendyol'da ara">🔎</a>
        </div>`).join('')}
      </div>
      <p class="tiny muted center">${done.length}/${ui.tr.items.length} ürün sepete eklendi. "Kopyala" ürün adını panoya alır; Trendyol Go'da arama kutusuna yapıştırman yeterli.</p>
    </div>`);
  }

  // ---------- Getir ----------
  const hasGetirExt = () => document.documentElement.dataset.tabakGetir === '1';
  function getirItems(items) {
    return items.filter((x) => INGREDIENTS[x.id]).map((x) => {
      const i = INGREDIENTS[x.id];
      const m = (typeof GETIR !== 'undefined' && GETIR[x.id]) || {};
      return { id: x.id, name: i.name, q: m.q || searchName(x.id), must: m.must || '', not: m.not || '', g: Math.round(x.g), packs: x.packs || 1, unitG: i.unit ? i.unit.g : 0 };
    });
  }
  function getirUrl(items) {
    const json = JSON.stringify({ v: 1, items: getirItems(items) });
    const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'https://getir.com/kategoriler/#tabak=' + b64;
  }
  function sendToGetir(items) {
    if (!items.length) { toast('Eklenecek ürün yok.'); return; }
    if (!hasGetirExt()) { ui.gt = items; openGetirSetup(); return; }
    // Eklentinin deposuna da gönder (adresteki #tabak= kısmı yönlendirmede kaybolursa yedek)
    window.postMessage({ type: 'tabak-getir-job', items: getirItems(items) }, location.origin);
    window.open(getirUrl(items), '_blank');
    closeModal();
    toast(`Getir açılıyor: ${items.length} ürün sepetine eklenecek.`);
  }
  function openGetirSetup() {
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><h2>🟣 Getir sepetine ekleme</h2>
        <p class="small muted">Ürünleri senin Getir hesabına, kendi tarayıcında açık olan getir.com sekmesinde arayıp "+" ile ekleyen küçük bir Chrome eklentisi kullanıyoruz. Şifreni görmez, sipariş vermez; siparişi sen tamamlarsın.</p></div>
      <div class="card stack small" style="gap:8px">
        <b>Bir kerelik kurulum (Chrome)</b>
        <div>1. Adres çubuğuna <code>chrome://extensions</code> yaz.</div>
        <div>2. Sağ üstten <b>Geliştirici modu</b>nu aç.</div>
        <div>3. <b>Paketlenmemiş öğe yükle</b> → Tabak klasöründeki <code>getir-eklenti</code> klasörünü seç.</div>
        <div>4. Tabak'ı Chrome'da <code>http://localhost:5173</code> adresinden açıp bu sayfayı yenile.</div>
        <div>5. getir.com'da bir kez giriş yap ve teslimat adresini seç.</div>
      </div>
      <button class="btn getir block" data-a="getir-go">Eklentiyi kurdum, Getir'i aç</button>
      <p class="tiny muted center">Eklenti yoksa Getir açılır ama ürünler otomatik eklenmez.</p>
    </div>`);
  }

  // ---------- Beğenmedim ----------
  function openDislike(rid, di, slot) {
    const r = Planner.recipe(rid);
    if (!ui.dl || ui.dl.rid !== rid) ui.dl = { rid, di, slot, sel: [], whole: false, text: '' };
    const d = ui.dl;
    const ids = Object.keys(r.ing).filter((id) => INGREDIENTS[id]);
    const chip = (on, a, v, label) => `<button class="chip ${on ? 'on x' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><p class="small muted">${r.emoji} ${esc(r.name)}</p><h2>Neyi beğenmedin?</h2>
        <p class="small muted">Seçtiğin malzemeleri içeren hiçbir tarif bir daha önerilmez. Bu haftaki ilgili öğünler hemen değişir.</p></div>
      <div class="chips">
        ${chip(d.whole, 'dl-whole', '', '🍽 Yemeğin tamamı')}
        ${ids.map((id) => chip(d.sel.includes(id), 'dl-toggle', id, esc(INGREDIENTS[id].name))).join('')}
      </div>
      <div class="stack" style="gap:6px"><label class="small"><b>Başka bir şey mi?</b> <span class="muted">(ör. ıspanak, mantar, acı)</span></label>
        <input class="input" id="dl-text" value="${esc(d.text)}" placeholder="Virgülle ayırarak yaz" autocomplete="off"></div>
      <div class="stack">
        <button class="btn primary block" data-a="dl-apply" data-mode="swap">Bu öğünleri değiştir</button>
        <button class="btn ghost block" data-a="dl-apply" data-mode="new">✨ Tüm hafta için yeni menü oluştur</button>
      </div>
    </div>`);
  }

  // Serbest metni malzeme adlarıyla eşleştir (Türkçe küçük harf, kök benzerliği)
  function matchIngredients(text) {
    const words = String(text || '').split(/[,;\n]+/).map((w) => lowTr(w).trim()).filter((w) => w.length >= 3);
    const ids = new Set(), rest = [];
    for (const w of words) {
      const stem = w.replace(/(lı|li|lu|lü|sız|siz|suz|süz|ler|lar)$/, '').slice(0, Math.max(4, w.length - 2));
      const hit = Object.keys(INGREDIENTS).filter((id) => {
        const n = lowTr(INGREDIENTS[id].name);
        return n.includes(w) || n.split(/[\s()/,-]+/).some((t) => t.length >= 3 && (t.startsWith(stem) || stem.startsWith(t)));
      });
      hit.forEach((id) => ids.add(id));
      if (!hit.length) rest.push(w);
    }
    return { ids: [...ids], rest };
  }

  function applyDislike(mode) {
    const d = ui.dl;
    const r = Planner.recipe(d.rid);
    const inp = document.getElementById('dl-text');
    d.text = inp ? inp.value : d.text;
    const m = matchIngredients(d.text);
    const ing = [...new Set([...d.sel, ...m.ids])];
    if (!ing.length && !d.whole && !m.rest.length) { toast('Neyi beğenmediğini seç ya da yaz.'); return; }
    const pr = S.profile;
    pr.excluded = [...new Set([...(pr.excluded || []), ...ing])];
    pr.dislikeWords = [...new Set([...(pr.dislikeWords || []), ...m.rest])];
    if (d.whole || (!ing.length && !m.rest.length)) { if (!pr.excludedRecipes.includes(r.id)) pr.excludedRecipes.push(r.id); }
    const names = [...ing.map((id) => INGREDIENTS[id].name), ...m.rest, ...(d.whole ? [r.name] : [])];
    ui.dl = null;
    if (mode === 'new') { closeModal(); doGenerate(pr, 'plan'); toast(`Yeni menü hazırlanıyor; ${names.join(', ')} olmayacak.`); return; }
    let changed = 0;
    S.plan.days.forEach((day, i) => {
      day.meals.slice().forEach((ml) => {
        if (ml.side && !Planner.eligible(Planner.recipe(ml.side), pr)) {
          const alt = Planner.allRecipes().filter((x) => x.type === 'side' && Planner.eligible(x, pr));
          if (alt.length) ml.side = alt[(i + ml.slot.length) % alt.length].id; else delete ml.side;
          Planner.resolveDay(S.plan, i, pr); changed++;
        }
        const rr = Planner.recipe(ml.rid);
        if (rr && Planner.eligible(rr, pr)) return;
        if (!Planner.swapMeal(S.plan, i, ml.slot, pr)) { day.meals = day.meals.filter((x) => x !== ml); Planner.resolveDay(S.plan, i, pr); }
        changed++;
      });
    });
    save(); closeModal(); render();
    toast(`${names.join(', ')} artık önerilmeyecek. ${changed} öğün değişti.`);
  }

  // ---------- Tarifler ----------
  function rcard(r) {
    const m = Planner.macros(r);
    const ok = Planner.eligible(r, S.profile);
    return `<button class="rcard" data-a="recipe" data-rid="${r.id}">
      <div class="img" style="${thumbBg(r.id)}">${r.emoji}</div>
      <div class="body"><div class="nm">${esc(r.name)}</div>
      <div class="tiny muted num">⏱ ${r.minutes} dk · 💪 ${r0(m.p)} g · ${r0(m.kcal)} kcal</div>
      <div class="row wrap" style="gap:4px">${r.source === 'ai' ? '<span class="badge ai">AI</span>' : ''}${ok ? '' : '<span class="badge bad">diyetine uymuyor</span>'}</div></div>
    </button>`;
  }

  function vRecipes() {
    const inPlan = new Map();
    for (const d of S.plan.days) for (const m of d.meals) inPlan.set(m.rid, (inPlan.get(m.rid) || 0) + 1);
    const all = Planner.allRecipes();
    let list;
    if (ui.recTab === 'plan') list = all.filter((r) => inPlan.has(r.id));
    else if (ui.recTab === 'ai') list = S.custom.slice().reverse();
    else list = all.filter((r) => r.type !== 'snack');
    const typeOrder = { breakfast: 0, main: 1, snack: 2 };
    if (ui.recTab !== 'ai') list.sort((a, b) => typeOrder[a.type] - typeOrder[b.type] || Number(Planner.eligible(b, S.profile)) - Number(Planner.eligible(a, S.profile)));
    return `
      <div class="stack-lg">
        <div class="greet"><div><h1>Tarifler</h1><p class="small muted" style="margin-top:4px">Her malzeme gram gram, her hesap açık.</p></div></div>
        <div class="seg">
          <button class="${ui.recTab === 'plan' ? 'on' : ''}" data-a="rec-tab" data-t="plan">Bu hafta</button>
          <button class="${ui.recTab === 'all' ? 'on' : ''}" data-a="rec-tab" data-t="all">Tümü</button>
          <button class="${ui.recTab === 'ai' ? 'on' : ''}" data-a="rec-tab" data-t="ai">✨ AI (${S.custom.length})</button>
        </div>
        ${ui.recTab === 'ai' && !S.custom.length ? `<div class="card soft stack center"><p>Henüz yapay zekâ tarifin yok.</p><button class="btn primary" data-a="go" data-to="asistan">Asistan'da tarif üret</button></div>` : ''}
        <div class="rgrid">${list.map(rcard).join('')}</div>
      </div>`;
  }

  // ---------- Asistan ----------
  function planText() {
    if (!S.plan) return '';
    return S.plan.days.map((d, i) => dayLabel(i) + ': ' + sortMeals(d.meals).map((m) => {
      const r = Planner.recipe(m.rid); const x = Planner.mealMacros(m);
      return `${mealTime(m.slot)} ${SLOT[m.slot]} ${r.name}${m.side ? ' + ' + Planner.recipe(m.side).name : ''} (${Math.round(x.kcal)} kcal, ${Math.round(x.p)} g P)${m.eatenOut ? ' [dışarıda]' : ''}${m.log ? ' [' + (ATE_TXT[m.log.ate] || 'kaydedildi') + ']' : ''}`;
    }).join('; ')).join('\n');
  }

  function vAssistant() {
    const head = `<div class="greet"><div><h1>Asistan</h1><p class="small muted" style="margin-top:4px">Gemini ile kişisel tarif ve sohbet.</p></div></div>`;
    if (!S.ai.key) {
      return `<div class="stack-lg">${head}
        <div class="card stack">
          <div style="font-size:34px">✨</div><h2>Yapay zekâyı aç</h2>
          <p class="small muted">Plan, liste ve tarifler yapay zekâ olmadan çalışır. Bir Google Gemini API anahtarı eklersen:</p>
          <div class="small">• Buzdolabındakilerle tarif üretir<br>• Canının çektiğine göre hedefine uygun yeni tarifler yazar<br>• Planın hakkında soru sorabileceğin bir asistan olur</div>
          <label class="field">Gemini API anahtarı<input class="input" id="ai-key" type="password" placeholder="AIza…" autocomplete="off"></label>
          <button class="btn primary" data-a="ai-save-key">Kaydet</button>
          <p class="tiny muted">Anahtarını <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>'dan alabilirsin. Anahtar yalnızca bu cihazda saklanır ve sadece Google'a gönderilir.</p>
        </div></div>`;
    }
    const res = ui.aiResult.map((id) => Planner.recipe(id)).filter(Boolean);
    return `
      <div class="stack-lg">${head}
        <div class="card stack">
          <div class="seg">
            <button class="${ui.aiMode === 'istek' ? 'on' : ''}" data-a="ai-mode" data-m="istek">✨ Canım çekti</button>
            <button class="${ui.aiMode === 'dolap' ? 'on' : ''}" data-a="ai-mode" data-m="dolap">🧊 Elimdekiler</button>
          </div>
          <textarea class="input" id="ai-req" rows="2" placeholder="${ui.aiMode === 'dolap' ? 'Ör: 3 yumurta, yarım paket lor, ıspanak, biraz bulgur' : 'Ör: acılı bir şey, fırında, 20 dakikada hazır'}"></textarea>
          <div class="row">
            <select class="input" id="ai-type" style="flex:1"><option value="main" ${ui.aiType === 'main' ? 'selected' : ''}>Ana yemek</option><option value="breakfast" ${ui.aiType === 'breakfast' ? 'selected' : ''}>Kahvaltı</option></select>
            <button class="btn primary" data-a="ai-gen" ${ui.aiBusy ? 'disabled' : ''}>${ui.aiBusy ? '<span class="spinner"></span> Yazılıyor' : 'Tarif üret'}</button>
          </div>
          <p class="tiny muted">Tarifler yalnızca Tabak'ın besin veritabanındaki malzemelerle yazılır; protein, kalori ve fiyat yine şeffaf hesaplanır. Üretilenler Tarifler → AI sekmesine kaydedilir.</p>
          ${res.length ? `<div class="rgrid">${res.map(rcard).join('')}</div>` : ''}
        </div>
        <div class="section-title"><h2>Sohbet</h2>${S.chat.length ? '<button class="link-btn small" data-a="chat-clear">Temizle</button>' : ''}</div>
        <div class="chat">
          ${S.chat.length ? '' : `<div class="card soft small stack"><p class="muted">Planın, hedeflerin ve bütçen asistan tarafından biliniyor. Örnek sorular:</p>
            <div class="chips">${['Bu haftaki en ucuz protein kaynağım hangisi?', 'Akşam dışarıda yiyeceğim, ne seçmeliyim?', 'Pazar günü toplu hazırlık için bir sıra öner'].map((q) => `<button class="chip" data-a="chat-quick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`}
          ${S.chat.map((m) => `<div class="msg ${m.role}">${m.role === 'user' ? esc(m.text) : md(m.text)}</div>`).join('')}
          ${ui.chatBusy ? '<div class="msg model"><span class="dots">Düşünüyor</span></div>' : ''}
          <div id="chat-end"></div>
        </div>
        <form class="composer" data-a="chat-form">
          <input class="input" id="chat-in" placeholder="Bir şey sor…" autocomplete="off" ${ui.chatBusy ? 'disabled' : ''}>
          <button class="btn primary" type="submit" ${ui.chatBusy ? 'disabled' : ''}>Gönder</button>
        </form>
      </div>`;
  }

  async function aiGenerate() {
    const req = (document.getElementById('ai-req') || {}).value || '';
    ui.aiType = (document.getElementById('ai-type') || {}).value || 'main';
    if (ui.aiMode === 'dolap' && !req.trim()) { toast('Elindeki malzemeleri yaz.'); return; }
    ui.aiBusy = true; render();
    try {
      const request = ui.aiMode === 'dolap' ? `Ağırlıklı olarak şu malzemeleri kullan (gerekirse az sayıda ek malzeme ekle): ${req}` : req;
      const recs = await Gemini.generateRecipes({ key: S.ai.key, model: S.ai.model, profile: S.profile, targets: T(), request, count: 2, mealType: ui.aiType });
      if (!recs.length) throw new Error('Kullanılabilir tarif gelmedi, tekrar dene.');
      S.custom.push(...recs);
      ui.aiResult = recs.map((r) => r.id);
      save();
      toast(`${recs.length} tarif eklendi ✨`);
    } catch (e) { toast(e.message); }
    ui.aiBusy = false; render();
  }

  async function chatSend(text) {
    text = (text || '').trim();
    if (!text || ui.chatBusy) return;
    S.chat.push({ role: 'user', text });
    ui.chatBusy = true; save(); render();
    try {
      const xs = Progress.entries(S.weights).slice(-10).map((e) => `${e.d}: ${e.kg} kg`).join(', ');
      const rate = Progress.weeklyRate(S.weights);
      const extra = (xs ? `Son tartılar: ${xs}. ` : '') + (rate != null ? `Ölçülen hız: haftada ${rate.toFixed(2)} kg.` : '');
      const reply = await Gemini.chat({ key: S.ai.key, model: S.ai.model, profile: S.profile, targets: T(), planText: planText(), history: S.chat.slice(-20), extra });
      S.chat.push({ role: 'model', text: reply });
    } catch (e) { S.chat.push({ role: 'model', text: '⚠️ ' + e.message }); }
    ui.chatBusy = false; save(); render();
    const inp = document.getElementById('chat-in'); if (inp) inp.focus();
  }

  // ---------- Profil ----------
  function vProfile() {
    const d = ui.pd;
    const prefChips = (k, sym) => `<div class="chips">${PREFS.map((p) => `<button class="chip ${d[k].includes(p.id) ? 'on' : ''}" data-a="toggle" data-k="${k}" data-v="${p.id}">${sym} ${p.name}</button>`).join('')}</div>`;
    return `
      <div class="stack-lg">
        <div class="greet"><div><h1>Profil</h1><p class="small muted" style="margin-top:4px">Değişiklikler yeni haftada uygulanır.</p></div></div>
        <div class="card stack"><h3>🏪 Market</h3>${fStore(d)}</div>
        <div class="card stack"><h3>👨‍👩‍👧 Hane</h3>${fHousehold(d)}</div>
        <div class="card stack"><h3>💸 Bütçe</h3>${fBudget(d)}</div>
        <div class="card stack-lg"><h3>🎯 Sen</h3>${fBody(d, 'profile')}</div>
        <div class="card stack"><h3>🏁 Hedef kilo</h3>${fGoal(d)}</div>
        <div class="card stack"><h3>⏰ Günün ve hareketin</h3>${fDay(d)}</div>
        <div class="card stack"><h3>🔔 Hatırlatmalar</h3>
          <div class="toggle-row"><div><b>Öğün, tartı ve antrenman hatırlatmaları</b><p class="tiny muted">Öğün saatinde ve 1 saat sonra "yedin mi?" diye sorar. Tarayıcı bildirimleri Tabak açıkken (arka plandaki bir sekmede de) çalışır; telefonda ana ekrana ekleyip açık tutman gerekir.</p></div>${sw('notify-toggle', !!d.notify)}</div>
        </div>
        <div class="card stack">${fTargets(d)}</div>
        <div class="card stack"><h3>🍽️ Öğünler</h3>${fMeals(d)}</div>
        <div class="card stack-lg"><h3>🚫 Kısıtlar</h3>${fAvoid(d, true)}</div>
        <div class="card stack"><h3>💚 Tercihler</h3><p class="small muted">Daha sık görmek istediklerin</p>${prefChips('likes', '♥')}<p class="small muted">Daha az görmek istediklerin</p>${prefChips('dislikes', '✕')}</div>
        <div class="card stack"><h3>🔪 Mutfak</h3>${fKitchen(d)}</div>
        <div class="card stack"><h3>🔁 Ritim</h3>${fRhythm(d)}</div>
        <div class="card stack">
          <h3>✨ Yapay zekâ</h3>
          <label class="field">Gemini API anahtarı<input class="input" id="ai-key" type="password" value="${esc(S.ai.key)}" placeholder="AIza…" autocomplete="off"></label>
          <label class="field">Model
            ${ui.models && ui.models.length ? `<select class="input" id="ai-model">${ui.models.map((m) => `<option ${m === S.ai.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>` : `<input class="input" id="ai-model" value="${esc(S.ai.model)}" placeholder="${DEFAULT_MODEL}">`}
          </label>
          <button class="btn sm ghost" data-a="list-models">Modelleri getir</button>
          <div class="toggle-row"><div><b>Haftalık menüyü Gemini yazsın</b><p class="tiny muted">Her yeni haftada tercihlerine göre yeni tarifler</p></div>${sw('aiplan-toggle', d.aiPlan !== false)}</div>
          <label class="check"><input type="checkbox" data-a="set-bool" data-k="useAI" ${d.useAI !== false ? 'checked' : ''}> AI tariflerini yeni planlarda kullan</label>
        </div>
        <div class="card stack">
          <h3>🔎 Fiyat ve besin değerlerini doğrula</h3>
          <p class="small muted">Gemini, Google Arama ile ${esc(storeName(d.store))} ve benzeri marketlerin güncel raf fiyatlarını ve TürKomp/USDA besin değerlerini arar. Sonuçları tek tek görüp onaylarsın; makul aralık dışındaki değerler otomatik reddedilir.</p>
          ${Object.keys(S.overrides || {}).length ? `<p class="tiny muted">${Object.keys(S.overrides).length} ürün doğrulanmış değerle kullanılıyor.</p>` : ''}
          <button class="btn ghost" data-a="verify" ${S.ai.key ? '' : 'disabled'}>${S.ai.key ? 'Verileri doğrula' : 'Önce Gemini anahtarı ekle'}</button>
        </div>
        <div class="card stack">
          <h3>💾 Yedek</h3>
          <p class="small muted">Tüm verilerin (tartılar, öğün kayıtları, plan, ayarlar) yalnızca bu tarayıcıda duruyor. Tarayıcı verisini temizlersen kaybolur. Ara sıra yedek indir; başka bir bilgisayara/tarayıcıya geçerken de yedeği yükle. Gemini anahtarın güvenlik için yedeğe konmaz.</p>
          <p class="tiny muted">${S.lastBackup ? `Son yedek: ${(() => { const d = parseISO(S.lastBackup); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; })()}` : 'Henüz yedek alınmadı.'} · ${Object.keys(S.weights).length} tartı, ${Object.keys(S.daylog || {}).length} gün kaydı</p>
          <div class="grid-2"><button class="btn ghost" data-a="backup">⬇️ Yedeği indir</button><label class="btn ghost" style="text-align:center">⬆️ Yedekten yükle<input type="file" id="restore-file" accept="application/json,.json" hidden></label></div>
        </div>
        <div class="stack">
          <button class="btn primary block" data-a="prof-save" data-regen="1">Kaydet ve haftayı yeniden oluştur</button>
          <button class="btn ghost block" data-a="prof-save">Sadece kaydet</button>
          <button class="btn danger block" data-a="reset-all">Tüm verileri sil</button>
        </div>
        <p class="tiny muted center">Tabak bir planlama aracıdır, tıbbi tavsiye değildir. Kronik bir hastalığın, yeme bozukluğu geçmişin varsa ya da ilaç kullanıyorsan programa başlamadan önce doktoruna danış. Besin değerleri USDA FoodData Central/TürKomp'a dayalı yaklaşık değerlerdir; fiyatlar doğrulanmadıkça tahminîdir.</p>
      </div>`;
  }

  // ---------- Veri doğrulama (Gemini + Google Arama) ----------
  function sane(id, x) {
    const i = INGREDIENTS[id]; const out = { price: false, nut: false, why: [] };
    if (x.packTL != null && x.packG > 0) {
      const per = x.packTL / x.packG, base = i.packTL / i.packG;
      if (per > base * 0.35 && per < base * 2.8) out.price = true; else out.why.push('fiyat makul aralık dışında');
    }
    if (x.kcal > 0) {
      const calc = 4 * (x.p || 0) + 4 * (x.c || 0) + 9 * (x.f || 0);
      const sum = (x.p || 0) + (x.c || 0) + (x.f || 0);
      if (sum <= 101 && Math.abs(calc - x.kcal) <= Math.max(25, x.kcal * 0.2) && Math.abs(x.kcal - i.kcal) <= Math.max(30, i.kcal * 0.4)) out.nut = true;
      else out.why.push('besin değerleri tutarsız');
    }
    return out;
  }
  async function verifyAll() {
    const ids = Object.keys(INGREDIENTS);
    ui.verify = { busy: true, done: 0, total: ids.length, rows: [], sources: [], errors: [] };
    openVerify();
    for (let k = 0; k < ids.length; k += 12) {
      const chunk = ids.slice(k, k + 12);
      try {
        const res = await Gemini.verifyData({ key: S.ai.key, model: S.ai.model, ids: chunk, storeName: storeName(S.profile.store) });
        for (const x of res.items) {
          if (!INGREDIENTS[x.id] || !chunk.includes(x.id)) continue;
          const ok = sane(x.id, x);
          ui.verify.rows.push({ ...x, packG: x.packG || INGREDIENTS[x.id].packG, ok, use: { price: ok.price, nut: ok.nut } });
        }
        ui.verify.sources.push(...res.sources);
      } catch (e) { ui.verify.errors.push(e.message); if (/40[03]/.test(e.message)) break; }
      ui.verify.done = Math.min(ids.length, k + 12);
      if (ui.verify) openVerify();
    }
    if (ui.verify) { ui.verify.busy = false; openVerify(); }
  }
  function openVerify() {
    const v = ui.verify; if (!v) return;
    const f1 = (n) => (n == null ? '—' : (+n).toLocaleString('tr-TR', { maximumFractionDigits: 1 }));
    const rows = v.rows.filter((x) => x.ok.price || x.ok.nut || x.ok.why.length);
    const src = Array.from(new Map(v.sources.map((s) => [s.uri, s])).values()).slice(0, 8);
    openModal(`<div class="sheet-c">
      <div class="stack" style="gap:6px"><h2>🔎 Veri doğrulama</h2><p class="small muted">${v.busy ? `<span class="spinner"></span> Gemini Google'da arıyor… ${v.done}/${v.total}` : `${v.rows.length} ürün kontrol edildi.`}</p></div>
      ${v.errors.length ? `<div class="card warn small">${esc(v.errors[0])}${/google_search|tool/i.test(v.errors[0]) ? '<br>Bu model Google Arama aracını desteklemiyor olabilir; Profil\'den başka bir model seçmeyi dene.' : ''}</div>` : ''}
      ${rows.length ? `<div class="card" style="padding:4px 12px;overflow-x:auto"><table class="math"><thead><tr><th>Ürün</th><th>Fiyat (şimdi → yeni)</th><th>kcal / P</th></tr></thead><tbody>
        ${rows.map((x) => { const i = INGREDIENTS[x.id]; const pg = x.packG && x.packG !== i.packG ? ` <span class="tiny muted">(${Planner.fmtG(x.packG)})</span>` : '';
          return `<tr><td>${esc(i.name)}${x.source ? `<div class="tiny muted">${esc(String(x.source).slice(0, 40))}</div>` : ''}</td>
          <td class="num">${f1(i.packTL)} → ${x.packTL != null ? `<b style="color:${x.ok.price ? 'inherit' : 'var(--bad, #b91c1c)'}">${f1(x.packTL)}</b>${pg}` : '—'}</td>
          <td class="num">${f1(i.kcal)}/${f1(i.p)} → ${x.kcal ? `<b style="color:${x.ok.nut ? 'inherit' : 'var(--bad, #b91c1c)'}">${f1(x.kcal)}/${f1(x.p)}</b>` : '—'}${x.ok.why.length ? `<div class="tiny muted">${x.ok.why.join(', ')}</div>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>` : ''}
      ${!v.busy && rows.length ? `<div class="grid-2"><button class="btn primary" data-a="verify-apply" data-k="price">Fiyatları uygula (${v.rows.filter((x) => x.use.price).length})</button><button class="btn ghost" data-a="verify-apply" data-k="nut">Besinleri uygula (${v.rows.filter((x) => x.use.nut).length})</button></div>` : ''}
      ${src.length ? `<details class="small"><summary>Kaynaklar (${src.length})</summary>${src.map((s) => `<div><a href="${esc(s.uri)}" target="_blank" rel="noopener">${esc(s.title || s.uri)}</a></div>`).join('')}</details>` : ''}
      <p class="tiny muted">Kırmızı değerler makullük kontrolünden geçmedi ve uygulanmaz. Fiyatlar şubeye ve kampanyaya göre değişir.</p>
    </div>`);
  }

  // ---------- Olaylar ----------
  const draft = () => (route() === 'profil' ? ui.pd : ui.ob.d);

  function markDayDone(di) {
    const d = S.plan.days[di];
    const key = iso(dayDate(di));
    if (d.meals.every((m) => m.log || m.done || m.eatenOut) && d.meals.some((m) => ateOf(m) > 0)) S.doneDays[key] = true; else delete S.doneDays[key];
  }

  function validateDraft(d, fn) {
    if (fn === fStore && !d.store) return 'Bir market seç.';
    if (fn === fBudget && !(d.budget >= 100)) return 'Geçerli bir bütçe gir.';
    if (fn === fBody) {
      if (!(d.height >= 120 && d.height <= 230)) return 'Boyunu cm olarak gir (120–230).';
      if (!(d.weight >= 35 && d.weight <= 250)) return 'Kilonu kg olarak gir (35–250).';
      if (!(d.age >= 14 && d.age <= 100)) return 'Yaşını gir (14–100).';
    }
    if (fn === fGoal && (d.goal === 'al' || d.goal === 'ver')) {
      const tw = +d.targetWeight;
      if (!tw) return 'Hedef kilonu gir.';
      if (d.goal === 'al' && tw <= d.weight) return 'Kilo almak için hedef, şu anki kilondan yüksek olmalı.';
      if (d.goal === 'ver' && tw >= d.weight) return 'Kilo vermek için hedef, şu anki kilondan düşük olmalı.';
      if (tw < 35 || tw > 250) return 'Hedef kiloyu kontrol et.';
    }
    if (fn === fDay && d.exercise !== false && !(d.trainDays || []).length) return 'En az bir kuvvet günü seç ya da hareket programını kapat.';
    if (fn === fMeals && !Planner.enabledSlots(d).some((s) => !Planner.isSnackSlot(s))) return 'En az bir ana öğün seç.';
    if (fn === fKitchen && !d.equipment.length) return 'En az bir mutfak aleti seç.';
    return '';
  }

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.tagName === 'FORM') return;
    const a = el.dataset.a;
    if (a === 'close-bg' && e.target !== el) return;
    const di = el.dataset.day != null ? +el.dataset.day : null;
    const slot = el.dataset.slot;
    switch (a) {
      case 'go': closeModal(); go(el.dataset.to); break;
      case 'close': case 'close-bg': closeModal(); break;
      case 'set': { draft()[el.dataset.k] = el.dataset.v; render(); break; }
      case 'set-bool': { draft()[el.dataset.k] = el.checked; break; }
      case 'toggle': { const arr = draft()[el.dataset.k]; const v = el.dataset.v; const i = arr.indexOf(v); i >= 0 ? arr.splice(i, 1) : arr.push(v);
        if (el.dataset.k === 'likes') draft().dislikes = draft().dislikes.filter((x) => x !== v);
        if (el.dataset.k === 'dislikes') draft().likes = draft().likes.filter((x) => x !== v);
        render(); break; }
      case 'step': { const d = draft(); const k = el.dataset.k; d[k] = Math.max(k === 'budget' ? 400 : 0, (+d[k] || 0) + +el.dataset.d); render(); break; }
      case 'kids-toggle': { const d = draft(); d.kids = d.kids > 0 ? 0 : 1; render(); break; }
      case 'snack-toggle': { const d = draft(); d.snacks = d.snacks === false; render(); break; }
      case 'meal-toggle': { const d = draft(); const k = el.dataset.k; const on = Planner.enabledSlots(d).includes(k); d.meals = { ...Object.fromEntries(Planner.SLOTS.map((x) => [x, Planner.enabledSlots(d).includes(x)])), [k]: !on }; render(); break; }
      case 'setn': { draft()[el.dataset.k] = +el.dataset.v; render(); break; }
      case 'ex-toggle': { const d = draft(); d.exercise = d.exercise === false; render(); break; }
      case 'tday': { const d = draft(); const v = +el.dataset.v; d.trainDays = (d.trainDays || []).includes(v) ? d.trainDays.filter((x) => x !== v) : (d.trainDays || []).concat(v); render(); break; }
      case 'custom-targets': {
        const d = draft();
        if (el.checked) { const t = Planner.targets({ ...d, customTargets: null }); d.customTargets = { kcal: t.kcal, protein: t.protein }; } else d.customTargets = null;
        render(); break;
      }
      case 'swipe': swipe(el.dataset.v); break;
      case 'swipe-undo': {
        const d = ui.ob.d; const id = ui.ob.hist.pop();
        if (id) { d.likes = d.likes.filter((x) => x !== id); d.dislikes = d.dislikes.filter((x) => x !== id); ui.ob.swipe = Math.max(0, ui.ob.swipe - 1); }
        render(); break;
      }
      case 'swipe-restart': ui.ob.swipe = 0; ui.ob.hist = []; ui.ob.d.likes = []; ui.ob.d.dislikes = []; render(); break;
      case 'ob-next': {
        const err = validateDraft(ui.ob.d, STEPS[ui.ob.step][2]);
        if (err) { toast(err); break; }
        if (STEPS[ui.ob.step][2] === fSwipe && ui.ob.swipe < PREFS.length) ui.ob.swipe = PREFS.length; // kalan kartları atla
        ui.ob.step = Math.min(NSTEP, ui.ob.step + 1); render(); window.scrollTo(0, 0); break;
      }
      case 'ob-back': if (ui.ob.step > 1) { ui.ob.step--; render(); } else go('hosgeldin'); break;
      case 'generate': { const k = document.getElementById('ob-key'); if (k) { S.ai.key = k.value.trim(); save(); } doGenerate(JSON.parse(JSON.stringify(ui.ob.d)), 'hazir'); break; }
      case 'aiplan-toggle': { const d = draft(); d.aiPlan = d.aiPlan === false; const k = document.getElementById('ob-key'); if (k) S.ai.key = k.value.trim(); render(); break; }
      case 'list-models': {
        const k = (document.getElementById('ai-key') || {}).value || S.ai.key;
        if (!k) { toast('Önce API anahtarını gir.'); break; }
        el.disabled = true; el.textContent = 'Getiriliyor…';
        try {
          const models = await Gemini.listModels(k.trim());
          ui.models = models; render();
          toast(models.includes(S.ai.model) ? `${S.ai.model} hesabında mevcut ✓` : `${models.length} model bulundu; listeden seç.`);
        } catch (e) { toast(e.message); el.disabled = false; el.textContent = 'Modelleri getir'; }
        break;
      }
      case 'regen':
        if (confirm('Haftayı aynı ayarlarla baştan oluşturalım mı? İşaretlediğin öğünler sıfırlanır.')) doGenerate(S.profile, 'plan');
        break;
      case 'plan-mode': ui.planMode = el.dataset.m; render(); break;
      case 'sel-day': ui.selDay = +el.dataset.i; render(); break;
      case 'tick': {
        const m = S.plan.days[di].meals.find((x) => x.slot === slot);
        setLog(di, slot, ateOf(m) > 0 ? null : 1); render();
        if (ateOf(m) > 0 && S.doneDays[iso(dayDate(di))]) toast('Günü tamamladın! 🔥');
        break;
      }
      case 'log': {
        const v = +el.dataset.v; setLog(di, slot, v); render();
        toast(v === 0 ? 'Atlandı olarak kaydedildi. Bir sonraki öğünü kaçırma 💪' : v < 1 ? 'Yarısı kaydedildi.' : 'Kaydedildi ✓');
        break;
      }
      case 'food-open': { ui.food = null; openFood(di, slot || null); break; }
      case 'food-ai': {
        const f = ui.food; f.text = document.getElementById('food-txt').value.trim();
        if (!f.text) { toast('Ne yediğini yaz.'); break; }
        f.busy = true; openFood(f.di, f.slot);
        try {
          f.est = await Gemini.estimateFood({ key: S.ai.key, model: S.ai.model, text: f.text });
          f.kcal = Math.round(f.est.kcal); f.p = Math.round(f.est.protein);
        } catch (err) { toast(err.message); }
        f.busy = false; if (ui.food === f) openFood(f.di, f.slot);
        break;
      }
      case 'food-save': {
        const f = ui.food; const text = document.getElementById('food-txt').value.trim();
        const kcal = +document.getElementById('food-k').value, p = +document.getElementById('food-p').value || 0;
        if (!text) { toast('Ne yediğini yaz.'); break; }
        if (!(kcal >= 0) || document.getElementById('food-k').value === '') { toast('Kaloriyi gir ya da Gemini ile hesaplat.'); break; }
        const key = iso(dayDate(f.di));
        (S.food[key] = S.food[key] || []).push({ text, kcal, p, src: f.est ? 'gemini' : 'manuel', slot: f.slot || null, at: Date.now() });
        if (f.slot) setLog(f.di, f.slot, 0, { replaced: true }); else { updateDayLog(f.di); save(); }
        closeModal(); render(); toast(`${r0(kcal)} kcal kaydedildi.`);
        break;
      }
      case 'backup': {
        const data = JSON.parse(JSON.stringify(S)); data.ai = { key: '', model: S.ai.model }; data.chat = [];
        const blob = new Blob([JSON.stringify({ app: 'tabak', v: 3, at: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const a2 = document.createElement('a');
        a2.href = url; a2.download = `tabak-yedek-${todayISO()}.json`; document.body.appendChild(a2); a2.click(); a2.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        S.lastBackup = todayISO(); save(); render(); toast('Yedek indirildi ✓'); break;
      }
      case 'meas-save': {
        const v = {};
        for (const [k] of MEAS) { const x = parseFloat(String((document.getElementById('m-' + k) || {}).value || '').replace(',', '.')); if (x >= 15 && x <= 200) v[k] = Math.round(x * 2) / 2; }
        if (!Object.keys(v).length) { toast('En az bir ölçüyü cm olarak gir.'); break; }
        (S.meas = S.meas || {})[todayISO()] = v; save(); render(); toast('Ölçüler kaydedildi ✓'); break;
      }
      case 'prep-retry': { const pp = ui.prep; ui.prep = null; doGenerate(pp.profile, pp.next); break; }
      case 'prep-local': { const pp = ui.prep; ui.prep = null; doGenerate({ ...pp.profile, _noAI: true }, pp.next); break; }
      case 'prep-cancel': { ui.prep = null; render(); break; }
      case 'quick': {
        const q = quickList().find((x) => x.id === el.dataset.q); if (!q) break;
        const di = +el.dataset.day; const key = iso(dayDate(di));
        (S.food[key] = S.food[key] || []).push({ text: q.n, kcal: q.kcal, p: q.p, src: 'hizli', slot: null, at: Date.now() });
        updateDayLog(di); save(); render(); toast(`${q.e} ${q.n} eklendi · ${q.kcal} kcal`);
        break;
      }
      case 'quick-fill': {
        const q = quickList().find((x) => x.id === el.dataset.q); if (!q || !ui.food) break;
        Object.assign(ui.food, { text: q.n, kcal: String(q.kcal), p: String(q.p), est: null });
        openFood(ui.food.di, ui.food.slot); break;
      }
      case 'food-del': {
        const key = todayISO(); const arr = S.food[key] || []; const x = arr.splice(+el.dataset.i, 1)[0];
        if (x && x.slot) { const m = S.plan.days[planDayIndex()].meals.find((mm) => mm.slot === x.slot); if (m && m.log && m.log.replaced) delete m.log; }
        updateDayLog(planDayIndex()); save(); render(); break;
      }
      case 'water': { S.water[todayISO()] = +el.dataset.v; save(); render(); break; }
      case 'w-save': case 'w-save2': {
        const inp = document.getElementById(a === 'w-save' ? 'w-in' : 'w-in2');
        const kg = parseFloat(String(inp.value).replace(',', '.'));
        if (!(kg >= 35 && kg <= 250)) { toast('Kiloyu kg olarak gir.'); break; }
        const d = a === 'w-save2' ? document.getElementById('w-date').value || todayISO() : todayISO();
        const prev = Progress.current(S.weights, null);
        if (prev && Math.abs(kg - prev) > 3) { if (!confirm(`${fmtKg(kg)} kg, ortalamandan ${fmtKg(Math.abs(kg - prev))} kg farklı. Doğru mu?`)) break; }
        S.weights[d] = Math.round(kg * 10) / 10;
        if (!S.goalStart) S.goalStart = { kg: S.weights[d], d };
        save(); render(); toast('Tartı kaydedildi ✓');
        break;
      }
      case 'w-del': { delete S.weights[el.dataset.d]; save(); render(); break; }
      case 'workout': openWorkout(el.dataset.date); break;
      case 'lvl': {
        const id = el.dataset.ex; const v = Fitness.variant(id, S.fit.level[id], S.profile.gear);
        S.fit.level[id] = Math.max(0, Math.min(v.max, v.idx + +el.dataset.d)); save();
        const sc = document.querySelector('.sheet').scrollTop; openWorkout(ui.wDate); document.querySelector('.sheet').scrollTop = sc;
        break;
      }
      case 'fit-done': case 'fit-skip': {
        const d = el.dataset.date; const wm = document.getElementById('walk-min');
        S.fit.log[d] = a === 'fit-done' ? { done: true, feel: el.dataset.v, min: wm ? +wm.value || 0 : 0, at: Date.now() } : { done: false, skipped: true };
        save(); closeModal(); render();
        toast(a === 'fit-done' ? (el.dataset.v === 'kolay' ? 'Harika! Kolay gelen hareketlerde seviyeyi artırmayı unutma.' : 'Kaydedildi 💪') : 'Sorun değil; yarın programa devam.');
        break;
      }
      case 'fit-undo': { delete S.fit.log[el.dataset.date]; save(); openWorkout(el.dataset.date); render(); break; }
      case 'adjust': {
        S.profile.kcalAdjust = (S.profile.kcalAdjust || 0) + +el.dataset.v; S.lastAdjust = todayISO();
        S.plan.days.forEach((_, i) => Planner.resolveDay(S.plan, i, S.profile));
        save(); render(); toast(`Günlük hedef ${T().kcal} kcal oldu; porsiyonlar güncellendi.`);
        break;
      }
      case 'adjust-skip': S.lastAdjust = todayISO(); save(); render(); break;
      case 'maintain': {
        S.profile.goal = 'koru'; S.profile.rate = 0; save();
        if (confirm('Koruma moduna geçildi. Haftayı bakım kalorisiyle şimdi yeniden oluşturalım mı?')) doGenerate(S.profile, 'bugun'); else render();
        break;
      }
      case 'notify-toggle': {
        const d = draft();
        if (d.notify) { d.notify = false; render(); break; }
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
        if (ios && !standalone) { toast('iPhone\'da bildirim için önce Safari\'de Paylaş → Ana Ekrana Ekle de, Tabak\'ı ana ekrandaki simgeden aç.'); break; }
        if (!('Notification' in window)) { toast('Bu tarayıcı bildirimleri desteklemiyor.'); break; }
        const p = await Notification.requestPermission();
        d.notify = p === 'granted'; render();
        toast(d.notify ? 'Hatırlatmalar açık (Tabak açıkken ya da arka planda bir sekmede açıkken çalışır).' : 'Bildirim izni verilmedi.');
        break;
      }
      case 'verify': verifyAll(); break;
      case 'verify-apply': {
        const kind = el.dataset.k; let n = 0;
        for (const x of ui.verify.rows) {
          if (!x.use[kind]) continue;
          const v = kind === 'price' ? { packTL: x.packTL, packG: x.packG } : { kcal: x.kcal, p: x.p, c: x.c, f: x.f };
          S.overrides[x.id] = { v: { ...((S.overrides[x.id] || {}).v || {}), ...v }, at: todayISO(), src: x.source };
          Object.assign(INGREDIENTS[x.id], v); n++;
        }
        S.plan.days.forEach((_, i) => Planner.resolveDay(S.plan, i, S.profile));
        save(); toast(`${n} ürün güncellendi.`); openVerify();
        break;
      }
      case 'day-out': {
        const d = S.plan.days[di]; const all = d.meals.every((m) => m.eatenOut);
        d.meals.forEach((m) => { m.eatenOut = !all; if (!all) m.done = false; });
        markDayDone(di); save(); render();
        toast(all ? 'Planlı güne dönüldü.' : 'Gün dışarıda olarak işaretlendi; listeden düşüldü. Diğer günler hedefte kalır.');
        break;
      }
      case 'recipe': closeModal(); openRecipe(el.dataset.rid, di, slot); break;
      case 'meal-menu': openMealMenu(di, slot); break;
      case 'step-done': {
        const rid = el.dataset.rid, i = +el.dataset.i;
        const arr = ui.steps[rid] = ui.steps[rid] || [];
        const k = arr.indexOf(i); k >= 0 ? arr.splice(k, 1) : arr.push(i);
        const sc = document.querySelector('.sheet').scrollTop;
        openRecipe(rid, di, slot);
        document.querySelector('.sheet').scrollTop = sc;
        break;
      }
      case 'swap': {
        const ok = Planner.swapMeal(S.plan, di, slot, S.profile);
        closeModal();
        if (!ok) { toast('Diyetine uygun başka seçenek yok.'); break; }
        save(); render();
        toast(`Yeni öğün: ${Planner.recipe(S.plan.days[di].meals.find((x) => x.slot === slot).rid).name}`);
        break;
      }
      case 'out': {
        const m = S.plan.days[di].meals.find((x) => x.slot === slot);
        m.eatenOut = !m.eatenOut; if (m.eatenOut) m.done = false;
        markDayDone(di); save(); closeModal(); render();
        toast(m.eatenOut ? 'Dışarıda yendi; listeden düşüldü, diğer günler hedefte kalır.' : 'Planlı öğün geri geldi.');
        break;
      }
      case 'exclude': {
        const r = Planner.recipe(el.dataset.rid);
        if (!S.profile.excludedRecipes.includes(r.id)) S.profile.excludedRecipes.push(r.id);
        S.plan.days.forEach((d, i) => d.meals.slice().forEach((m) => { if (m.rid === r.id) Planner.swapMeal(S.plan, i, m.slot, S.profile); }));
        save(); closeModal(); render(); toast(`"${r.name}" artık önerilmeyecek.`);
        break;
      }
      case 'add-to-plan': {
        const d = +document.getElementById('add-day').value;
        const s = document.getElementById('add-slot').value;
        let m = S.plan.days[d].meals.find((x) => x.slot === s);
        if (!m) { m = { slot: s, scale: 1 }; S.plan.days[d].meals.push(m); }
        m.rid = el.dataset.rid; delete m.batch; m.done = false; m.eatenOut = false;
        Planner.resolveDay(S.plan, d, S.profile);
        save(); closeModal(); render(); toast(`${dayLabel(d)} ${SLOT[s].toLowerCase()} güncellendi.`);
        break;
      }
      case 'del-recipe': {
        const rid = el.dataset.rid;
        if (S.plan.days.some((d) => d.meals.some((m) => m.rid === rid))) { toast('Bu tarif planında var; önce o öğünü değiştir.'); break; }
        S.custom = S.custom.filter((r) => r.id !== rid); ui.aiResult = ui.aiResult.filter((x) => x !== rid);
        save(); closeModal(); render(); toast('Tarif silindi.');
        break;
      }
      // eksik malzemeler
      case 'missing': ui.miss = null; openMissing(el.dataset.rid, di, slot); break;
      case 'miss-toggle': { const s = ui.miss.sel; const i = s.indexOf(el.dataset.id); i >= 0 ? s.splice(i, 1) : s.push(el.dataset.id); openMissing(ui.miss.rid, ui.miss.di, ui.miss.slot); break; }
      case 'miss-all': ui.miss.sel = Object.keys(Planner.recipe(ui.miss.rid).ing); openMissing(ui.miss.rid, ui.miss.di, ui.miss.slot); break;
      case 'miss-none': ui.miss.sel = []; openMissing(ui.miss.rid, ui.miss.di, ui.miss.slot); break;
      case 'miss-list': {
        const items = missingItems(ui.miss.rid, ui.miss.di, ui.miss.slot).filter((x) => ui.miss.sel.includes(x.id));
        for (const x of items) S.extras[x.id] = (S.extras[x.id] || 0) + x.g;
        save(); closeModal(); render(); toast(`${items.length} eksik malzeme listene eklendi.`);
        break;
      }
      case 'miss-getir': sendToGetir(missingItems(ui.miss.rid, ui.miss.di, ui.miss.slot).filter((x) => ui.miss.sel.includes(x.id))); break;
      case 'getir-list': {
        const L = shopping();
        sendToGetir(L.items.filter((x) => !S.pantry[x.id] && !S.checked[x.id]).concat(L.extras.filter((x) => !S.checked['x_' + x.id])));
        break;
      }
      case 'getir-go': { const it = ui.gt || []; if (it.length) window.postMessage({ type: 'tabak-getir-job', items: getirItems(it) }, location.origin); window.open(getirUrl(it), '_blank'); closeModal(); break; }
      case 'dislike': ui.dl = null; openDislike(el.dataset.rid, di, slot); break;
      case 'dl-whole': { ui.dl.text = (document.getElementById('dl-text') || {}).value || ''; ui.dl.whole = !ui.dl.whole; openDislike(ui.dl.rid, ui.dl.di, ui.dl.slot); break; }
      case 'dl-toggle': { ui.dl.text = (document.getElementById('dl-text') || {}).value || ''; const s = ui.dl.sel; const i = s.indexOf(el.dataset.v); i >= 0 ? s.splice(i, 1) : s.push(el.dataset.v); openDislike(ui.dl.rid, ui.dl.di, ui.dl.slot); break; }
      case 'dl-apply': applyDislike(el.dataset.mode); break;
      case 'miss-tgo': {
        const items = missingItems(ui.miss.rid, ui.miss.di, ui.miss.slot).filter((x) => ui.miss.sel.includes(x.id));
        ui.tr = null; openTransfer(items); break;
      }
      case 'tgo-list': {
        const L = shopping();
        const items = L.items.filter((x) => !S.pantry[x.id] && !S.checked[x.id]).concat(L.extras.filter((x) => !S.checked['x_' + x.id]));
        if (!items.length) { toast('Listede alınacak ürün kalmadı.'); break; }
        ui.tr = null; openTransfer(items); break;
      }
      case 'tr-open': {
        const text = ui.tr.items.map((x) => `${searchName(x.id)} — ${x.packs} × ${x.packLabel}`).join('\n');
        const ok = await copy(text);
        toast(ok ? 'Liste kopyalandı. Trendyol Go açılıyor…' : 'Kopyalanamadı; ürünleri tek tek kopyalayabilirsin.');
        window.open(tgoAppUrl(), '_blank', 'noopener');
        break;
      }
      case 'tr-copy': { const ok = await copy(searchName(el.dataset.id)); toast(ok ? `"${searchName(el.dataset.id)}" kopyalandı` : 'Kopyalanamadı'); break; }
      case 'tr-done': {
        const d = ui.tr.done; const id = el.dataset.id; const i = d.indexOf(id);
        if (i >= 0) d.splice(i, 1); else { d.push(id); if (S.plan) { S.checked[S.extras[id] && !shopping().items.some((x) => x.id === id) ? 'x_' + id : id] = true; save(); } }
        const sc = document.querySelector('.sheet').scrollTop; openTransfer(ui.tr.items); document.querySelector('.sheet').scrollTop = sc; render();
        break;
      }
      // liste
      case 'list-check': { S.checked[el.dataset.id] = !S.checked[el.dataset.id]; save(); render(); break; }
      case 'list-reset': S.checked = {}; save(); render(); break;
      case 'pantry': { S.pantry[el.dataset.id] = !S.pantry[el.dataset.id]; if (!S.pantry[el.dataset.id]) delete S.pantry[el.dataset.id]; save(); render(); break; }
      case 'extra-del': delete S.extras[el.dataset.id]; save(); render(); break;
      case 'share-list': {
        const text = listText();
        if (navigator.share) navigator.share({ title: 'Alışveriş listesi', text }).catch(() => {});
        else toast((await copy(text)) ? 'Liste panoya kopyalandı.' : 'Kopyalanamadı.');
        break;
      }
      // tarifler & asistan
      case 'rec-tab': ui.recTab = el.dataset.t; render(); break;
      case 'ai-mode': ui.aiMode = el.dataset.m; render(); break;
      case 'ai-save-key': {
        S.ai.key = ((document.getElementById('ai-key') || {}).value || '').trim();
        save(); render(); toast(S.ai.key ? 'Gemini anahtarı kaydedildi.' : 'Anahtar kaldırıldı.');
        break;
      }
      case 'ai-gen': aiGenerate(); break;
      case 'chat-quick': chatSend(el.dataset.q); break;
      case 'chat-clear': S.chat = []; save(); render(); break;
      case 'prof-save': {
        const d = ui.pd;
        for (const fn of [fStore, fBudget, fBody, fGoal, fDay, fMeals, fKitchen]) { const err = validateDraft(d, fn); if (err) { toast(err); return; } }
        const k = document.getElementById('ai-key'); const mdl = document.getElementById('ai-model');
        if (k) S.ai.key = k.value.trim();
        if (mdl) S.ai.model = mdl.value.trim() || DEFAULT_MODEL;
        if (el.dataset.regen) doGenerate(JSON.parse(JSON.stringify(d)), 'plan');
        else { S.profile = JSON.parse(JSON.stringify(d)); save(); toast('Kaydedildi. Değişiklikler yeni haftada uygulanır.'); go('plan'); }
        break;
      }
      case 'reset-all':
        if (confirm('Profil, plan, tarifler ve anahtar dahil tüm Tabak verileri bu cihazdan silinsin mi?')) {
          localStorage.removeItem(LS); S = fresh(); Planner.setCustomRecipes([]); ui.ob = { step: 1, d: defaultProfile(), swipe: 0, hist: [] }; go('hosgeldin');
        }
        break;
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.dataset.a === 'chat-form') { e.preventDefault(); chatSend(document.getElementById('chat-in').value); }
  });

  function onField(e, commit) {
    const el = e.target;
    const k = el.dataset && el.dataset.f;
    if (!k) return;
    const d = draft();
    let v = el.value;
    if (el.dataset.type === 'num') v = v === '' ? '' : parseFloat(v);
    if (k === 'ct_kcal' || k === 'ct_protein') { d.customTargets = d.customTargets || {}; d.customTargets[k.slice(3)] = v; }
    else if (k === 'store') { if (v.trim()) d.store = v.trim(); else if (commit && !STORES.some((s) => s.id === d.store)) d.store = 'bim'; }
    else d[k] = v;
    if (k === 'budget') {
      const b = document.getElementById('budget-big'); if (b) b.textContent = tl(v || 0);
      const l = document.getElementById('budget-lvl'); if (l) l.textContent = budgetLevel(d);
    }
    if (commit && (el.tagName === 'SELECT' || k === 'targetWeight')) render();
  }
  document.addEventListener('input', (e) => onField(e, false));
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.f) onField(e, true); });
  // Yedekten geri yükleme
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'restore-file' || !e.target.files[0]) return;
    try {
      const j = JSON.parse(await e.target.files[0].text());
      const data = j && j.app === 'tabak' ? j.data : null;
      if (!data || !data.profile) throw new Error('Bu bir Tabak yedeği değil.');
      const n = Object.keys(data.weights || {}).length;
      if (!confirm(`Yedek (${(j.at || '').slice(0, 10)}, ${n} tartı) yüklensin mi? Bu tarayıcıdaki mevcut veriler yedektekilerle değiştirilecek.`)) return;
      const key = S.ai.key;
      localStorage.setItem(LS, JSON.stringify(Object.assign(fresh(), data, { ai: { key, model: (data.ai && data.ai.model) || S.ai.model } })));
      location.hash = '#/bugun'; location.reload();
    } catch (err) { toast('Yedek okunamadı: ' + err.message); }
    e.target.value = '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (route() === 'kurulum' && STEPS[ui.ob.step][2] === fSwipe && !$modal.innerHTML) { if (e.key === 'ArrowRight') swipe('yes'); if (e.key === 'ArrowLeft') swipe('no'); }
  });

  render();
})();
