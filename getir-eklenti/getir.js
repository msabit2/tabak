// Tabak → Getir Sepet
// Tabak'tan gelen malzeme listesini, kullanıcının zaten giriş yaptığı getir.com sekmesinde
// arar ve "+" butonuna basarak sepete ekler. Şifre, oturum anahtarı ya da ödeme bilgisiyle
// hiçbir işlem yapmaz; sipariş vermez. Siparişi kullanıcı kendisi tamamlar.
(() => {
  // Hem otomatik hem de simgeden elle enjekte edilebilir; iki kez çalışmasın.
  if (window.__tabakGetir) { try { window.__tabakGetir(); } catch {} return; }
  const KEY = 'tabakGetirJob';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const low = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
  const fmtG = (g) => (g >= 1000 ? (g / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' kg' : Math.round(g) + ' g');
  let running = false, stopFlag = false;
  // Hazır atıştırmalık/hazır yemekler bir malzemenin yerine geçmez
  const JUNK = /cips|noodle|kraker|bisküvi|gofret|çorba|hazır yemek|mama|şeker(?!siz)|sakız|nugget|şinitzel|schnitzel|döner|salam|sucuk|sosis|köfte|çıtır|kebap|tenders|füme|ısıt|jambon|kavurma|pişmiş|tütsü|pane\b|içecek|nektar|limonata|aromalı|sirke|\bkek\b|kekler|lokmalık|püre|reçel|marmelat|smoothie|\btopu\b|ikilisi|patlağı|patlaklı|\bbar\b|kraker|gofret|cin portakal/;

  // ---------- İş kaydı ----------
  function decode(hash) {
    const raw = hash.replace(/^#tabak=/, '');
    const json = decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))));
    return JSON.parse(json);
  }
  const loadJob = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
  const saveJob = (j) => sessionStorage.setItem(KEY, JSON.stringify(j));

  // ---------- Panel ----------
  let panel;
  function ensurePanel() {
    if (panel) return panel;
    panel = document.createElement('div');
    panel.id = 'tabak-getir-panel';
    panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;width:340px;max-width:calc(100vw - 24px);max-height:70vh;overflow:auto;background:#fff;color:#1c1f1a;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.25);font:14px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;padding:14px;';
    document.body.appendChild(panel);
    panel.addEventListener('click', onPanelClick);
    return panel;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON = { bekliyor: '⏳', araniyor: '🔎', eklendi: '✅', zaten: '✅', bulunamadi: '⚠️', hata: '⚠️' };

  function renderPanel() {
    const job = loadJob();
    if (!job) { if (panel) panel.remove(); panel = null; return; }
    ensurePanel();
    const done = job.items.filter((x) => x.status === 'eklendi' || x.status === 'zaten').length;
    const fail = job.items.filter((x) => x.status === 'bulunamadi' || x.status === 'hata').length;
    const finished = job.items.every((x) => x.status !== 'bekliyor' && x.status !== 'araniyor');
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
        <b style="font-size:15px">🍽 Tabak → Getir sepeti</b>
        <button data-t="close" style="border:0;background:#f1efe7;border-radius:10px;width:28px;height:28px;cursor:pointer">✕</button>
      </div>
      <div style="font-size:12px;color:#6b7064;margin-bottom:10px">${finished ? `${done} ürün sepette${fail ? `, ${fail} ürün bulunamadı` : ''}. Siparişi sen tamamlayacaksın; Tabak sipariş vermez.` : running ? 'Ürünler aranıp sepete ekleniyor… Bu sekmede kal.' : `${job.items.length} malzeme sepete eklenecek. Sipariş verilmez.`}</div>
      ${job.items.map((x) => `
        <div style="display:flex;gap:8px;padding:7px 0;border-top:1px solid #eee">
          <span>${ICON[x.status] || '•'}</span>
          <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(x.name)} <span style="color:#6b7064;font-weight:400">· ${fmtG(x.g)}</span></div>
          ${x.picked ? `<div style="font-size:12px;color:#15803d">${esc(x.picked)}</div>` : ''}
          ${x.note ? `<div style="font-size:12px;color:#b45309">${esc(x.note)}</div>` : ''}</div>
        </div>`).join('')}
      <div style="display:flex;gap:8px;margin-top:12px">
        ${finished && fail ? `<button data-t="retry" style="flex:1;border:1px solid #5d3ebc;border-radius:12px;padding:11px;background:#fff;color:#5d3ebc;font-weight:700;cursor:pointer">Bulunamayanları tekrar dene</button>` : ''}
        ${finished ? `<button data-t="cart" style="flex:1;border:0;border-radius:12px;padding:11px;background:#5d3ebc;color:#fff;font-weight:700;cursor:pointer">Sepete git</button>`
          : running ? `<button data-t="stop" style="flex:1;border:1px solid #ddd;border-radius:12px;padding:11px;background:#fff;font-weight:700;cursor:pointer">Durdur</button>`
          : `<button data-t="start" style="flex:1;border:0;border-radius:12px;padding:11px;background:#5d3ebc;color:#fff;font-weight:700;cursor:pointer">Sepete eklemeye başla</button>`}
      </div>`;
  }

  function onPanelClick(e) {
    const t = e.target.closest('[data-t]');
    if (!t) return;
    const a = t.dataset.t;
    if (a === 'close') { stopFlag = true; sessionStorage.removeItem(KEY); renderPanel(); }
    if (a === 'stop') { stopFlag = true; }
    if (a === 'start') run();
    if (a === 'retry') {
      const job = loadJob();
      if (job) { for (const x of job.items) if (x.status === 'bulunamadi' || x.status === 'hata') { x.status = 'bekliyor'; x.note = ''; } saveJob(job); run(); }
    }
    if (a === 'cart') {
      const b = [...document.querySelectorAll('button')].find((x) => /sepete git/i.test(x.textContent));
      if (b) b.click(); else location.href = '/sepet/';
    }
  }

  // ---------- Getir sayfasıyla etkileşim ----------
  async function waitFor(fn, ms = 5000, step = 200) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await wait(step); }
    return null;
  }

  async function openSearch() {
    let inp = document.querySelector('input[placeholder="Ürün ara"]');
    if (inp) return inp;
    const btn = document.querySelector('button[aria-label="search"]');
    if (!btn) return null;
    btn.click();
    return waitFor(() => document.querySelector('input[placeholder="Ürün ara"]'), 4000);
  }

  function setValue(inp, v) {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    inp.focus();
    set.call(inp, v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function rows() {
    const all = [];
    for (const b of document.querySelectorAll('[data-testid="increase-button"], [data-testid="decrease-button"]')) {
      let r = b;
      for (let i = 0; i < 8 && r; i++) { r = r.parentElement; if (r && r.querySelector('[data-testid="title"]')) break; }
      if (r && !all.includes(r)) all.push(r);
    }
    // Arama sonuçları <article> dışında listelenir; arka plandaki kategori kartlarını ayıkla
    const search = all.filter((r) => !r.closest('article'));
    return search.map((r) => ({
      el: r,
      title: (r.querySelector('[data-testid="title"]') || {}).textContent || '',
      text: r.innerText || '',
    }));
  }

  function parseSize(text, unitG) {
    const t = low(text).replace(',', '.');
    const unit = (u) => (u === 'kg' || u === 'l' || u === 'lt' ? 1000 : 1);
    let m = t.match(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|gr|g|lt|l|ml)\b/);
    if (m) return +m[1] * +m[2] * unit(m[3]);
    m = t.match(/(\d+(?:\.\d+)?)\s*(kg|gr|g|lt|l|ml)\b/);
    if (m) return +m[1] * unit(m[2]);
    m = t.match(/(\d+)\s*(?:'?\s*l[ıiuü]|adet)/);
    if (m && unitG) return +m[1] * unitG;
    return null;
  }

  function parsePrice(text) {
    const ps = [...String(text).matchAll(/([\d.]+,\d{2})\s*TL(?!\s*\/)/g)].map((m) => parseFloat(m[1].replace(/\./g, '').replace(',', '.')));
    return ps.length ? Math.min(...ps) : null;
  }

  function choose(item, list) {
    const must = item.must ? new RegExp(item.must) : null;
    const not = item.not ? new RegExp(item.not) : null;
    const first = low(item.q).split(' ')[0];
    // "elma" kelimesi tek başına geçsin ("elmalı", "portakallı" değil)
    const L = 'a-zçğıöşüâî0-9';
    const whole = new RegExp(`(^|[^${L}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^${L}]|$)`);
    let cands = list.map((r) => {
      const name = low(r.title);
      if (must && !must.test(name)) return null;
      if (not && not.test(name)) return null;
      if (JUNK.test(name) && !JUNK.test(low(item.name))) return null;
      const size = parseSize(r.text.replace(r.title, ''), item.unitG) || parseSize(r.text, item.unitG);
      const price = parsePrice(r.text) || 0;
      const qty = size ? Math.max(1, Math.min(6, Math.ceil(item.g / size - 0.08))) : Math.max(1, item.packs || 1);
      // Fazla almak (paketten artan) küçük bir ceza; yetmeyecek kadar az almak olmaz (qty yukarı yuvarlanır)
      const over = size ? Math.max(0, qty * size - item.g) / Math.max(item.g, 1) : 1;
      const waste = Math.min(0.6, 0.15 * over);
      return { r, name, size, price, qty, waste, cost: price * qty, starts: name.startsWith(first), whole: whole.test(name), paket: /\bpaket\b|\bkg\b|demet|adet/.test(name) || /paket/.test(name) };
    }).filter(Boolean);
    if (cands.some((c) => c.whole)) cands = cands.filter((c) => c.whole);
    if (!cands.length) return [];
    const minCost = Math.min(...cands.map((c) => c.cost || Infinity)) || 1;
    for (const c of cands) c.score = c.waste + 0.5 * Math.min(2, (c.cost || minCost) / minCost - 1) - (c.starts ? 0.25 : 0) - (c.paket ? 0.35 : 0);
    return cands.sort((a, b) => a.score - b.score);
  }

  const countOf = (el) => parseInt((el.querySelector('[data-testid="product-count"]') || {}).textContent, 10) || 0;

  // Getir aramada o an satışta olmayan ürünleri de gösterir; "+" basınca sepete girmezler.
  // Bu yüzden eklenemeyen ürünü atlayıp sıradaki en uygun adayı deneriz.
  async function tryAdd(item, pick) {
    const title = pick.r.title, size = pick.size;
    const findRow = () => rows().find((r) => r.title === title && (!size || parseSize(r.text.replace(r.title, ''), item.unitG) === size || parseSize(r.text, item.unitG) === size));
    let row = findRow();
    const already = row ? countOf(row.el) : 0;
    if (already >= pick.qty) return already;
    for (let i = already; i < pick.qty; i++) {
      if (stopFlag) break;
      row = findRow();
      const plus = row && row.el.querySelector('[data-testid="increase-button"]');
      if (!plus) break;
      plus.click();
      const ok = await waitFor(() => { const r2 = findRow(); return r2 && countOf(r2.el) > i; }, 3500, 200);
      if (!ok) break;
      await wait(350);
    }
    const final = findRow();
    return final ? countOf(final.el) : 0;
  }

  async function addItem(item) {
    const inp = await openSearch();
    if (!inp) throw new Error('Arama açılamadı. Getir\'e giriş yapıp teslimat adresini seçtiğinden emin ol.');
    const must = item.must ? new RegExp(item.must) : null;
    const first = low(item.q).split(' ')[0].slice(0, 4);
    const hit = () => rows().some((r) => low(r.title).includes(first) || (must && must.test(low(r.title))));
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok && !stopFlag; attempt++) {
      setValue(inp, '');
      await wait(400 + attempt * 600);
      setValue(inp, item.q);
      // Arama listesi (arka plandaki kategori kartları değil) bu aramayla dolana kadar bekle
      ok = !!(await waitFor(hit, 9000, 250));
    }
    if (!ok) return { status: 'bulunamadi', note: `"${item.q}" araması sonuç getirmedi (Getir yavaş olabilir, panelden tekrar dene)` };
    let prev = '', same = 0;
    await waitFor(() => {
      const sig = rows().map((r) => r.title).join('|');
      same = sig === prev ? same + 1 : 0; prev = sig;
      return same >= 3; // ~1,2 sn boyunca değişmedi
    }, 8000, 400);
    const cands = choose(item, rows());
    if (!cands.length) return { status: 'bulunamadi', note: `"${item.q}" aramasında uygun ürün bulunamadı` };
    const skipped = [];
    for (const pick of cands.slice(0, 4)) {
      if (stopFlag) break;
      const n = await tryAdd(item, pick);
      const desc = `${pick.r.title.trim()}${pick.size ? ' · ' + fmtG(pick.size) : ''} × ${n}`;
      if (n > 0) return { status: 'eklendi', picked: desc, note: skipped.length ? `Stokta olmayan atlandı: ${skipped.join(', ')}` : '' };
      skipped.push(pick.r.title.trim());
      await wait(600);
    }
    return { status: 'bulunamadi', note: `Uygun ürünler şu an satışta değil (${skipped.join(', ')})` };
  }

  async function run() {
    if (running) return;
    const job = loadJob();
    if (!job) return;
    if (!document.querySelector('button[aria-label="search"], input[placeholder="Ürün ara"]')) {
      alert('Önce Getir\'e giriş yap ve teslimat adresini seç, sonra "Sepete eklemeye başla"ya bas.');
      return;
    }
    running = true; stopFlag = false; renderPanel();
    for (const item of job.items) {
      if (stopFlag) break;
      if (item.status !== 'bekliyor') continue;
      item.status = 'araniyor'; saveJob(job); renderPanel();
      try { Object.assign(item, await addItem(item)); }
      catch (e) { item.status = 'hata'; item.note = e.message; }
      saveJob(job); renderPanel();
    }
    if (stopFlag) for (const it of job.items) if (it.status === 'araniyor') it.status = 'bekliyor';
    const inp = document.querySelector('input[placeholder="Ürün ara"]');
    if (inp) setValue(inp, '');
    saveJob(job);
    running = false; renderPanel();
  }

  // ---------- Başlangıç ----------
  // Liste iki yoldan gelir: (1) eklentinin deposu (Tabak sayfası tabak.js üzerinden yazar),
  // (2) yedek olarak adresin sonundaki #tabak= kısmı. Sayfa yüklenmeden okunur ki
  // Getir'in yönlendirmeleri listeyi kaybettirmesin.
  const fresh = (j) => j && Array.isArray(j.items) && j.items.length && Date.now() - j.createdAt < 6 * 3600e3;
  const show = () => (document.body ? renderPanel() : setTimeout(show, 150));
  const clearStored = () => { try { chrome.storage.local.remove('tabakJob'); } catch {} };
  const adopt = (items) => saveJob({ createdAt: Date.now(), items: items.map((x) => ({ ...x, status: 'bekliyor' })) });

  if (location.hash.startsWith('#tabak=')) {
    try { adopt(decode(location.hash).items); clearStored(); } catch (e) { console.warn('Tabak listesi okunamadı', e); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (loadJob()) show();
  else {
    try {
      chrome.storage.local.get('tabakJob', ({ tabakJob }) => {
        if (fresh(tabakJob) && !loadJob()) { adopt(tabakJob.items); clearStored(); show(); }
      });
    } catch {}
  }
  // Simgeden tekrar çağrılırsa: depodaki listeyi al ve paneli göster
  window.__tabakGetir = () => {
    try {
      chrome.storage.local.get('tabakJob', ({ tabakJob }) => {
        if (fresh(tabakJob) && !running) { adopt(tabakJob.items); clearStored(); }
        show();
      });
    } catch { show(); }
  };
  // Tabak'tan bu sekme açıkken yeni liste gelirse
  try {
    chrome.storage.onChanged.addListener((ch, area) => {
      const j = area === 'local' && ch.tabakJob && ch.tabakJob.newValue;
      if (fresh(j) && !running) { adopt(j.items); clearStored(); show(); }
    });
  } catch {}
})();
