// Tabak — hareket programı, günlük saat akışı ve kilo trendi (yerel hesap)
//
// Kaynaklar (sayılar buradan):
// • Enerji harcaması: Compendium of Physical Activities (2024). kcal = MET × kg × saat.
//   Hedef kaloriye yalnızca net ek harcama eklenir: (MET − 1) × kg × saat (dinlenme metabolizması zaten BMR'de).
//   Tempolu yürüyüş ~5,5 km/s = 4,3 MET · vücut ağırlığıyla kuvvet/kalistenik (orta) = 3,8 MET.
// • Haftalık hedef: DSÖ 2020: haftada ≥150 dk orta yoğunlukta aktivite + ≥2 gün kuvvet antrenmanı.
// • Kilo alırken fazlanın kasa gitmesi için kuvvet antrenmanı şarttır; aşamalı yüklenme (tekrar → zorluk) uygulanır.

const EXERCISES = {
  squat: {
    name: 'Squat', muscle: 'Bacak & kalça',
    how: ['Ayaklar omuz genişliğinde, parmak uçları hafif dışa dönük.', 'Kalçayı geriye iterek sandalyeye oturur gibi inin; dizler parmak uçlarıyla aynı yöne baksın.', 'Uyluklar yere paralel olana (ya da rahatça inebildiğin yere) kadar inin, topuklarla itip kalkın.'],
    cue: 'Sırt dik, topuklar yerde, dizler içe kaçmasın.',
    levels: [
      { n: 'Sandalyeye otur-kalk', r: '10-15' },
      { n: 'Vücut ağırlığıyla squat', r: '12-20' },
      { n: 'Sırt çantalı squat (5-10 kg kitap/su şişesi)', r: '10-15' },
      { n: 'Dambılla goblet squat', r: '8-12', gear: 'dambil' },
    ],
  },
  sinav: {
    name: 'Şınav', muscle: 'Göğüs, omuz, arka kol',
    how: ['Eller omuz genişliğinden biraz açık, vücut başından topuğuna düz bir çizgi.', 'Dirsekler gövdeyle ~45° açı yaparak göğüs yere/yüzeye yaklaşana kadar inin.', 'Avuçlarla iterek yukarı çıkın; kalça sarkmasın.'],
    cue: 'Karın ve kalça sıkı, boyun nötr.',
    levels: [
      { n: 'Duvar şınavı', r: '10-15' },
      { n: 'Tezgaha/masaya eğimli şınav', r: '8-15' },
      { n: 'Dizden şınav', r: '8-15' },
      { n: 'Tam şınav', r: '6-12' },
      { n: 'Ayaklar sandalyede şınav', r: '6-12' },
    ],
  },
  row: {
    name: 'Kürek (sırt)', muscle: 'Sırt, arka omuz, ön kol',
    how: ['Dizler hafif bükük, kalçadan öne eğilin (gövde ~45°), sırt düz.', 'Ağırlığı (sırt çantası/dambıl) göbeğe doğru, dirsekleri gövdeye yakın çekin.', 'Kürek kemiklerini sıkıp 1 sn tutun, kontrollü indirin.'],
    cue: 'Bel yuvarlanmasın; omuzları kulaklardan uzak tutun.',
    levels: [
      { n: 'Yüzüstü Y-T kol kaldırma', r: '10-12' },
      { n: 'Sırt çantasıyla eğilerek kürek (5-10 kg)', r: '10-15' },
      { n: 'Dambıl tek kol kürek', r: '8-12', gear: 'dambil' },
      { n: 'Barfiks barında negatif barfiks', r: '4-6', gear: 'barfiks' },
    ],
  },
  lunge: {
    name: 'Geri hamle (lunge)', muscle: 'Bacak & kalça',
    how: ['Dik durun, bir ayağınızla geriye büyük bir adım atın.', 'Arka diz yere yaklaşana kadar inin; öndeki diz bileğin üstünde kalsın.', 'Öndeki topukla iterek başlangıca dönün. Her bacak ayrı sayılır.'],
    cue: 'Gövde dik, adım yeterince uzun.',
    levels: [
      { n: 'Sandalyeye tutunarak geri hamle', r: '6-10 / bacak' },
      { n: 'Geri hamle', r: '8-12 / bacak' },
      { n: 'Bulgar split squat (arka ayak kanepede)', r: '6-10 / bacak' },
      { n: 'Sırt çantalı Bulgar split squat', r: '8-12 / bacak' },
    ],
  },
  pike: {
    name: 'Omuz press', muscle: 'Omuz, arka kol',
    how: ['Şınav pozisyonundan kalçayı yukarı kaldırıp ters V şekli alın.', 'Dirsekleri bükerek başınızı ellerinizin arasına doğru indirin.', 'İterek yukarı dönün.'],
    cue: 'Ağırlık omuzlarda; boynu zorlamayın.',
    levels: [
      { n: 'Eller sandalyede pike şınav', r: '6-10' },
      { n: 'Pike şınav', r: '6-10' },
      { n: 'Ayaklar sandalyede pike şınav', r: '5-8' },
      { n: 'Dambılla ayakta omuz press', r: '8-12', gear: 'dambil' },
    ],
  },
  kopru: {
    name: 'Kalça köprüsü', muscle: 'Kalça, arka bacak',
    how: ['Sırtüstü yatın, dizler bükük, ayaklar kalça genişliğinde.', 'Topuklarla iterek kalçayı omuz-diz çizgisine kadar kaldırın.', 'Üstte kalçayı 1-2 sn sıkın, yavaşça indirin.'],
    cue: 'Beli değil kalçayı çalıştırın.',
    levels: [
      { n: 'Kalça köprüsü', r: '12-20' },
      { n: 'Tek bacak kalça köprüsü', r: '8-12 / bacak' },
      { n: 'Omuzlar kanepede hip thrust', r: '10-15' },
    ],
  },
  plank: {
    name: 'Plank', muscle: 'Karın & gövde',
    how: ['Dirsekler omuzların altında, vücut düz bir çizgi.', 'Karnı ve kalçayı sıkıp nefes alarak süreyi tutun.'],
    cue: 'Kalça ne sarksın ne kalksın.',
    levels: [
      { n: 'Dizden plank', r: '20-30 sn' },
      { n: 'Plank', r: '20-45 sn' },
      { n: 'Omuz dokunuşlu plank', r: '10-16' },
    ],
  },
  deadbug: {
    name: 'Dead bug', muscle: 'Karın (derin)',
    how: ['Sırtüstü yatın, kollar tavana, dizler 90° havada.', 'Belinizi yere bastırırken karşı kol ve bacağı yavaşça uzatın.', 'Geri getirip diğer tarafa geçin.'],
    cue: 'Bel yerden kalkmasın, yavaş yapın.',
    levels: [{ n: 'Dead bug', r: '8-12 / taraf' }],
  },
};

const WORKOUTS = {
  A: { name: 'Kuvvet A — tüm vücut', ex: ['squat', 'sinav', 'row', 'kopru', 'plank'] },
  B: { name: 'Kuvvet B — tüm vücut', ex: ['lunge', 'pike', 'row', 'sinav', 'deadbug'] },
};
const WARMUP = ['2 dk yerinde tempolu yürüyüş', '10 kol çevirme (öne + geriye)', '10 kalça çevirme', '10 vücut ağırlığıyla yarım squat'];
const COOLDOWN = ['Göğüs esnetme (kapı kenarı) 30 sn', 'Arka bacak esnetme 30 sn / bacak', 'Kalça (güvercin) esnetme 30 sn / taraf'];

const MET = { guc: 3.8, yuruyus: 4.3, mobilite: 2.3 };

const Fitness = (() => {
  const DEFAULT_TRAIN = [1, 3, 5]; // Pzt, Çar, Cum
  const toMin = (hhmm) => { const [h, m] = String(hhmm || '00:00').split(':').map(Number); return h * 60 + (m || 0); };
  const hhmm = (min) => { const x = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const weeksSince = (startISO, date) => {
    if (!startISO) return 0;
    const [y, m, d] = startISO.split('-').map(Number);
    return Math.max(0, Math.floor((date - new Date(y, m - 1, d)) / (7 * 864e5)));
  };

  // Programın kaçıncı haftası olduğuna göre yürüyüş süresi ve set sayısı artar
  function walkMinutes(pr, week) { return Math.min(pr.walkMax || 45, (pr.walkMin || 25) + 5 * Math.floor(week / 2)); }
  function setsFor(week) { return week < 2 ? 2 : 3; }

  // Bir tarih için hareket seansı
  function session(pr, date, startISO) {
    const dow = date.getDay();
    const train = pr.trainDays && pr.trainDays.length ? pr.trainDays : DEFAULT_TRAIN;
    const week = weeksSince(startISO, date);
    const walk = walkMinutes(pr, week);
    if (pr.exercise === false) return { type: 'yok' };
    if (train.includes(dow)) {
      const idx = train.slice().sort().indexOf(dow);
      const tpl = (week * train.length + idx) % 2 === 0 ? 'A' : 'B';
      return { type: 'guc', tpl, week, sets: setsFor(week), minutes: 35, walk: 10 };
    }
    if (dow === (pr.longWalkDay ?? 6)) return { type: 'yuruyus', minutes: Math.round(walk * 1.4), long: true, week };
    if (dow === (pr.restDay ?? 0)) return { type: 'mobilite', minutes: 12, walk: 20, week };
    return { type: 'yuruyus', minutes: walk, week };
  }

  const net = (met, kg, min) => Math.max(0, (met - 1) * kg * (min / 60));
  const gross = (met, kg, min) => met * kg * (min / 60);
  function sessionKcal(s, kg) {
    if (!s || s.type === 'yok') return { net: 0, gross: 0 };
    let n = 0, g = 0;
    if (s.type === 'guc') { n += net(MET.guc, kg, s.minutes); g += gross(MET.guc, kg, s.minutes); }
    if (s.type === 'mobilite') { n += net(MET.mobilite, kg, s.minutes); g += gross(MET.mobilite, kg, s.minutes); }
    const wm = s.type === 'yuruyus' ? s.minutes : s.walk || 0;
    n += net(MET.yuruyus, kg, wm); g += gross(MET.yuruyus, kg, wm);
    return { net: Math.round(n), gross: Math.round(g) };
  }
  // Ortalama günlük net ek harcama (hedef kaloriye eklenir)
  function dailyNet(pr, startISO) {
    if (pr.exercise === false) return 0;
    const base = new Date(); base.setHours(12, 0, 0, 0);
    let t = 0;
    for (let i = 0; i < 7; i++) { const d = new Date(base); d.setDate(d.getDate() + i); t += sessionKcal(session(pr, d, startISO || null), pr.weight).net; }
    return Math.round(t / 7);
  }
  function weeklyMinutes(pr) {
    const base = new Date(); let mod = 0, str = 0;
    for (let i = 0; i < 7; i++) { const d = new Date(base); d.setDate(d.getDate() + i); const s = session(pr, d, null); if (s.type === 'guc') { str++; mod += s.walk || 0; } else if (s.type === 'yuruyus') mod += s.minutes; else if (s.type === 'mobilite') mod += s.walk || 0; }
    return { mod, str };
  }

  // Kullanıcı seviyesine ve ekipmanına göre egzersiz varyasyonu
  function variant(exId, level, gear) {
    const ex = EXERCISES[exId];
    const avail = ex.levels.map((l, i) => ({ ...l, i })).filter((l) => !l.gear || (gear || []).includes(l.gear));
    const lv = Math.max(0, Math.min(avail.length - 1, level ?? defaultLevel(exId)));
    return { ...avail[lv], idx: lv, max: avail.length - 1 };
  }
  function defaultLevel(exId) { return { sinav: 1, squat: 1, lunge: 1, row: 1, pike: 0, kopru: 0, plank: 1, deadbug: 0 }[exId] ?? 0; }

  // ---------- Günün saat akışı ----------
  // Uyanış–uyku aralığına göre orantılı yerleşim (09:00–00:00 için verilen saatler referanstır)
  function timeline(pr, slots, sess) {
    const w = toMin(pr.wake || '09:00');
    let sl = toMin(pr.sleep || '00:00'); if (sl <= w) sl += 1440;
    const span = sl - w; const k = span / 900;
    const at = (refMin) => w + refMin * k;
    const items = [];
    items.push({ key: 'uyan', t: w, ic: '⏰', title: 'Uyan', sub: '1 büyük bardak su · tuvaletten sonra, kahvaltıdan önce tartıl' });
    const meal = { breakfast: 30, ara1: 210, lunch: 300, ara2: 540, dinner: 660, gece: 810 };
    for (const s of ['breakfast', 'ara1', 'lunch', 'ara2', 'dinner', 'gece']) if (slots.includes(s)) items.push({ key: s, t: at(meal[s]), slot: s });
    if (sess && sess.type !== 'yok') {
      if (sess.type === 'guc') items.push({ key: 'hareket', t: at(470), ic: '🏋️', title: WORKOUTS[sess.tpl].name, sub: `${sess.minutes} dk evde · ardından ${sess.walk} dk hafif yürüyüş` });
      else if (sess.type === 'yuruyus') items.push({ key: 'hareket', t: at(470), ic: '🚶', title: sess.long ? 'Uzun yürüyüş' : 'Tempolu yürüyüş', sub: `${sess.minutes} dk · konuşabileceğin ama şarkı söyleyemeyeceğin tempo (~5,5 km/s)` });
      else if (sess.type === 'mobilite') items.push({ key: 'hareket', t: at(470), ic: '🧘', title: 'Dinlenme günü: esneme + hafif yürüyüş', sub: `${sess.minutes} dk esneme · ${sess.walk} dk yürüyüş` });
    }
    items.push({ key: 'hazirlik', t: sl - 75, ic: '🥣', title: 'Yarına hazırlık', sub: 'Kahvaltılığı ve öğle yemeğini kaba koy, su şişeni doldur' });
    items.push({ key: 'ekran', t: sl - 45, ic: '📵', title: 'Ekranları kıs', sub: 'Uyku kalitesi kas gelişimi ve iştah için önemli' });
    items.push({ key: 'uyku', t: sl, ic: '😴', title: 'Uyku', sub: `${Math.round(((w + 1440 - (sl % 1440)) % 1440) / 60)} saat uyku · her gün aynı saatte` });
    return items.sort((a, b) => a.t - b.t).map((x) => ({ ...x, hhmm: hhmm(x.t) }));
  }

  return { session, sessionKcal, dailyNet, weeklyMinutes, variant, defaultLevel, timeline, toMin, hhmm, weeksSince };
})();

// ---------- Kilo trendi ----------
const Progress = (() => {
  const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const entries = (W) => Object.entries(W || {}).map(([d, kg]) => ({ d, t: parse(d).getTime(), kg: +kg })).filter((x) => x.kg > 0).sort((a, b) => a.t - b.t);

  // 7 günlük ortalama (günlük dalgalanmalar — su, tuz, sindirim — 1-2 kg olabilir; trend bakılır)
  function trendAt(W, dateISO) {
    const end = parse(dateISO).getTime();
    const xs = entries(W).filter((e) => e.t <= end && e.t > end - 7 * 864e5);
    if (!xs.length) return null;
    return xs.reduce((a, e) => a + e.kg, 0) / xs.length;
  }
  function latest(W) { const xs = entries(W); return xs.length ? xs[xs.length - 1] : null; }
  function current(W, fallback) {
    const l = latest(W); if (!l) return fallback;
    return trendAt(W, l.d) ?? l.kg;
  }
  // Haftalık değişim: son 21 günün doğrusal regresyonu (en az 5 tartı, ≥ 9 gün aralık)
  function weeklyRate(W) {
    const xs = entries(W);
    if (!xs.length) return null;
    const last = xs[xs.length - 1].t;
    const ys = xs.filter((e) => e.t >= last - 21 * 864e5);
    if (ys.length < 5 || (ys[ys.length - 1].t - ys[0].t) < 9 * 864e5) return null;
    const n = ys.length; const mx = ys.reduce((a, e) => a + e.t, 0) / n; const my = ys.reduce((a, e) => a + e.kg, 0) / n;
    let num = 0, den = 0; for (const e of ys) { num += (e.t - mx) * (e.kg - my); den += (e.t - mx) ** 2; }
    return den ? (num / den) * 7 * 864e5 : null;
  }
  return { entries, trendAt, latest, current, weeklyRate, isoOf };
})();
