// Tabak — planlama motoru (tamamen yerel, deterministik hesap)

const Planner = (() => {
  let customRecipes = [];

  const setCustomRecipes = (list) => { customRecipes = list || []; };
  const allRecipes = () => RECIPES.concat(customRecipes);
  const recipe = (id) => allRecipes().find((r) => r.id === id);
  const store = (id) => STORES.find((s) => s.id === id) || { id: 'ozel', name: id || 'Market', mult: 1 };

  // ---------- Öğünler ----------
  // Günün akışı: kahvaltı → kuşluk ara öğünü → öğle → ikindi ara öğünü (antrenman sonrası) → akşam → gece ara öğünü
  const SLOTS = ['breakfast', 'ara1', 'lunch', 'ara2', 'dinner', 'gece'];
  const BASE_SHARE = { breakfast: 0.22, ara1: 0.09, lunch: 0.26, ara2: 0.11, dinner: 0.24, gece: 0.08 };
  const typeOf = (slot) => (slot === 'breakfast' ? 'breakfast' : slot === 'lunch' || slot === 'dinner' ? 'main' : 'snack');
  const isSnackSlot = (slot) => typeOf(slot) === 'snack';
  function slotOn(pr, s) {
    const m = pr.meals || {};
    if (m[s] !== undefined) return m[s] !== false;
    if (s === 'ara2') return pr.snacks !== false; // eski profiller: tek protein ara öğünü
    if (s === 'ara1' || s === 'gece') return pr.goal === 'al' || pr.goal === 'kas';
    return true;
  }
  const enabledSlots = (pr) => SLOTS.filter((s) => slotOn(pr, s));
  function shares(pr) {
    const sl = enabledSlots(pr);
    const sum = sl.reduce((a, s) => a + BASE_SHARE[s], 0) || 1;
    const o = {};
    for (const s of sl) o[s] = BASE_SHARE[s] / sum;
    return o;
  }

  // ---------- Besin hesabı ----------
  function macros(r, scale = 1) {
    const t = { kcal: 0, p: 0, c: 0, f: 0, g: 0 };
    if (!r) return t;
    for (const [id, grams] of Object.entries(r.ing)) {
      const i = INGREDIENTS[id];
      if (!i) continue;
      const g = grams * scale;
      t.kcal += (g * i.kcal) / 100;
      t.p += (g * i.p) / 100;
      t.c += (g * i.c) / 100;
      t.f += (g * i.f) / 100;
      t.g += g;
    }
    return t;
  }
  // Öğün = ana tarif × porsiyon + (varsa) yanındaki salata
  function mealMacros(m) {
    const t = macros(recipe(m.rid), m.scale);
    if (m.side) { const s = macros(recipe(m.side), 1); t.kcal += s.kcal; t.p += s.p; t.c += s.c; t.f += s.f; t.g += s.g; }
    return t;
  }

  function mathSheet(r, scale = 1) {
    return Object.entries(r.ing).map(([id, grams]) => {
      const i = INGREDIENTS[id];
      const g = grams * scale;
      return {
        id, name: i.name, g,
        per100: { kcal: i.kcal, p: i.p, c: i.c, f: i.f },
        kcal: (g * i.kcal) / 100, p: (g * i.p) / 100, c: (g * i.c) / 100, f: (g * i.f) / 100,
      };
    });
  }

  // ---------- Hedefler ----------
  function activityFactor(w) {
    if (w <= 0) return 1.2;
    if (w <= 2) return 1.375;
    if (w <= 5) return 1.55;
    return 1.725;
  }
  const JOB = { masa: { f: 1.2, n: 'masa başı / evden çalışma' }, ayakta: { f: 1.375, n: 'gün içinde ayakta, hareketli' }, aktif: { f: 1.55, n: 'bedenen çalışan' } };
  const PROTEIN_GKG = { al: 1.8, kas: 2.0, ver: 2.0, koru: 1.6 };
  const GOAL_NAME = { al: 'Kilo almak', ver: 'Kilo vermek', koru: 'Kiloyu korumak', kas: 'Kas kazanmak' };
  const KCAL_PER_KG = 7000; // 1 kg vücut ağırlığı değişimi için yaklaşık enerji (yağ+kas karışık doku, yuvarlanmış)

  function defaultRate(pr) {
    if (pr.goal === 'al') return Math.min(0.5, Math.max(0.25, Math.round(pr.weight * 0.005 * 20) / 20));
    if (pr.goal === 'ver') return Math.min(0.75, Math.max(0.25, Math.round(pr.weight * 0.0075 * 20) / 20));
    return 0;
  }

  function targets(pr) {
    const sexAdj = pr.sex === 'kadin' ? -161 : 5;
    const bmr = 10 * pr.weight + 6.25 * pr.height - 5 * pr.age + sexAdj;
    const steps = [`Bazal metabolizma (Mifflin–St Jeor): 10×${pr.weight} + 6,25×${pr.height} − 5×${pr.age} ${sexAdj >= 0 ? '+ 5' : '− 161'} = ${Math.round(bmr)} kcal`];
    let tdee, exercise = 0;
    if (pr.job && JOB[pr.job]) {
      const j = JOB[pr.job];
      exercise = typeof Fitness !== 'undefined' ? Fitness.dailyNet(pr, pr.fitStart) : 0;
      tdee = bmr * j.f + exercise;
      steps.push(`Günlük yaşam (${j.n}): × ${j.f} = ${Math.round(bmr * j.f)} kcal`);
      if (exercise) steps.push(`Hareket programın (kuvvet + yürüyüş, MET hesabı, haftalık ortalama): + ${exercise} kcal/gün → ${Math.round(tdee)} kcal`);
    } else {
      const af = activityFactor(pr.workouts);
      tdee = bmr * af;
      steps.push(`Aktivite (haftada ${pr.workouts} antrenman): × ${af} = ${Math.round(tdee)} kcal`);
    }
    let adj = 0;
    const rate = pr.rate || defaultRate(pr);
    if (pr.goal === 'al') { adj = rate * KCAL_PER_KG / 7; steps.push(`Kilo alma (${String(rate).replace('.', ',')} kg/hafta × ${KCAL_PER_KG} kcal ÷ 7): + ${Math.round(adj)} kcal`); }
    else if (pr.goal === 'ver') { adj = -Math.min(rate * KCAL_PER_KG / 7, tdee * 0.25); steps.push(`Kilo verme (${String(rate).replace('.', ',')} kg/hafta, en fazla %25 açık): ${Math.round(adj)} kcal`); }
    else if (pr.goal === 'kas') { adj = 250; steps.push('Kas kazanma (küçük fazla): + 250 kcal'); }
    if (pr.kcalAdjust) { adj += pr.kcalAdjust; steps.push(`Tartı trendine göre ayar: ${pr.kcalAdjust > 0 ? '+' : ''}${pr.kcalAdjust} kcal`); }
    let kcal = Math.round((tdee + adj) / 10) * 10;
    if (pr.goal === 'ver') kcal = Math.max(kcal, Math.round(bmr / 10) * 10);
    steps.push(`Günlük hedef: ${kcal} kcal`);
    const gkg = PROTEIN_GKG[pr.goal] || 1.8;
    const pRaw = pr.weight * gkg;
    const pCap = (kcal * 0.35) / 4;
    const protein = Math.round(Math.min(pRaw, pCap));
    steps.push(`Protein: ${pr.weight} kg × ${String(gkg).replace('.', ',')} g = ${Math.round(pRaw)} g` + (pRaw > pCap ? `, kalorinin %35'i ile sınırlandı → ${protein} g` : ''));
    const t = { kcal, protein, bmr: Math.round(bmr), tdee: Math.round(tdee), exercise, rate, steps, auto: true, shares: shares(pr) };
    if (pr.customTargets && pr.customTargets.kcal && pr.customTargets.protein) {
      return { ...t, kcal: +pr.customTargets.kcal, protein: +pr.customTargets.protein, auto: false };
    }
    return t;
  }

  const householdExtra = (pr) => Math.max(0, (pr.adults || 1) - 1) + (pr.kids || 0) * 0.6;

  // ---------- Diyet uygunluğu ----------
  function eligible(r, pr) {
    if ((pr.excludedRecipes || []).includes(r.id)) return false;
    if (r.vegOnly && !['vejetaryen', 'vegan'].includes(pr.diet)) return false;
    for (const id of Object.keys(r.ing)) {
      const i = INGREDIENTS[id];
      if (!i) return false;
      if ((pr.excluded || []).includes(id)) return false;
      if ((pr.allergens || []).some((a) => i.al.includes(a))) return false;
      switch (pr.diet) {
        case 'vejetaryen': if (i.meat) return false; break;
        case 'vegan': if (i.meat || i.animal) return false; break;
        case 'pesketaryen': if (i.meat && i.meat !== 'fish') return false; break;
        case 'kirmizi_et_yok': if (i.meat === 'beef') return false; break;
      }
    }
    if ((pr.dislikeWords || []).length) {
      const txt = (r.name + ' ' + Object.keys(r.ing).map((id) => INGREDIENTS[id].name).join(' ')).toLocaleLowerCase('tr');
      if (pr.dislikeWords.some((w) => w && txt.includes(w))) return false;
    }
    if (pr.diet === 'dusuk_karb' && (r.type === 'breakfast' || r.type === 'main')) {
      const m = macros(r);
      if ((m.c * 4) / m.kcal > 0.38) return false;
    }
    if (pr.useAI === false && r.source === 'ai') return false;
    if (pr.equipment && (r.needs || []).includes('firin') && !pr.equipment.includes('firin') && !pr.equipment.includes('airfryer')) return false;
    if (pr.equipment && (r.needs || []).includes('blender') && !pr.equipment.includes('blender')) return false;
    return true;
  }

  // ---------- Gün çözücü ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RANGE = { snack: [0.5, 1.75], breakfast: [0.6, 2.0], main: [0.6, 2.1] };

  // meals: [{slot, rid, side?, eatenOut}] → porsiyon çarpanları. Salatalar sabit porsiyondur.
  function solveDay(meals, T) {
    const active = meals.filter((m) => !m.eatenOut && T.shares[m.slot]);
    const share = active.reduce((a, m) => a + T.shares[m.slot], 0) || 1;
    const kcalTarget = T.kcal * share; // dışarıda yenen öğün hedeften düşülür
    const pTarget = T.protein * share;
    let fixedK = 0, fixedP = 0;
    const items = active.map((m) => {
      const b = macros(recipe(m.rid));
      if (m.side) { const s = macros(recipe(m.side)); fixedK += s.kcal; fixedP += s.p; }
      const [min, max] = RANGE[typeOf(m.slot)];
      const k1 = b.kcal || 1;
      return { key: m.slot, snack: isSnackSlot(m.slot), k1, d: b.p / k1, min, max, s: clamp((T.kcal * T.shares[m.slot]) / k1, min, max) };
    });
    const kcalOf = () => fixedK + items.reduce((a, x) => a + x.s * x.k1, 0);
    const protOf = () => fixedP + items.reduce((a, x) => a + x.s * x.k1 * x.d, 0);
    const normalize = (only) => {
      const xs = items.filter((x) => !only || only(x));
      const other = items.filter((x) => only && !only(x)).reduce((a, x) => a + x.s * x.k1, 0);
      for (let k = 0; k < 4; k++) {
        const mk = xs.reduce((a, x) => a + x.s * x.k1, 0);
        const f = mk > 0 ? (kcalTarget - fixedK - other) / mk : 1;
        for (const x of xs) x.s = clamp(x.s * f, x.min, x.max);
      }
    };
    normalize();
    // Protein açığı varsa: kaloriyi düşük yoğunluklu kalemden yüksek yoğunluklu kaleme kaydır (toplam kalori sabit)
    for (let it = 0; it < 24; it++) {
      const def = pTarget - protOf();
      if (def <= 0.3) break;
      const grow = items.filter((x) => x.s < x.max - 1e-6).sort((a, b) => b.d - a.d)[0];
      const shrink = items.filter((x) => x.s > x.min + 1e-6 && x !== grow).sort((a, b) => a.d - b.d)[0];
      if (!grow || !shrink || grow.d <= shrink.d + 1e-4) break;
      let kc = def / (grow.d - shrink.d);
      kc = Math.min(kc, (grow.max - grow.s) * grow.k1, (shrink.s - shrink.min) * shrink.k1);
      grow.s += kc / grow.k1;
      shrink.s -= kc / shrink.k1;
    }
    normalize();
    // ara öğünler gerçekçi porsiyonlara yuvarlanır (½, ¾, 1, 1¼ …), kalan fark ana öğünlerle kapatılır
    for (const x of items) if (x.snack) x.s = clamp(Math.round(x.s * 4) / 4, x.min, x.max);
    normalize((x) => !x.snack);
    const scales = {};
    for (const x of items) scales[x.key] = x.s;
    return { scales, kcal: kcalOf(), p: protOf() };
  }

  function dayTotals(day) {
    const t = { kcal: 0, p: 0, c: 0, f: 0 };
    for (const m of day.meals) {
      if (m.eatenOut) continue;
      const x = mealMacros(m);
      t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f;
    }
    return t;
  }

  function dayCheck(day, T) {
    const t = dayTotals(day);
    const share = day.meals.filter((m) => !m.eatenOut).reduce((a, m) => a + (T.shares[m.slot] || 0), 0);
    const kT = T.kcal * share, pT = T.protein * share;
    const pOk = t.p >= pT - 1;
    const kOk = Math.abs(t.kcal - kT) <= kT * 0.06;
    return { ok: pOk && kOk, pOk, kOk, t, pGap: Math.max(0, pT - t.p), kGap: t.kcal - kT, eatenOut: share < 0.999 };
  }

  // ---------- Salata eşleştirme ----------
  const FRESH = ['domates', 'salatalik', 'marul', 'biber', 'maydanoz'];
  const freshG = (r) => FRESH.reduce((a, id) => a + (r.ing[id] || 0), 0);
  function needsSide(r) { return r && r.type === 'main' && freshG(r) < 150; }
  function pickSide(r, sides, k) {
    if (!needsSide(r) || !sides.length) return null;
    const hasYog = (r.ing.yogurt || 0) >= 80;
    const ok = sides.filter((s) => !(hasYog && s.ing.yogurt));
    const pool = ok.length ? ok : sides;
    return pool[k % pool.length].id;
  }

  // ---------- Hafta üretimi ----------
  const REP = { az: { b: 5, m: 10 }, orta: { b: 3, m: 7 }, cok: { b: 2, m: 4 } };

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
  }
  // Beğenilen etiketlere sahip tarifler öne, beğenilmeyenler geriye
  function weightedShuffle(a, r, pr) {
    const likes = pr.likes || [], dislikes = pr.dislikes || [];
    return a.map((x) => {
      const t = x.tags || [];
      let w = Math.max(0.15, 1 + 1.6 * t.filter((g) => likes.includes(g)).length - 0.8 * t.filter((g) => dislikes.includes(g)).length);
      if ((pr._boost || []).includes(x.id)) w *= 25; // bu hafta Gemini'nin yazdığı tarifler öncelikli
      return { x, k: Math.pow(r() || 1e-6, 1 / w) };
    }).sort((p, q) => q.k - p.k).map((p) => p.x);
  }

  function unitPrice(id, pr) { const i = INGREDIENTS[id]; return (i.packTL * store(pr.store).mult) / i.packG; }

  function recipeCost(r, scale, pr, people = 1) {
    let c = 0;
    for (const [id, g] of Object.entries(r.ing)) c += g * scale * people * unitPrice(id, pr);
    return c;
  }
  const peopleFor = (slot, pr) => (isSnackSlot(slot) ? 1 : 1 + householdExtra(pr));

  function weekCost(days, pr) {
    let c = 0;
    for (const d of days) for (const m of d.meals) {
      if (m.eatenOut) continue;
      const ppl = peopleFor(m.slot, pr);
      c += recipeCost(recipe(m.rid), m.scale, pr, ppl);
      if (m.side) c += recipeCost(recipe(m.side), 1, pr, ppl);
    }
    return c;
  }

  // Yemekleri art arda öğünlere dağıt: bir kez pişir, birkaç öğün ye
  function assignBatches(slots, picks) {
    const out = {};
    const n = picks.length, L = slots.length;
    let idx = 0;
    for (let k = 0; k < n && idx < L; k++) {
      const size = Math.floor(L / n) + (k < L % n ? 1 : 0);
      for (let s = 0; s < size && idx < L; s++) { const [d, sl] = slots[idx++]; out[d + sl] = { rid: picks[k].id, batch: picks[k].id + '#' + sl[0] + k }; }
    }
    return out;
  }

  // Öğle + akşam birlikteyse: akşam pişir, ertesi gün öğlen ye. Aynı gün öğle ve akşam asla aynı yemek olmaz.
  function assignChain(picks) {
    const out = {};
    const units = [[[0, 'lunch']]];
    for (let d = 0; d < 6; d++) units.push([[d, 'dinner'], [d + 1, 'lunch']]);
    units.push([[6, 'dinner']]);
    units.forEach((u, i) => {
      const p = picks[i % picks.length];
      for (const [d, sl] of u) out[d + sl] = { rid: p.id, batch: p.id + '#u' + i };
    });
    return out;
  }

  function buildDays(bPick, mPick, snackPools, sides, pr, T, lunchPick) {
    const days = [];
    const sl = enabledSlots(pr);
    const both = sl.includes('lunch') && sl.includes('dinner');
    let mains;
    if (both && !lunchPick) mains = assignChain(mPick);
    else {
      const mainSlots = [], lunchSlots = [];
      for (let d = 0; d < 7; d++) for (const x of ['lunch', 'dinner']) {
        if (!sl.includes(x)) continue;
        if (x === 'lunch' && lunchPick) lunchSlots.push([d, x]); else mainSlots.push([d, x]);
      }
      mains = Object.assign(assignBatches(mainSlots, mPick), lunchPick ? assignBatches(lunchSlots, lunchPick) : {});
    }
    for (let d = 0; d < 7; d++) {
      const meals = [];
      const usedSnack = new Set();
      for (const s of sl) {
        if (s === 'breakfast') { if (bPick.length) meals.push({ slot: s, rid: bPick[d % bPick.length].id }); continue; }
        if (s === 'lunch' || s === 'dinner') {
          const x = mains[d + s]; if (!x) continue;
          const side = pickSide(recipe(x.rid), sides, d * 2 + (s === 'dinner' ? 1 : 0));
          meals.push({ slot: s, rid: x.rid, batch: x.batch, ...(side ? { side } : {}) });
          continue;
        }
        const pool = snackPools[s] || [];
        if (!pool.length) continue;
        let k = d, pick = pool[k % pool.length];
        for (let tries = 0; usedSnack.has(pick.id) && tries < pool.length; tries++) pick = pool[++k % pool.length];
        usedSnack.add(pick.id);
        meals.push({ slot: s, rid: pick.id });
      }
      const { scales } = solveDay(meals, T);
      for (const m of meals) m.scale = scales[m.slot] ?? 1;
      days.push({ meals });
    }
    return days;
  }

  function scoreDays(days, pr, T) {
    let fails = 0, dev = 0;
    for (const d of days) {
      const ch = dayCheck(d, T);
      if (!ch.ok) fails++;
      dev += Math.abs(ch.kGap) / T.kcal + ch.pGap / T.protein;
      // çok küçük ya da çok büyük porsiyonları cezalandır
      for (const m of d.meals) if (!isSnackSlot(m.slot) && (m.scale < 0.65 || m.scale > 1.9)) dev += 0.15;
    }
    const cost = weekCost(days, pr);
    const over = Math.max(0, cost - pr.budget) / pr.budget;
    let pref = 0;
    const likes = pr.likes || [], dislikes = pr.dislikes || [];
    for (const d of days) for (const m of d.meals) {
      const t = recipe(m.rid).tags || [];
      pref += t.filter((g) => dislikes.includes(g)).length - 0.5 * t.filter((g) => likes.includes(g)).length;
    }
    return { score: fails * 100 + over * 300 + dev * 20 + cost / pr.budget * 2 + pref * 0.6, fails, cost };
  }

  const snackPoolFor = (s, pr) => {
    const all = allRecipes().filter((r) => r.type === 'snack' && eligible(r, pr));
    const fit = all.filter((r) => (r.slots || ['ara2']).includes(s));
    return fit.length ? fit : all;
  };

  function generateWeek(pr, opts = {}) {
    const T = targets(pr);
    const B = allRecipes().filter((r) => r.type === 'breakfast' && eligible(r, pr));
    const M = allRecipes().filter((r) => r.type === 'main' && eligible(r, pr));
    const sides = allRecipes().filter((r) => r.type === 'side' && eligible(r, pr));
    const sl = enabledSlots(pr);
    if (!sl.length) return { error: 'En az bir öğün seçmelisin.' };
    const cold = pr.lunchStyle === 'soguk' && sl.includes('lunch') ? M.filter((r) => (r.tags || []).includes('soguk')) : null;
    if ((sl.includes('breakfast') && !B.length) || (!M.length && (sl.includes('lunch') || sl.includes('dinner')))) {
      return { error: 'Seçtiğin diyet ve alerjen kısıtlarıyla yeterli tarif kalmadı. Bazı kısıtları gevşetmeyi ya da Asistan\'dan yapay zekâ ile yeni tarif üretmeyi dene.' };
    }
    const SP = {};
    for (const s of sl.filter(isSnackSlot)) SP[s] = snackPoolFor(s, pr);
    const rep = REP[pr.repetition] || REP.orta;
    const r = rng(opts.seed || Date.now());
    let best = null;
    const N = opts.candidates || 220;
    for (let c = 0; c < N; c++) {
      const bPick = B.length ? weightedShuffle(B, r, pr).slice(0, Math.min(rep.b, B.length)) : [];
      const useCold = cold && cold.length >= 2;
      const hot = useCold ? M.filter((x) => !cold.includes(x)) : M;
      const mPick = weightedShuffle(hot.length >= 2 ? hot : M, r, pr).slice(0, Math.min(useCold ? Math.ceil(rep.m / 2) + 1 : rep.m, M.length));
      const lPick = useCold ? weightedShuffle(cold, r, pr).slice(0, Math.min(Math.ceil(rep.m / 2), cold.length)) : null;
      const pools = {};
      for (const s of Object.keys(SP)) pools[s] = weightedShuffle(SP[s], r, pr).slice(0, 5);
      const sideOrder = weightedShuffle(sides, r, pr);
      const days = buildDays(bPick, mPick, pools, sideOrder, pr, T, lPick);
      const sc = scoreDays(days, pr, T);
      if (!best || sc.score < best.sc.score) best = { days, sc };
    }
    return { days: best.days, generatedAt: Date.now(), v: 3 };
  }

  function weekSummary(plan, pr) {
    const T = targets(pr);
    const checks = plan.days.map((d) => dayCheck(d, T));
    const cost = weekCost(plan.days, pr);
    const distinct = new Set();
    for (const d of plan.days) for (const m of d.meals) if (!isSnackSlot(m.slot)) distinct.add(m.rid);
    let minutes = 0;
    const cooked = new Set();
    for (const d of plan.days) for (const m of d.meals) {
      if (isSnackSlot(m.slot) || m.eatenOut) continue;
      const key = m.batch || m.rid + '@' + Math.random();
      if (!cooked.has(key)) { cooked.add(key); minutes += recipe(m.rid).minutes; }
      if (m.side) minutes += recipe(m.side).minutes;
    }
    return { T, checks, okDays: checks.filter((c) => c.ok).length, cost, distinct: distinct.size, minutes };
  }

  // ---------- Öğün değiştirme ----------
  function swapMeal(plan, dayIdx, slot, pr) {
    const T = targets(pr);
    const day = plan.days[dayIdx];
    const type = typeOf(slot);
    const used = new Set(day.meals.map((m) => m.rid));
    const pool = (type === 'snack' ? snackPoolFor(slot, pr) : allRecipes().filter((r) => r.type === type && eligible(r, pr))).filter((r) => !used.has(r.id));
    if (!pool.length) return false;
    const sides = allRecipes().filter((r) => r.type === 'side' && eligible(r, pr));
    const options = pool.map((r) => {
      const meals = day.meals.map((m) => {
        if (m.slot !== slot) return { ...m };
        const n = { slot, rid: r.id };
        const side = pickSide(r, sides, dayIdx * 2 + (slot === 'dinner' ? 1 : 0) + Math.floor(Math.random() * 3));
        if (side) n.side = side;
        return n;
      });
      const { scales } = solveDay(meals, T);
      for (const m of meals) m.scale = scales[m.slot] ?? m.scale ?? 1;
      const ch = dayCheck({ meals }, T);
      const cost = weekCost([{ meals }], pr);
      return { meals, s: (ch.ok ? 0 : 100) + cost / 50 + Math.random() * 3 };
    }).sort((a, b) => a.s - b.s);
    const pick = options[Math.floor(Math.random() * Math.min(3, options.length))];
    for (const m of pick.meals) {
      const old = day.meals.find((o) => o.slot === m.slot);
      if (old && m.slot !== slot) { m.done = old.done; m.eatenOut = old.eatenOut; m.log = old.log; }
      if (m.slot === slot) { delete m.batch; m.done = false; delete m.log; }
    }
    day.meals = pick.meals;
    return true;
  }

  function resolveDay(plan, dayIdx, pr) {
    const T = targets(pr);
    const day = plan.days[dayIdx];
    const { scales } = solveDay(day.meals, T);
    for (const m of day.meals) if (scales[m.slot]) m.scale = scales[m.slot];
  }

  // ---------- Alışveriş listesi ----------
  function shoppingList(plan, pr) {
    const grams = {};
    const add = (r, scale, people) => { for (const [id, g] of Object.entries(r.ing)) grams[id] = (grams[id] || 0) + g * scale * people; };
    for (const d of plan.days) for (const m of d.meals) {
      if (m.eatenOut) continue;
      const ppl = peopleFor(m.slot, pr);
      add(recipe(m.rid), m.scale, ppl);
      if (m.side) add(recipe(m.side), 1, ppl);
    }
    const mult = store(pr.store).mult;
    const items = Object.entries(grams).map(([id, g]) => {
      const i = INGREDIENTS[id];
      const packs = Math.max(1, Math.ceil((g - 1) / i.packG));
      const packPrice = i.packTL * mult;
      return {
        id, name: i.name, aisle: i.aisle, g,
        packs, packG: i.packG, packLabel: i.packLabel || fmtG(i.packG),
        unit: i.unit, consumed: (g / i.packG) * packPrice, checkout: packs * packPrice,
        leftover: packs * i.packG - g,
      };
    });
    const groups = AISLES.map((name, idx) => ({ name, items: items.filter((x) => x.aisle === idx).sort((a, b) => a.name.localeCompare(b.name, 'tr')) })).filter((g) => g.items.length);
    return {
      groups,
      consumed: items.reduce((a, x) => a + x.consumed, 0),
      checkout: items.reduce((a, x) => a + x.checkout, 0),
    };
  }

  function fmtG(g) { return g >= 1000 ? (g / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' kg' : Math.round(g) + ' g'; }

  return {
    SLOTS, typeOf, isSnackSlot, GOAL_NAME, JOB, KCAL_PER_KG,
    setCustomRecipes, allRecipes, enabledSlots, recipe, store, macros, mealMacros, mathSheet, targets, eligible, defaultRate,
    generateWeek, weekSummary, dayCheck, dayTotals, swapMeal, resolveDay, shoppingList,
    householdExtra, recipeCost, unitPrice, fmtG,
  };
})();
