// Tabak — Gemini entegrasyonu (opsiyonel). Anahtar yalnızca bu cihazda localStorage'da tutulur.

const DEFAULT_MODEL = 'gemini-4-hydrogen';

const Gemini = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  // Google tarafındaki geçici yoğunluk (503/500/502/504) ya da anlık hız sınırı (429) için:
  // aynı modeli birkaç saniye arayla 3 kez dene, olmazsa anahtarın erişebildiği başka bir Gemini modeline geç.
  const api = { lastModel: null };
  const RETRY = [500, 502, 503, 504, 429];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let modelCache = null;
  // Model adından sürüm: gemini-3.5-flash → 3.5, gemini-4-hydrogen → 4
  const verOf = (m) => { const x = String(m).match(/^gemini-(\d+(?:\.\d+)?)/); return x ? parseFloat(x[1]) : 0; };
  const tierOf = (m) => (/-pro\b|-ultra\b/.test(m) ? 3 : /-lite\b|-nano\b|-8b\b/.test(m) ? 1 : 2);
  // Yedek adaylar: yalnızca yeni nesil (seçili modelin en fazla 1 sürüm altı), metin üreten, güçlü modeller.
  // Sıra: en yeni sürüm → güçlü sınıf (pro > flash > lite) → kararlı sürüm (preview/exp değil).
  async function fallbacks(key, model) {
    try { modelCache = modelCache || (await listModels(key)); } catch { return []; }
    const bad = /embed|image|tts|audio|live|vision|aqa|learnlm|gemma|robotics|computer-use|native|thinking-exp|-8b\b|nano/;
    const all = modelCache.filter((m) => /^gemini-\d/.test(m) && !bad.test(m));
    const newest = Math.max(0, ...all.map(verOf));
    const floor = Math.max(verOf(model) || newest, newest) - 1;
    return all.filter((m) => m !== model && verOf(m) >= floor && tierOf(m) >= 2)
      .sort((a, b) => verOf(b) - verOf(a) || tierOf(b) - tierOf(a) || (/preview|exp/.test(a) - /preview|exp/.test(b)) || a.length - b.length)
      .slice(0, 4);
  }
  async function post(key, model, body) {
    const res = await fetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }
  function errOf(res, data) {
    const msg = (data.error && data.error.message) || res.statusText;
    if (res.status === 503) return new Error('Gemini modelleri şu an çok yoğun (Google tarafında geçici sorun, 503).');
    if (res.status === 404) return new Error('Seçili model bulunamadı (404): ' + msg);
    if (res.status === 429) return new Error('Gemini kullanım sınırına takıldın (429). Biraz bekleyip tekrar dene; ücretsiz anahtarda dakikalık/günlük sınır var.');
    return new Error('Gemini hatası (' + res.status + '): ' + msg);
  }
  // Önce seçili model (3 deneme), sonra yeni ve güçlü yedekler (her biri 2 deneme). Tümü olmazsa hata.
  async function send(key, model, body) {
    const tried = [];
    let last;
    const attempt = async (m, times) => {
      for (let i = 0; i < times; i++) {
        const { res, data } = await post(key, m, body);
        if (res.ok) { api.lastModel = m; api.tried = tried.concat(m); return data; }
        last = { res, data };
        if (!RETRY.includes(res.status) || res.status === 429) return null;
        if (i < times - 1) await sleep(i === 0 ? 1500 : 4000);
      }
      return null;
    };
    let data = await attempt(model, 3); tried.push(model);
    if (data) return data;
    // Kota (429) ya da geçersiz anahtar (400/401/403) tüm modellerde aynıdır; yalnızca yoğunluk/bulunamadı durumunda başka modele geç
    if ([500, 502, 503, 504, 404].includes(last.res.status)) {
      for (const alt of await fallbacks(key, model)) {
        data = await attempt(alt, 2); tried.push(alt);
        if (data) return data;
        if (![500, 502, 503, 504, 404].includes(last.res.status)) break;
      }
    }
    api.tried = tried;
    const e = errOf(last.res, last.data); e.tried = tried; throw e;
  }

  async function call({ key, model, system, contents, schema, temperature = 0.8, tools, withSources }) {
    if (!key) throw new Error('Gemini API anahtarı girilmemiş. Profil → Yapay zekâ bölümünden ekleyebilirsin.');
    const body = {
      contents,
      generationConfig: { temperature },
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    if (tools) body.tools = tools;
    if (schema) {
      body.generationConfig.responseMimeType = 'application/json';
      body.generationConfig.responseSchema = schema;
    }
    const data = await send(key, model || DEFAULT_MODEL, body);
    const cand = data.candidates && data.candidates[0];
    const text = cand && cand.content && cand.content.parts ? cand.content.parts.map((p) => p.text || '').join('') : '';
    if (!text) throw new Error('Gemini boş yanıt döndü' + (cand && cand.finishReason ? ' (' + cand.finishReason + ')' : '') + '.');
    if (withSources) {
      const chunks = (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
      return { text, sources: chunks.map((c) => c.web && { uri: c.web.uri, title: c.web.title }).filter(Boolean) };
    }
    return schema ? JSON.parse(text) : text;
  }

  // Modelin metin yanıtından JSON çıkar (Google Arama aracı açıkken yapılandırılmış çıktı kullanılamıyor)
  function extractJSON(text) {
    const m = String(text).match(/```(?:json)?\s*([\s\S]*?)```/);
    const raw = m ? m[1] : String(text).slice(String(text).indexOf('{'), String(text).lastIndexOf('}') + 1);
    return JSON.parse(raw);
  }

  // Plan dışı yenen bir şeyin kalori/protein tahmini
  async function estimateFood({ key, model, text }) {
    const schema = {
      type: 'OBJECT',
      properties: {
        items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, amount: { type: 'STRING' }, kcal: { type: 'NUMBER' }, protein: { type: 'NUMBER' } }, required: ['name', 'amount', 'kcal', 'protein'] } },
        kcal: { type: 'NUMBER' }, protein: { type: 'NUMBER' },
        confidence: { type: 'STRING', enum: ['yuksek', 'orta', 'dusuk'] },
        note: { type: 'STRING' },
      },
      required: ['items', 'kcal', 'protein', 'confidence'],
    };
    const system = 'Sen Türkiye\'deki yiyecekleri ve porsiyonları iyi bilen bir diyetisyensin. Kullanıcının yediğini makul porsiyonlarla kalemlere ayır; değerleri TürKomp ve USDA verilerine göre ver. Miktar belirtilmemişse Türkiye\'deki standart porsiyonu varsay ve bunu amount alanında yaz. Abartma, uydurma; emin değilsen confidence=dusuk.';
    return call({ key, model, system, contents: [{ role: 'user', parts: [{ text: 'Yediğim: ' + text }] }], schema, temperature: 0.2 });
  }

  // Fiyat ve besin değerlerini Google Arama ile doğrula. Dönen değerler uygulamada ayrıca makullük kontrolünden geçer.
  async function verifyData({ key, model, ids, storeName }) {
    const list = ids.map((id) => { const i = INGREDIENTS[id]; return `${id} | ${i.name} | paket ${i.packLabel || i.packG + ' g'} (${i.packG} g) | şu anki tahmin ${i.packTL} TL | 100 g: ${i.kcal} kcal, ${i.p} g protein, ${i.c} g karb, ${i.f} g yağ`; }).join('\n');
    const prompt = [
      `Bugün ${new Date().toLocaleDateString('tr-TR')}. Türkiye'de ${storeName} ya da benzeri bir zincir markette aşağıdaki ürünlerin GÜNCEL raf fiyatlarını Google'da ara (market siteleri, aktüel kataloglar, fiyat karşılaştırma siteleri).`,
      'Her ürün için verilen paket boyutuna en yakın standart ürünün fiyatını yaz; paket boyutu farklıysa packG alanına bulduğun gramajı yaz. Fiyatı bulamazsan packTL alanını null bırak; tahmin uydurma.',
      'Besin değerlerini (100 g, çiğ/kuru) TürKomp ya da USDA FoodData Central\'dan kontrol et; mevcut değer doğruysa aynısını yaz.',
      'Yanıtı SADECE şu JSON biçiminde, ```json bloğu içinde ver:',
      '{"items":[{"id":"...","packTL":123.5,"packG":1000,"kcal":0,"p":0,"c":0,"f":0,"source":"kısa kaynak adı"}]}',
      'Ürünler (id | ad | paket | tahmin | besin):',
      list,
    ].join('\n');
    const out = await call({ key, model, contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }], temperature: 0.1, withSources: true });
    const data = extractJSON(out.text);
    return { items: data.items || [], sources: out.sources };
  }

  // Yapay zekâ yalnızca veritabanındaki malzemeleri kullanabilir → besin ve fiyat hesabı yine yerel ve şeffaf kalır.
  function recipeSchema(allowedIds) {
    return {
      type: 'OBJECT',
      properties: {
        recipes: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              emoji: { type: 'STRING' },
              type: { type: 'STRING', enum: ['breakfast', 'main'] },
              minutes: { type: 'INTEGER' },
              ingredients: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: { id: { type: 'STRING', enum: allowedIds }, grams: { type: 'NUMBER' } },
                  required: ['id', 'grams'],
                },
              },
              steps: { type: 'ARRAY', items: { type: 'STRING' } },
              tags: { type: 'ARRAY', items: { type: 'STRING', enum: ['ev', 'toplu', 'firin', 'hafif', 'bakliyat', 'zeytinyagli', 'dunya', 'soguk'] } },
              needsOven: { type: 'BOOLEAN' },
            },
            required: ['name', 'emoji', 'type', 'minutes', 'ingredients', 'steps'],
          },
        },
      },
      required: ['recipes'],
    };
  }

  // diyete ve alerjenlere uygun malzemeler
  function allowedIds(profile) {
    return Object.keys(INGREDIENTS).filter((id) => Planner.eligible({ id: '_', type: 'snack', ing: { [id]: 1 } }, { ...profile, equipment: null, diet: profile.diet === 'dusuk_karb' ? 'hepsi' : profile.diet }));
  }

  function ingredientCatalog(ids) {
    return ids.map((id) => {
      const i = INGREDIENTS[id];
      return `${id}: ${i.name} (100 g: ${i.kcal} kcal, ${i.p} g protein)`;
    }).join('\n');
  }

  function dietText(pr) {
    const d = DIETS.find((x) => x.id === pr.diet);
    const al = (pr.allergens || []).map((a) => ALLERGENS.find((x) => x.id === a).name);
    return `Diyet: ${d ? d.name : 'serbest'}. ${al.length ? 'Kesinlikle içermemeli: ' + al.join(', ') + '.' : ''}`;
  }

  async function generateRecipes({ key, model, profile, targets, request, count = 2, mealType }) {
    const ids = allowedIds(profile);
    const system = [
      'Sen Türk ev mutfağını iyi bilen, bütçe dostu ve yüksek proteinli tarifler yazan bir diyetisyen-şefsin.',
      'SADECE verilen malzeme listesindeki id\'leri kullan. Tuz, karabiber, pul biber, kimyon, nane gibi baharatlar ve su serbesttir, listeye yazma.',
      'Gramajlar 1 kişilik porsiyon içindir ve çiğ/kuru ağırlıktır. Gerçekçi ol.',
      'Adımlar Türkçe, kısa ve uygulanabilir olsun (3-5 adım).',
      'Tek bir emoji seç.',
    ].join(' ');
    const want = mealType === 'breakfast' ? 'kahvaltı' : mealType === 'main' ? 'öğle/akşam ana yemeği' : 'kahvaltı veya ana yemek';
    const perMeal = Math.round(targets.kcal / 3);
    const prompt = [
      `${count} adet ${want} tarifi üret.`,
      dietText(profile),
      profile.diet === 'dusuk_karb' ? 'Düşük karbonhidratlı olsun (kalorinin en fazla %35\'i karbonhidrat).' : '',
      `Kişinin günlük hedefi ${targets.kcal} kcal ve ${targets.protein} g protein; bir porsiyon yaklaşık ${perMeal} kcal ve olabildiğince yüksek proteinli olsun.`,
      request ? `Kullanıcının isteği: "${request}"` : '',
      'Kullanılabilir malzemeler:',
      ingredientCatalog(ids),
    ].filter(Boolean).join('\n');
    const out = await call({ key, model, system, contents: [{ role: 'user', parts: [{ text: prompt }] }], schema: recipeSchema(ids), temperature: 0.9 });
    return (out.recipes || []).map(normalizeRecipe).filter(Boolean);
  }

  function normalizeRecipe(r) {
    const ing = {};
    for (const x of r.ingredients || []) {
      if (!INGREDIENTS[x.id]) continue;
      const g = Math.max(1, Math.min(600, Math.round(+x.grams || 0)));
      ing[x.id] = (ing[x.id] || 0) + g;
    }
    if (!Object.keys(ing).length) return null;
    return {
      id: 'ai_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(r.name || 'Yapay zekâ tarifi').slice(0, 80),
      emoji: Array.from(String(r.emoji || '🍽️'))[0] || '🍽️',
      type: r.type === 'breakfast' ? 'breakfast' : 'main',
      minutes: Math.max(1, Math.min(240, +r.minutes || 20)),
      ing,
      steps: (r.steps || []).map(String).slice(0, 8),
      source: 'ai',
      tags: Array.from(new Set((r.tags || []).map(String).concat((+r.minutes || 20) <= 20 ? ['hizli'] : []))),
      needs: r.needsOven ? ['firin'] : [],
    };
  }

  // Haftalık menü: kişinin tercihlerine göre kahvaltı ve ana yemek tarifleri yazar.
  // Porsiyon, protein/kalori ve bütçe hesabını yine yerel motor yapar.
  async function generateWeekMenu({ key, model, profile, targets }) {
    const ids = allowedIds(profile);
    const pref = (arr) => arr.map((id) => (PREFS.find((p) => p.id === id) || {}).name).filter(Boolean).join(', ');
    const sl = Planner.enabledSlots(profile);
    const nB = sl.includes('breakfast') ? 3 : 0;
    const nM = (sl.includes('lunch') ? 4 : 0) + (sl.includes('dinner') ? 4 : 0) || 0;
    const equip = EQUIPMENT.filter((e) => (profile.equipment || []).includes(e.id)).map((e) => e.name).join(', ');
    const system = [
      'Sen Türk ev mutfağını çok iyi bilen, bütçe dostu ve yüksek proteinli haftalık menü hazırlayan bir diyetisyen-şefsin.',
      'SADECE verilen malzeme id\'lerini kullan. Tuz, karabiber, pul biber, kimyon, nane gibi baharatlar ve su serbesttir, listeye yazma.',
      'Gramajlar 1 kişilik porsiyon içindir, çiğ/kuru ağırlıktır ve gerçekçidir. Her tarifte belirgin bir protein kaynağı olsun.',
      'Tarifler birbirinden belirgin şekilde farklı olsun (farklı ana malzeme, farklı pişirme yöntemi). Klasik ve sevilen Türk yemeklerine ağırlık ver, ara sıra farklı mutfaklardan da ekle.',
      'Adımlar Türkçe, kısa ve uygulanabilir olsun (3-5 adım). Her tarife tek bir emoji ve uygun etiketler ver.',
    ].join(' ');
    const prompt = [
      `Bu hafta için ${nB} kahvaltı (type=breakfast) ve ${nM} ana yemek (type=main) tarifi yaz.`,
      dietText(profile),
      profile.diet === 'dusuk_karb' ? 'Düşük karbonhidratlı olsun (kalorinin en fazla %35\'i karbonhidrat).' : '',
      `Günlük hedef: ${targets.kcal} kcal ve ${targets.protein} g protein; bir ana yemek porsiyonu ~${Math.round(targets.kcal * 0.26)} kcal olsun (ara öğünler ayrıca planlanıyor).`,
      profile.goal === 'al' ? `Kişi sağlıklı şekilde kilo almak istiyor (${profile.weight} kg → hedef ${profile.targetWeight || '?'} kg). Doyurucu, enerji yoğunluğu iyi (zeytinyağı, tahin, kuruyemiş, tam tahıl, yumurta, et, süt ürünü) ama abur cubur olmayan tarifler yaz.` : '',
      (profile.adults || 1) === 1 && !profile.kids ? 'Evde TEK BAŞINA yaşayan bir erkek için: az malzemeli, çoğu 30 dakikanın altında, tek tencere/tavada yapılabilen, bulaşığı az tarifler. Sandviç, tost, dürüm, pilav, makarna, tencere yemekleri uygun.' : '',
      'Sadece GERÇEKTE var olan, Türkiye\'de bilinen tarifler yaz (ör. menemen, kuru fasulye, tavuk sote, mercimek çorbası, köfte ekmek, mantı). Uydurma yemek adı ya da tuhaf malzeme kombinasyonu yok. Pişirme sürelerini ve ateş seviyesini adımlarda belirt.',
      profile.likes && profile.likes.length ? `Sevdiği tarzlar: ${pref(profile.likes)}.` : '',
      profile.dislikes && profile.dislikes.length ? `Daha az istediği tarzlar: ${pref(profile.dislikes)}.` : '',
      (profile.excluded || []).length ? `Bu malzemeleri SEVMİYOR, hiçbir tarifte kullanma: ${profile.excluded.map((id) => (INGREDIENTS[id] || {}).name).filter(Boolean).join(', ')}.` : '',
      (profile.dislikeWords || []).length ? `Ayrıca şunları beğenmiyor, tariflerde olmasın: ${profile.dislikeWords.join(', ')}.` : '',
      (profile.excludedRecipes || []).length ? `Beğenmediği yemekler (benzerini de yazma): ${profile.excludedRecipes.map((id) => (Planner.recipe(id) || {}).name).filter(Boolean).join(', ')}.` : '',
      profile.lunchStyle === 'soguk' && sl.includes('lunch') ? 'Ana yemeklerin en az 3 tanesi işe/okula götürülebilen soğuk öğle yemeği olsun ve "soguk" etiketi taşısın.' : '',
      `Mutfakta olanlar: ${equip || 'ocak'}. ${!(profile.equipment || []).some((e) => e === 'firin' || e === 'airfryer') ? 'Fırın gerektiren tarif YAZMA.' : 'Fırın gerekiyorsa needsOven=true yap.'}`,
      `Haftalık market bütçesi ${profile.budget} ₺ (${(profile.adults || 1)} yetişkin${profile.kids ? ', ' + profile.kids + ' çocuk' : ''}); pahalı malzemeleri (somon, dana kıyma) ölçülü kullan.`,
      'Kullanılabilir malzemeler:',
      ingredientCatalog(ids),
    ].filter(Boolean).join('\n');
    const out = await call({ key, model, system, contents: [{ role: 'user', parts: [{ text: prompt }] }], schema: recipeSchema(ids), temperature: 1 });
    return (out.recipes || []).map(normalizeRecipe).filter(Boolean).map((r) => ({ ...r, weekly: true }));
  }

  async function listModels(key) {
    const res = await fetch(BASE.replace(/models\/$/, 'models') + '?pageSize=200', { headers: { 'x-goog-api-key': key } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Gemini hatası (' + res.status + '): ' + ((data.error && data.error.message) || res.statusText));
    return (data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
  }

  async function chat({ key, model, profile, targets, planText, history, extra }) {
    const system = [
      'Sen "Tabak" adlı bütçe dostu haftalık yemek planlama uygulamasının asistanısın. Türkçe, samimi ve kısa yanıt ver.',
      'Tıbbi teşhis koyma; gerekirse doktora/diyetisyene yönlendir. Hesaplarda uygulamanın verdiği rakamları esas al.',
      `Kullanıcı profili: ${profile.sex === 'kadin' ? 'kadın' : 'erkek'}, ${profile.age} yaş, ${profile.height} cm, ${profile.weight} kg, hedef: ${Planner.GOAL_NAME[profile.goal] || profile.goal}${profile.targetWeight ? ' (hedef kilo ' + profile.targetWeight + ' kg, haftada ~' + targets.rate + ' kg)' : ''}.`,
      `Gün düzeni: ${profile.wake || '09:00'} uyanış, ${profile.sleep || '00:00'} uyku. Hareket: haftada ${(profile.trainDays || [1, 3, 5]).length} gün evde vücut ağırlığıyla kuvvet antrenmanı, diğer günler tempolu yürüyüş.`,
      extra || '',
      `Günlük hedef: ${targets.kcal} kcal, ${targets.protein} g protein. Haftalık bütçe: ${profile.budget} ₺, market: ${Planner.store(profile.store).name}.`,
      dietText(profile),
      planText ? 'Bu haftaki plan:\n' + planText : '',
    ].join('\n');
    const contents = history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }));
    return call({ key, model, system, contents, temperature: 0.7 });
  }

  Object.assign(api, { call, generateRecipes, generateWeekMenu, listModels, chat, estimateFood, verifyData });
  return api;
})();
