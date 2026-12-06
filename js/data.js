// Tabak — besin ve fiyat veritabanı
// Besin değerleri: 100 g başına, USDA FoodData Central'daki çiğ/kuru ürün değerlerine yakın yuvarlanmış değerler.
// Fiyatlar: Aralık 2026 için elle girilmiş TAHMİNİ Türkiye raf fiyatları (paket başına, ₺). Canlı fiyat değildir.

const AISLES = [
  'Meyve & Sebze',
  'Et, Tavuk & Balık',
  'Süt & Kahvaltılık',
  'Bakliyat & Tahıl',
  'Fırın',
  'Konserve & Sos',
  'Yağ & Kuruyemiş',
  'Dondurulmuş',
];

const ALLERGENS = [
  { id: 'gluten', name: 'Gluten' },
  { id: 'sut', name: 'Süt ürünleri' },
  { id: 'yumurta', name: 'Yumurta' },
  { id: 'kuruyemis', name: 'Sert kabuklu yemiş' },
  { id: 'yerfistigi', name: 'Yer fıstığı' },
  { id: 'balik', name: 'Balık' },
  { id: 'kabuklu', name: 'Kabuklu deniz ürünü' },
  { id: 'soya', name: 'Soya' },
  { id: 'susam', name: 'Susam' },
  { id: 'kereviz', name: 'Kereviz' },
  { id: 'hardal', name: 'Hardal' },
  { id: 'sulfit', name: 'Sülfit' },
];

// meat: 'chicken' | 'beef' | 'fish'  — animal: hayvansal ürün (vegan değil)
// unit: { name, g } → listede "adet" gibi gösterim için
const INGREDIENTS = {
  tavuk_gogus:   { name: 'Tavuk göğsü', kcal: 120, p: 22.5, c: 0, f: 2.6, packG: 1000, packTL: 380, aisle: 1, meat: 'chicken', animal: true, al: [] },
  tavuk_but:     { name: 'Kemiksiz tavuk but', kcal: 144, p: 19.6, c: 0, f: 7, packG: 1000, packTL: 285, aisle: 1, meat: 'chicken', animal: true, al: [] },
  kiyma:         { name: 'Dana kıyma (%15 yağ)', kcal: 215, p: 18.6, c: 0, f: 15, packG: 500, packTL: 460, aisle: 1, meat: 'beef', animal: true, al: [] },
  somon:         { name: 'Somon fileto', kcal: 208, p: 20, c: 0, f: 13, packG: 500, packTL: 560, aisle: 1, meat: 'fish', animal: true, al: ['balik'] },
  ton:           { name: 'Ton balığı (süzülmüş, konserve)', kcal: 116, p: 25.5, c: 0, f: 0.8, packG: 150, packTL: 125, aisle: 5, meat: 'fish', animal: true, al: ['balik'], packLabel: '2×75 g' },

  yumurta:       { name: 'Yumurta', kcal: 143, p: 12.6, c: 0.7, f: 9.5, packG: 900, packTL: 115, aisle: 2, animal: true, al: ['yumurta'], unit: { name: 'adet', g: 60 }, packLabel: '15\'li' },
  sut:           { name: 'Süt (tam yağlı)', kcal: 61, p: 3.2, c: 4.8, f: 3.3, packG: 1000, packTL: 55, aisle: 2, animal: true, al: ['sut'], packLabel: '1 L' },
  yogurt:        { name: 'Yoğurt', kcal: 61, p: 3.5, c: 4.7, f: 3.3, packG: 1000, packTL: 85, aisle: 2, animal: true, al: ['sut'] },
  suzme_yogurt:  { name: 'Süzme yoğurt (az yağlı)', kcal: 73, p: 10, c: 3.9, f: 1.9, packG: 1000, packTL: 190, aisle: 2, animal: true, al: ['sut'] },
  lor:           { name: 'Lor peyniri', kcal: 98, p: 11, c: 3.4, f: 4.3, packG: 500, packTL: 75, aisle: 2, animal: true, al: ['sut'] },
  beyaz_peynir:  { name: 'Beyaz peynir', kcal: 264, p: 14.2, c: 4.1, f: 21, packG: 500, packTL: 230, aisle: 2, animal: true, al: ['sut'] },
  kasar:         { name: 'Kaşar peyniri', kcal: 350, p: 25, c: 1.3, f: 27, packG: 400, packTL: 230, aisle: 2, animal: true, al: ['sut'] },
  kefir:         { name: 'Kefir', kcal: 52, p: 3.6, c: 4.5, f: 2, packG: 1000, packTL: 75, aisle: 2, animal: true, al: ['sut'], packLabel: '1 L' },
  tereyagi:      { name: 'Tereyağı', kcal: 717, p: 0.9, c: 0.1, f: 81, packG: 250, packTL: 170, aisle: 2, animal: true, al: ['sut'] },
  zeytin:        { name: 'Siyah zeytin', kcal: 145, p: 1, c: 3.8, f: 15, packG: 500, packTL: 170, aisle: 2, al: [] },
  tofu:          { name: 'Tofu', kcal: 144, p: 17.3, c: 2.8, f: 8.7, packG: 300, packTL: 130, aisle: 2, al: ['soya'] },

  pirinc:        { name: 'Pirinç (baldo)', kcal: 365, p: 7.1, c: 80, f: 0.7, packG: 1000, packTL: 95, aisle: 3, al: [] },
  bulgur:        { name: 'Pilavlık bulgur', kcal: 342, p: 12.3, c: 76, f: 1.3, packG: 1000, packTL: 60, aisle: 3, al: ['gluten'] },
  makarna:       { name: 'Makarna', kcal: 371, p: 13, c: 75, f: 1.5, packG: 500, packTL: 32, aisle: 3, al: ['gluten'] },
  yulaf:         { name: 'Yulaf ezmesi', kcal: 389, p: 16.9, c: 66, f: 6.9, packG: 500, packTL: 75, aisle: 3, al: ['gluten'] },
  kirmizi_mercimek: { name: 'Kırmızı mercimek', kcal: 358, p: 24.6, c: 63, f: 2.2, packG: 1000, packTL: 95, aisle: 3, al: [] },
  yesil_mercimek:   { name: 'Yeşil mercimek', kcal: 352, p: 24.6, c: 63, f: 1.1, packG: 1000, packTL: 105, aisle: 3, al: [] },
  nohut:         { name: 'Nohut (kuru)', kcal: 378, p: 20.5, c: 63, f: 6, packG: 1000, packTL: 115, aisle: 3, al: [] },
  kuru_fasulye:  { name: 'Kuru fasulye', kcal: 333, p: 23.6, c: 60, f: 0.8, packG: 1000, packTL: 145, aisle: 3, al: [] },
  soya_kiymasi:  { name: 'Soya kıyması', kcal: 330, p: 50, c: 30, f: 1, packG: 200, packTL: 75, aisle: 3, al: ['soya'] },
  un:            { name: 'Buğday unu', kcal: 364, p: 10.3, c: 76, f: 1, packG: 1000, packTL: 35, aisle: 3, al: ['gluten'] },

  ekmek:         { name: 'Tam buğday ekmeği', kcal: 252, p: 12.5, c: 43, f: 3.5, packG: 500, packTL: 40, aisle: 4, al: ['gluten'] },
  lavas:         { name: 'Lavaş', kcal: 275, p: 9, c: 55, f: 1.2, packG: 360, packTL: 45, aisle: 4, al: ['gluten'], packLabel: '6\'lı' },

  domates:       { name: 'Domates', kcal: 18, p: 0.9, c: 3.9, f: 0.2, packG: 1000, packTL: 45, aisle: 0, al: [] },
  salatalik:     { name: 'Salatalık', kcal: 15, p: 0.7, c: 3.6, f: 0.1, packG: 1000, packTL: 40, aisle: 0, al: [] },
  biber:         { name: 'Yeşil biber', kcal: 20, p: 0.9, c: 4.6, f: 0.2, packG: 1000, packTL: 65, aisle: 0, al: [] },
  sogan:         { name: 'Kuru soğan', kcal: 40, p: 1.1, c: 9.3, f: 0.1, packG: 1000, packTL: 25, aisle: 0, al: [] },
  sarimsak:      { name: 'Sarımsak', kcal: 149, p: 6.4, c: 33, f: 0.5, packG: 250, packTL: 45, aisle: 0, al: [] },
  patates:       { name: 'Patates', kcal: 77, p: 2, c: 17.5, f: 0.1, packG: 1000, packTL: 28, aisle: 0, al: [] },
  havuc:         { name: 'Havuç', kcal: 41, p: 0.9, c: 9.6, f: 0.2, packG: 1000, packTL: 30, aisle: 0, al: [] },
  kabak:         { name: 'Kabak', kcal: 17, p: 1.2, c: 3.1, f: 0.3, packG: 1000, packTL: 45, aisle: 0, al: [] },
  ispanak:       { name: 'Ispanak', kcal: 23, p: 2.9, c: 3.6, f: 0.4, packG: 1000, packTL: 55, aisle: 0, al: [] },
  brokoli:       { name: 'Brokoli', kcal: 34, p: 2.8, c: 6.6, f: 0.4, packG: 500, packTL: 55, aisle: 0, al: [] },
  mantar:        { name: 'Kültür mantarı', kcal: 22, p: 3.1, c: 3.3, f: 0.3, packG: 400, packTL: 55, aisle: 0, al: [] },
  patlican:      { name: 'Patlıcan', kcal: 25, p: 1, c: 5.9, f: 0.2, packG: 1000, packTL: 50, aisle: 0, al: [] },
  marul:         { name: 'Marul', kcal: 15, p: 1.4, c: 2.9, f: 0.2, packG: 400, packTL: 30, aisle: 0, al: [], packLabel: '1 adet' },
  maydanoz:      { name: 'Maydanoz', kcal: 36, p: 3, c: 6.3, f: 0.8, packG: 100, packTL: 15, aisle: 0, al: [], packLabel: '1 demet' },
  limon:         { name: 'Limon', kcal: 29, p: 1.1, c: 9.3, f: 0.3, packG: 1000, packTL: 55, aisle: 0, al: [] },
  muz:           { name: 'Muz', kcal: 89, p: 1.1, c: 22.8, f: 0.3, packG: 1000, packTL: 95, aisle: 0, al: [] },
  elma:          { name: 'Elma', kcal: 52, p: 0.3, c: 13.8, f: 0.2, packG: 1000, packTL: 45, aisle: 0, al: [] },

  orman_meyvesi: { name: 'Dondurulmuş orman meyvesi', kcal: 50, p: 0.7, c: 12, f: 0.3, packG: 500, packTL: 110, aisle: 7, al: [] },
  bezelye:       { name: 'Dondurulmuş bezelye', kcal: 77, p: 5.2, c: 13.6, f: 0.4, packG: 500, packTL: 55, aisle: 7, al: [] },

  salca:         { name: 'Domates salçası', kcal: 82, p: 4.3, c: 18.9, f: 0.5, packG: 830, packTL: 115, aisle: 5, al: [] },
  bal:           { name: 'Bal', kcal: 304, p: 0.3, c: 82, f: 0, packG: 450, packTL: 260, aisle: 5, al: [] },
  tahin:         { name: 'Tahin', kcal: 595, p: 17, c: 21, f: 54, packG: 300, packTL: 120, aisle: 5, al: ['susam'] },
  fistik_ezmesi: { name: 'Fıstık ezmesi', kcal: 588, p: 25, c: 20, f: 50, packG: 340, packTL: 150, aisle: 6, al: ['yerfistigi'] },
  ceviz:         { name: 'Ceviz içi', kcal: 654, p: 15.2, c: 13.7, f: 65, packG: 200, packTL: 130, aisle: 6, al: ['kuruyemis'] },
  zeytinyagi:    { name: 'Zeytinyağı', kcal: 884, p: 0, c: 0, f: 100, packG: 1000, packTL: 480, aisle: 6, al: [], packLabel: '1 L' },
};

// Marketler: fiyat çarpanı (indirim marketleri daha ucuz). Tahminidir.
const STORES = [
  { id: 'bim', name: 'BİM', mult: 0.92, color: '#e30613' },
  { id: 'a101', name: 'A101', mult: 0.93, color: '#00a0e3' },
  { id: 'sok', name: 'ŞOK', mult: 0.95, color: '#ffcc00' },
  { id: 'migros', name: 'Migros', mult: 1.08, color: '#ff7f00' },
  { id: 'carrefoursa', name: 'CarrefourSA', mult: 1.05, color: '#004e9f' },
  { id: 'hakmar', name: 'Hakmar', mult: 0.96, color: '#d71920' },
  { id: 'file', name: 'File', mult: 0.97, color: '#6cb33f' },
  { id: 'metro', name: 'Metro', mult: 0.98, color: '#003d7c' },
  { id: 'macrocenter', name: 'Macrocenter', mult: 1.3, color: '#1d1d1b' },
];

// type: 'breakfast' | 'main' | 'snack'
// ingredients: 1 porsiyon için gram
const RECIPES = [
  // ---------- KAHVALTI ----------
  { id: 'menemen', name: 'Menemen', emoji: '🍳', type: 'breakfast', minutes: 15,
    ing: { yumurta: 120, domates: 150, biber: 60, zeytinyagi: 8, ekmek: 60 },
    steps: ['Biberleri doğrayıp zeytinyağında 3-4 dakika soteleyin.', 'Rendelenmiş domatesi ekleyip suyunu çekene kadar pişirin.', 'Yumurtaları kırın, hafifçe karıştırarak kıvam alana kadar pişirin.', 'Ekmekle servis edin.'] },
  { id: 'yulaf_lapasi', name: 'Muzlu cevizli yulaf lapası', emoji: '🥣', type: 'breakfast', minutes: 8,
    ing: { yulaf: 60, sut: 250, muz: 100, ceviz: 10 },
    steps: ['Yulafı sütle küçük bir tencereye alın.', 'Kısık ateşte 4-5 dakika karıştırarak pişirin.', 'Dilimlenmiş muz ve cevizle servis edin.'] },
  { id: 'yogurt_kase', name: 'Orman meyveli süzme yoğurt kasesi', emoji: '🫐', type: 'breakfast', minutes: 5, batchable: true,
    ing: { suzme_yogurt: 250, orman_meyvesi: 100, yulaf: 30, bal: 10, ceviz: 10 },
    steps: ['Meyveleri bir gece önceden buzdolabında çözdürün.', 'Süzme yoğurdu kaseye alın.', 'Üzerine meyve, yulaf, ceviz ve bal ekleyin.'] },
  { id: 'lor_tabagi', name: 'Lorlu kahvaltı tabağı', emoji: '🥗', type: 'breakfast', minutes: 10,
    ing: { lor: 120, yumurta: 60, domates: 100, salatalik: 100, zeytin: 20, ekmek: 60 },
    steps: ['Yumurtayı 8 dakika haşlayın.', 'Domates ve salatalığı doğrayın.', 'Lor, zeytin ve ekmekle tabağı hazırlayın.'] },
  { id: 'ispanakli_omlet', name: 'Ispanaklı peynirli omlet', emoji: '🥬', type: 'breakfast', minutes: 10,
    ing: { yumurta: 180, ispanak: 80, beyaz_peynir: 30, tereyagi: 5, ekmek: 40 },
    steps: ['Ispanağı tereyağında 1-2 dakika söndürün.', 'Çırpılmış yumurtayı dökün.', 'Peyniri ufalayıp ekleyin, katlayıp servis edin.'] },
  { id: 'fistik_tost', name: 'Fıstık ezmeli muzlu tost & süt', emoji: '🍌', type: 'breakfast', minutes: 5,
    ing: { ekmek: 80, fistik_ezmesi: 25, muz: 100, sut: 200 },
    steps: ['Ekmekleri kızartın.', 'Fıstık ezmesini sürüp muz dilimlerini dizin.', 'Bir bardak sütle servis edin.'] },
  { id: 'tofu_scramble', name: 'Sebzeli tofu karışık', emoji: '🌱', type: 'breakfast', minutes: 12,
    ing: { tofu: 200, domates: 100, biber: 50, ispanak: 50, zeytinyagi: 8, ekmek: 60 },
    steps: ['Biberi zeytinyağında soteleyin.', 'Tofuyu elinizle ufalayıp ekleyin, 4 dakika çevirin.', 'Domates ve ıspanağı ekleyip 2 dakika daha pişirin.', 'Ekmekle servis edin.'] },
  { id: 'tahinli_yulaf', name: 'Tahinli meyveli gece yulafı', emoji: '🥄', type: 'breakfast', minutes: 5, batchable: true,
    ing: { yulaf: 70, muz: 100, tahin: 15, orman_meyvesi: 80 },
    steps: ['Yulafı 150 ml suyla kavanoza koyun.', 'Ezilmiş muz ve tahini karıştırın.', 'Üzerine meyve ekleyip bir gece buzdolabında bekletin.'] },
  { id: 'kasarli_tost', name: 'Kaşarlı tost & haşlanmış yumurta', emoji: '🥪', type: 'breakfast', minutes: 10,
    ing: { ekmek: 80, kasar: 30, yumurta: 120, domates: 80 },
    steps: ['Yumurtaları 8 dakika haşlayın.', 'Ekmeklerin arasına kaşar koyup tost makinesinde kızartın.', 'Domatesle servis edin.'] },

  // ---------- ANA YEMEK (öğle / akşam) ----------
  { id: 'tavuk_sote', name: 'Tavuk sote & bulgur pilavı', emoji: '🍗', type: 'main', minutes: 30,
    ing: { tavuk_gogus: 180, biber: 80, domates: 100, sogan: 50, zeytinyagi: 10, bulgur: 70 },
    steps: ['Bulguru 1,5 katı suyla 15 dakika pişirip demlendirin.', 'Kuşbaşı doğranmış tavuğu zeytinyağında suyunu çekene dek kavurun.', 'Soğan ve biberi ekleyin, 5 dakika soteleyin.', 'Domatesi ekleyip 5 dakika daha pişirin.'] },
  { id: 'firin_tavuk', name: 'Fırında tavuk but & patates', emoji: '🍠', type: 'main', minutes: 45,
    ing: { tavuk_but: 180, patates: 250, havuc: 80, zeytinyagi: 10 },
    steps: ['Fırını 200°C\'ye ısıtın.', 'Patates ve havucu iri doğrayın.', 'Tavuk ve sebzeleri zeytinyağı ve baharatla harmanlayın.', 'Tepsiye yayıp 40 dakika pişirin.'] },
  { id: 'mercimek_corbasi', name: 'Mercimek çorbası & yoğurt', emoji: '🥣', type: 'main', minutes: 35,
    ing: { kirmizi_mercimek: 80, sogan: 40, havuc: 40, tereyagi: 5, ekmek: 60, yogurt: 150 },
    steps: ['Soğan ve havucu tereyağında kavurun.', 'Yıkanmış mercimeği ve 4 katı suyu ekleyin.', '25 dakika pişirip blenderdan geçirin.', 'Ekmek ve yoğurtla servis edin.'] },
  { id: 'kuru_fasulye', name: 'Kuru fasulye & pirinç pilavı', emoji: '🫘', type: 'main', minutes: 60,
    ing: { kuru_fasulye: 90, sogan: 40, salca: 15, zeytinyagi: 8, pirinc: 60, yogurt: 100 },
    steps: ['Fasulyeyi bir gece önceden ıslatın.', 'Soğanı zeytinyağında kavurup salçayı ekleyin.', 'Fasulye ve sıcak suyu ekleyip 45 dakika (düdüklüde 20) pişirin.', 'Pilavı ayrı pişirip yoğurtla servis edin.'] },
  { id: 'nohut', name: 'Nohut yemeği & bulgur pilavı', emoji: '🍲', type: 'main', minutes: 50,
    ing: { nohut: 90, sogan: 40, salca: 15, zeytinyagi: 8, bulgur: 60, yogurt: 150 },
    steps: ['Nohudu bir gece önceden ıslatın.', 'Soğanı kavurup salçayı ekleyin.', 'Nohut ve suyu ekleyip yumuşayana kadar pişirin.', 'Bulgur pilavı ve yoğurtla servis edin.'] },
  { id: 'kofte', name: 'Izgara köfte & çoban salata', emoji: '🥩', type: 'main', minutes: 30,
    ing: { kiyma: 160, sogan: 30, ekmek: 20, domates: 100, salatalik: 100, biber: 40, bulgur: 50 },
    steps: ['Kıymayı rendelenmiş soğan, bayat ekmek ve baharatla yoğurun.', 'Köfte şekli verip tavada veya ızgarada pişirin.', 'Domates, salatalık ve biberle salata yapın.', 'Bulgur pilavıyla servis edin.'] },
  { id: 'ton_makarna', name: 'Ton balıklı makarna salatası', emoji: '🐟', type: 'main', minutes: 15,
    ing: { makarna: 80, ton: 150, domates: 100, salatalik: 80, biber: 40, zeytinyagi: 8, limon: 15 },
    steps: ['Makarnayı haşlayıp soğuk sudan geçirin.', 'Sebzeleri küp doğrayın.', 'Süzülmüş ton balığını ekleyin.', 'Zeytinyağı ve limonla harmanlayın.'] },
  { id: 'kiymali_makarna', name: 'Kıymalı makarna & yoğurt', emoji: '🍝', type: 'main', minutes: 25,
    ing: { makarna: 90, kiyma: 120, salca: 15, sogan: 40, yogurt: 100 },
    steps: ['Makarnayı haşlayın.', 'Soğanı ve kıymayı kavurun, salçayı ekleyin.', 'Biraz su ekleyip 5 dakika pişirin.', 'Makarnayla karıştırıp yoğurtla servis edin.'] },
  { id: 'somon', name: 'Fırında somon & brokoli & patates', emoji: '🐠', type: 'main', minutes: 30,
    ing: { somon: 170, brokoli: 150, patates: 200, zeytinyagi: 8, limon: 20 },
    steps: ['Fırını 200°C\'ye ısıtın.', 'Patatesleri dilimleyip 15 dakika önden pişirin.', 'Somon ve brokoliyi ekleyip 15 dakika daha pişirin.', 'Limonla servis edin.'] },
  { id: 'mercimek_salata', name: 'Yeşil mercimek salatası', emoji: '🥙', type: 'main', minutes: 30,
    ing: { yesil_mercimek: 80, domates: 100, salatalik: 80, maydanoz: 15, sogan: 20, zeytinyagi: 10, limon: 20 },
    steps: ['Mercimeği diri kalacak şekilde 20 dakika haşlayıp süzün.', 'Sebzeleri ve maydanozu ince doğrayın.', 'Zeytinyağı, limon ve tuzla harmanlayın.'] },
  { id: 'tavuk_durum', name: 'Tavuklu lavaş dürüm', emoji: '🌯', type: 'main', minutes: 20,
    ing: { tavuk_gogus: 160, lavas: 90, domates: 80, marul: 40, yogurt: 60, sogan: 20 },
    steps: ['Tavuğu ince şerit doğrayıp baharatla tavada pişirin.', 'Lavaşa yoğurt sürün.', 'Tavuk, marul, domates ve soğanı koyup sarın.'] },
  { id: 'soya_makarna', name: 'Soya kıymalı makarna', emoji: '🍝', type: 'main', minutes: 25,
    ing: { soya_kiymasi: 50, makarna: 90, salca: 20, sogan: 40, zeytinyagi: 10, biber: 50 },
    steps: ['Soya kıymasını sıcak suda 10 dakika bekletip süzün.', 'Soğan ve biberi kavurun, soya kıymasını ve salçayı ekleyin.', 'Haşlanmış makarnayla karıştırın.'] },
  { id: 'mantar_pilav', name: 'Mantar sote & pirinç pilavı', emoji: '🍄', type: 'main', minutes: 25,
    ing: { mantar: 200, sogan: 40, tereyagi: 8, pirinc: 70, yogurt: 150 },
    steps: ['Pirinci pilav olarak pişirin.', 'Mantarları yüksek ateşte tereyağında soteleyin.', 'Soğanı ekleyip 3 dakika daha pişirin.', 'Yoğurtla servis edin.'] },
  { id: 'mucver', name: 'Mücver & cacık', emoji: '🥒', type: 'main', minutes: 30,
    ing: { kabak: 250, yumurta: 120, un: 30, beyaz_peynir: 40, maydanoz: 10, zeytinyagi: 15, yogurt: 150, salatalik: 60 },
    steps: ['Kabağı rendeleyip suyunu sıkın.', 'Yumurta, un, peynir ve maydanozla karıştırın.', 'Az yağda kaşık kaşık kızartın veya fırında pişirin.', 'Yoğurt ve salatalıkla cacık yapın.'] },
  { id: 'kiymali_kabak', name: 'Kıymalı kabak yemeği', emoji: '🥘', type: 'main', minutes: 35,
    ing: { kabak: 300, kiyma: 110, sogan: 40, domates: 100, pirinc: 15, yogurt: 120, ekmek: 50 },
    steps: ['Soğan ve kıymayı kavurun.', 'Domatesi ekleyin.', 'Doğranmış kabak, pirinç ve yarım bardak suyu ekleyip 20 dakika pişirin.', 'Yoğurt ve ekmekle servis edin.'] },
  { id: 'tavuklu_bulgur', name: 'Tavuklu bulgur pilavı & cacık', emoji: '🍛', type: 'main', minutes: 35,
    ing: { tavuk_but: 150, bulgur: 80, domates: 60, biber: 40, zeytinyagi: 8, yogurt: 150, salatalik: 60 },
    steps: ['Tavuğu küçük doğrayıp kavurun.', 'Biber ve domatesi ekleyin.', 'Bulgur ve 1,5 katı suyu ekleyip 15 dakika pişirin.', 'Cacıkla servis edin.'] },
  { id: 'firin_sebze', name: 'Fırın sebze & lor', emoji: '🍆', type: 'main', minutes: 40,
    ing: { patlican: 150, kabak: 150, biber: 80, domates: 100, zeytinyagi: 12, lor: 150, ekmek: 50 },
    steps: ['Sebzeleri iri doğrayın.', 'Zeytinyağı ve baharatla harmanlayıp 200°C\'de 30 dakika pişirin.', 'Üzerine lor serpip 5 dakika daha fırınlayın.'] },
  { id: 'nohutlu_ispanak', name: 'Nohutlu ıspanak & bulgur', emoji: '🥬', type: 'main', minutes: 30,
    ing: { ispanak: 250, nohut: 60, sogan: 40, salca: 10, zeytinyagi: 10, bulgur: 60 },
    steps: ['Haşlanmış nohudu hazırlayın (veya önceden pişirin).', 'Soğanı zeytinyağında kavurup salçayı ekleyin.', 'Ispanak ve nohudu ekleyip 10 dakika pişirin.', 'Bulgur pilavıyla servis edin.'] },
  { id: 'ton_salata', name: 'Ton balıklı yumurtalı salata', emoji: '🥗', type: 'main', minutes: 15,
    ing: { ton: 150, marul: 100, domates: 100, salatalik: 100, yumurta: 60, zeytinyagi: 10, limon: 15, zeytin: 20 },
    steps: ['Yumurtayı haşlayın.', 'Marul, domates ve salatalığı doğrayın.', 'Ton balığı, zeytin ve yumurtayı ekleyin.', 'Zeytinyağı ve limonla servis edin.'] },
  { id: 'izgara_tavuk', name: 'Izgara tavuk & brokoli & mantar', emoji: '🥦', type: 'main', minutes: 25,
    ing: { tavuk_gogus: 200, brokoli: 200, mantar: 100, zeytinyagi: 10, yogurt: 100 },
    steps: ['Tavuğu baharatlayıp ızgara tavada her yüzünü 5-6 dakika pişirin.', 'Brokoliyi 5 dakika buharda pişirin.', 'Mantarı soteleyin.', 'Yoğurtla servis edin.'] },
  { id: 'tofu_sote', name: 'Tofu sebze sote & pirinç', emoji: '🍚', type: 'main', minutes: 25,
    ing: { tofu: 200, brokoli: 100, biber: 80, havuc: 60, zeytinyagi: 10, pirinc: 70 },
    steps: ['Pirinci pişirin.', 'Tofuyu küp doğrayıp kızarana kadar çevirin.', 'Sebzeleri ekleyip 6-7 dakika yüksek ateşte soteleyin.'] },
  { id: 'oturtma', name: 'Kıymalı patates oturtma', emoji: '🥔', type: 'main', minutes: 45,
    ing: { patates: 250, kiyma: 130, domates: 100, biber: 40, salca: 10 },
    steps: ['Patatesleri dilimleyip tepsiye dizin.', 'Kıymayı salça ve biberle kavurup üzerine yayın.', 'Domates dilimleri ve yarım bardak su ekleyin.', '200°C\'de 35 dakika pişirin.'] },
  { id: 'bezelyeli_tavuk', name: 'Bezelyeli tavuk', emoji: '🫛', type: 'main', minutes: 35,
    ing: { tavuk_gogus: 150, bezelye: 150, havuc: 60, patates: 100, sogan: 30, zeytinyagi: 8, salca: 10 },
    steps: ['Tavuğu ve soğanı kavurun.', 'Salçayı ekleyin.', 'Bezelye, havuç, patates ve 1 bardak su ekleyip 25 dakika pişirin.'] },

  { id: 'mercimek_koftesi', name: 'Mercimek köftesi & marul', emoji: '🥬', type: 'main', minutes: 40,
    ing: { kirmizi_mercimek: 70, bulgur: 50, sogan: 40, salca: 15, zeytinyagi: 10, maydanoz: 15, marul: 80, limon: 15 },
    steps: ['Mercimeği 2 katı suyla suyunu çekene dek haşlayın.', 'Sıcakken bulguru ekleyip kapağı kapalı 20 dakika bekletin.', 'Kavrulmuş soğan, salça ve maydanozla yoğurun.', 'Şekil verip marul yapraklarıyla, limonla servis edin.'] },
  { id: 'piyaz', name: 'Fasulye piyazı & tahinli sos', emoji: '🫘', type: 'main', minutes: 20,
    ing: { kuru_fasulye: 90, sogan: 40, domates: 100, maydanoz: 15, zeytinyagi: 10, tahin: 15, limon: 20 },
    steps: ['Haşlanmış fasulyeyi hazırlayın (önceden pişirilebilir).', 'Soğanı piyazlık doğrayın, domates ve maydanozla karıştırın.', 'Tahin, limon ve az suyla sos yapın.', 'Hepsini harmanlayın.'] },

  // ---------- ATIŞTIRMALIK (yalnızca senin için, protein tamamlayıcı) ----------
  { id: 's_suzme', name: 'Süzme yoğurt', emoji: '🥛', type: 'snack', minutes: 1, ing: { suzme_yogurt: 200 }, steps: ['Bir kaseye alın; isterseniz tarçın ekleyin.'] },
  { id: 's_lor', name: 'Domatesli lor', emoji: '🧀', type: 'snack', minutes: 2, ing: { lor: 150, domates: 80 }, steps: ['Loru domatesle servis edin.'] },
  { id: 's_kefir', name: 'Kefir', emoji: '🥤', type: 'snack', minutes: 1, ing: { kefir: 300 }, steps: ['Soğuk servis edin.'] },
  { id: 's_yumurta', name: 'Haşlanmış yumurta', emoji: '🥚', type: 'snack', minutes: 10, ing: { yumurta: 120 }, steps: ['8-9 dakika haşlayın, soğuk suya alın.'] },
  { id: 's_ton', name: 'Limonlu ton balığı', emoji: '🐟', type: 'snack', minutes: 2, ing: { ton: 75, limon: 10 }, steps: ['Süzülmüş ton balığına limon sıkın.'] },
  { id: 's_tofu', name: 'Fırında baharatlı tofu', emoji: '🌱', type: 'snack', minutes: 20, ing: { tofu: 150 }, steps: ['Tofuyu küp doğrayıp baharatlayın, 200°C\'de 18 dakika pişirin.'] },
  { id: 's_humus', name: 'Humus & havuç', emoji: '🥕', type: 'snack', minutes: 5, ing: { nohut: 50, tahin: 10, limon: 10, havuc: 100 }, steps: ['Haşlanmış nohudu tahin ve limonla ezin.', 'Havuç çubuklarıyla servis edin.'] },
];

const DIETS = [
  { id: 'hepsi', name: 'Her şeyi yerim' },
  { id: 'vejetaryen', name: 'Vejetaryen' },
  { id: 'vegan', name: 'Vegan' },
  { id: 'pesketaryen', name: 'Pesketaryen' },
  { id: 'kirmizi_et_yok', name: 'Kırmızı et yok' },
  { id: 'dusuk_karb', name: 'Düşük karbonhidrat' },
];

// Tercih etiketleri (kaydırmalı "Nasıl bir hafta istersin?" kartları için) ve gereken mutfak aletleri
const RECIPE_TAGS = {
  menemen: ['ev'], yulaf_lapasi: ['ev'], yogurt_kase: ['soguk', 'toplu'], lor_tabagi: ['ev', 'soguk'],
  ispanakli_omlet: ['ev', 'hafif'], fistik_tost: ['dunya'], tofu_scramble: ['dunya'], tahinli_yulaf: ['soguk', 'toplu'], kasarli_tost: ['ev'],
  tavuk_sote: ['ev', 'toplu'], firin_tavuk: ['firin', 'ev', 'toplu'], mercimek_corbasi: ['ev', 'bakliyat', 'toplu'],
  kuru_fasulye: ['ev', 'bakliyat', 'toplu'], nohut: ['ev', 'bakliyat', 'toplu'], kofte: ['ev', 'hafif'],
  ton_makarna: ['soguk', 'dunya'], kiymali_makarna: ['ev', 'dunya'], somon: ['firin', 'hafif'],
  mercimek_salata: ['soguk', 'bakliyat', 'zeytinyagli', 'hafif'], tavuk_durum: ['soguk', 'dunya'], soya_makarna: ['dunya'],
  mantar_pilav: ['ev'], mucver: ['ev', 'zeytinyagli'], kiymali_kabak: ['ev', 'toplu'], tavuklu_bulgur: ['ev', 'toplu'],
  firin_sebze: ['firin', 'zeytinyagli', 'hafif'], nohutlu_ispanak: ['ev', 'bakliyat', 'zeytinyagli'], ton_salata: ['soguk', 'hafif'],
  izgara_tavuk: ['hafif'], tofu_sote: ['dunya'], oturtma: ['firin', 'ev', 'toplu'], bezelyeli_tavuk: ['ev', 'toplu'],
  mercimek_koftesi: ['soguk', 'bakliyat', 'toplu'], piyaz: ['soguk', 'bakliyat', 'zeytinyagli'],
};
const RECIPE_NEEDS = { firin_tavuk: ['firin'], somon: ['firin'], firin_sebze: ['firin'], oturtma: ['firin'], s_tofu: ['firin'] };
for (const r of RECIPES) {
  r.tags = (RECIPE_TAGS[r.id] || []).slice();
  if (r.minutes <= 20 && r.type !== 'snack') r.tags.push('hizli');
  r.needs = RECIPE_NEEDS[r.id] || [];
}

const PREFS = [
  { id: 'ev', name: 'Ev yemeği', emoji: '🍲', d: 'Anne usulü tencere yemekleri' },
  { id: 'toplu', name: 'Toplu pişirmeye uygun', emoji: '🥘', d: 'Bir kez pişir, birkaç öğün ye' },
  { id: 'hizli', name: 'Hızlı ve kolay', emoji: '⚡', d: '20 dakikada masada' },
  { id: 'firin', name: 'Fırın yemekleri', emoji: '🔥', d: 'Tepsiye diz, fırına ver' },
  { id: 'hafif', name: 'Hafif & ızgara', emoji: '🥗', d: 'Izgara, salata, sebze' },
  { id: 'bakliyat', name: 'Bakliyat', emoji: '🫘', d: 'Mercimek, nohut, fasulye' },
  { id: 'zeytinyagli', name: 'Zeytinyağlı & Akdeniz', emoji: '🫒', d: 'Bol sebze, zeytinyağı' },
  { id: 'dunya', name: 'Dünya mutfağı', emoji: '🌯', d: 'Makarna, dürüm, tofu' },
];

const EQUIPMENT = [
  { id: 'ocak', name: 'Ocak', emoji: '🍳' },
  { id: 'firin', name: 'Fırın', emoji: '♨️' },
  { id: 'airfryer', name: 'Airfryer', emoji: '🍟' },
  { id: 'izgara', name: 'Izgara / tava', emoji: '🥩' },
  { id: 'mikrodalga', name: 'Mikrodalga', emoji: '📡' },
  { id: 'blender', name: 'Blender', emoji: '🌀' },
];

// Getir'de arama: q = arama kelimesi, must = ürün adında olmalı, not = ürün adında olmamalı (küçük harf, Türkçe)
const GETIR = {
  tavuk_gogus: { q: 'piliç bonfile', must: 'bonfile|göğüs|fileto', not: 'tatlı|muhallebi|eker|oetker|tavukgöğsü|puding|sufle|kanat' },
  tavuk_but: { q: 'piliç but', must: 'but', not: 'kanat|tatlı' },
  kiyma: { q: 'dana kıyma', must: 'kıyma', not: 'kuzu|tavuk|piliç|soya|hindi' },
  somon: { q: 'somon fileto', must: 'somon', not: 'füme|kedi|mama|köpek' },
  ton: { q: 'ton balığı', must: 'ton', not: 'kedi|mama|köpek|salata|sandviç' },
  yumurta: { q: 'yumurta', must: 'yumurta', not: 'çikolata|kinder|sürpriz|makarna|oyuncak|şeker|boya|kitty|kalp|ozmo|bıldırcın|toz' },
  sut: { q: 'günlük süt', must: 'süt', not: 'çikolata|kakao|kahve|laktozsuz|bebek|devam|puding|sütlaç|toz|keçi|badem|yulaf|soya|meyveli|muz|çilek|protein|krema|reçel|tatlı' },
  yogurt: { q: 'yoğurt', must: 'yoğurt', not: 'süzme|meyve|içecek|ayran|kefir|çilek|grek|greek|protein|kaymaklı|mama|ananas|hurma|chia|probiyotik|quark|vanilya|muz|kayısı' },
  suzme_yogurt: { q: 'süzme yoğurt', must: 'süzme|grek|greek', not: 'meyve|çilek|bal|kakao' },
  lor: { q: 'lor peyniri', must: 'lor', not: 'tatlı' },
  beyaz_peynir: { q: 'beyaz peynir', must: 'beyaz peynir|beyaz peyniri|inek peyniri', not: 'labne|krem|light|eritme' },
  kasar: { q: 'kaşar peyniri', must: 'kaşar', not: 'eritme|sos|cips|kraker' },
  kefir: { q: 'kefir', must: 'kefir', not: 'meyve|çilek|vişne|mango|muz' },
  tereyagi: { q: 'tereyağı', must: 'tereya', not: 'kurabiye|bisküvi|kruvasan|sos' },
  zeytin: { q: 'siyah zeytin', must: 'zeytin', not: 'yeşil|ezme|yağ|kırma' },
  tofu: { q: 'tofu', must: 'tofu' },
  pirinc: { q: 'baldo pirinç', must: 'pirinç', not: 'patlak|unu|sirke|kek|cips|noodle|keki|sütlü' },
  bulgur: { q: 'pilavlık bulgur', must: 'bulgur', not: 'köftelik|çiğ köfte' },
  makarna: { q: 'makarna', must: 'makarna|spagetti|penne|fiyonk|burgu|kalem|erişte', not: 'hazır|sos|bardak|noodle|salata|ramen' },
  yulaf: { q: 'yulaf ezmesi', must: 'yulaf', not: 'bar|bisküvi|gofret|içecek|süt|granola|kurabiye|bebek' },
  kirmizi_mercimek: { q: 'kırmızı mercimek', must: 'kırmızı mercimek', not: 'çorba|cips|makarna' },
  yesil_mercimek: { q: 'yeşil mercimek', must: 'yeşil mercimek', not: 'konserve|haşlanmış|salata' },
  nohut: { q: 'nohut', must: 'nohut', not: 'leblebi|cips|humus|makarna|unu' },
  kuru_fasulye: { q: 'kuru fasulye', must: 'fasulye', not: 'taze|barbunya|börülce|konserve|haşlanmış|pilaki' },
  soya_kiymasi: { q: 'soya kıyması', must: 'soya', not: 'sos|süt|içecek' },
  un: { q: 'buğday unu', must: 'un\\b|unu', not: 'mısır|pirinç|galeta|kek|nohut|badem|hindistan|yulaf' },
  ekmek: { q: 'tam buğday ekmeği', must: 'ekmek|ekmeği', not: 'galeta|kraker|kızarmış|çubuk|kırıntı|unu' },
  lavas: { q: 'lavaş', must: 'lavaş|tortilla|dürüm', not: 'cips' },
  domates: { q: 'domates', must: 'domates', not: 'salça|cherry|kokteyl|kurutulmuş|kuru|konserve|püre|sos|rende|doğranmış|ketçap|çorba|suyu' },
  salatalik: { q: 'salatalık', must: 'salatalık', not: 'turşu' },
  biber: { q: 'sivri biber', must: 'biber', not: 'toz|pul|isot|salça|közlenmiş|turşu|kırmızı|dolma|sos|cips|karabiber' },
  sogan: { q: 'kuru soğan', must: 'soğan', not: 'taze|mor|halka|toz|cips|granül' },
  sarimsak: { q: 'sarımsak', must: 'sarımsak', not: 'toz|granül|sos|turşu|ekmek|mayonez' },
  patates: { q: 'patates', must: 'patates', not: 'cips|dondurulmuş|kızartma|püre|tatlı|parmak|elma dilim|baharat' },
  havuc: { q: 'havuç', must: 'havuç', not: 'suyu|mama|rende|kek|turşu' },
  kabak: { q: 'kabak', must: 'kabak', not: 'bal kabağı|balkabağı|çekirdek|tatlı' },
  ispanak: { q: 'ıspanak', must: 'ıspanak', not: 'börek|pizza|pide|mama|makarna' },
  brokoli: { q: 'brokoli', must: 'brokoli', not: 'çorba|mama' },
  mantar: { q: 'kültür mantarı', must: 'mantar', not: 'konserve|kurutulmuş|istiridye|shiitake|çorba|sos' },
  patlican: { q: 'patlıcan', must: 'patlıcan', not: 'közlenmiş|turşu|salata|kızartma|ezme|reçel' },
  marul: { q: 'marul', must: 'marul|göbek|iceberg|kıvırcık', not: 'salata sos' },
  maydanoz: { q: 'maydanoz', must: 'maydanoz', not: 'kurutulmuş|kuru' },
  limon: { q: 'limon', must: 'limon', not: 'suyu|sos|tuzu|aroma|çay|kolonya|sos|limonata|soda|şeker|gazoz|deterjan|sabun' },
  muz: { q: 'muz', must: 'muz', not: 'cips|kurutulmuş|aroma|süt|mama|püre|kek' },
  elma: { q: 'elma', must: 'elma', not: 'suyu|cips|kuru|sirke|püre|mama|çayı|aroma' },
  orman_meyvesi: { q: 'dondurulmuş orman meyvesi', must: 'orman meyve|karışık meyve|frambuaz|yaban mersini|böğürtlen|çilek', not: 'reçel|aroma|çay|yoğurt|dondurma|kek' },
  bezelye: { q: 'dondurulmuş bezelye', must: 'bezelye', not: 'konserve' },
  salca: { q: 'domates salçası', must: 'salça', not: 'biber' },
  bal: { q: 'süzme bal', must: '\\bbal\\b|balı', not: 'balık|kabağı|balsamik|lokum|bar' },
  tahin: { q: 'tahin', must: 'tahin', not: 'helva|pekmez|kakao' },
  fistik_ezmesi: { q: 'fıstık ezmesi', must: 'fıstık ezmesi|fıstık ezme', not: 'bar|bisküvi|kurabiye' },
  ceviz: { q: 'ceviz içi', must: 'ceviz', not: 'reçel|baklava|kek|çikolata|lokum|sucuk' },
  zeytinyagi: { q: 'zeytinyağı', must: 'zeytinyağ', not: 'sabun|şampuan|krem|ton|sardalya|dolma' },
};

// ======================================================================
// v3: kilo hedefi, ara öğünler, salatalar, tek kişilik pratik Türk mutfağı
// Besin değerleri 100 g başına (USDA FoodData Central / TürKomp'a yakın yuvarlanmış).
// Fiyatlar Aralık 2026 tahminidir; Profil → "Verileri doğrula" ile Gemini + Google Arama'dan güncellenebilir.
// ======================================================================
Object.assign(INGREDIENTS, {
  simit:         { name: 'Simit', kcal: 300, p: 10, c: 55, f: 5, packG: 110, packTL: 22, aisle: 4, al: ['gluten', 'susam'], unit: { name: 'adet', g: 110 }, packLabel: '1 adet' },
  beyaz_ekmek:   { name: 'Ekmek (somun)', kcal: 265, p: 9, c: 49, f: 3.2, packG: 250, packTL: 18, aisle: 4, al: ['gluten'], packLabel: '1 somun' },
  ucgen_peynir:  { name: 'Üçgen peynir', kcal: 250, p: 10, c: 5, f: 21, packG: 100, packTL: 75, aisle: 2, animal: true, al: ['sut'], unit: { name: 'üçgen', g: 12.5 }, packLabel: '8\'li' },
  sucuk:         { name: 'Dana sucuk', kcal: 400, p: 17, c: 2, f: 36, packG: 250, packTL: 330, aisle: 1, meat: 'beef', animal: true, al: [] },
  manti:         { name: 'Kuru mantı (hazır)', kcal: 370, p: 13, c: 65, f: 6, packG: 500, packTL: 140, aisle: 3, meat: 'beef', animal: true, al: ['gluten', 'yumurta'] },
  misir:         { name: 'Mısır konservesi', kcal: 81, p: 2.3, c: 16, f: 1.2, packG: 220, packTL: 55, aisle: 5, al: [], packLabel: '1 kutu' },
  pekmez:        { name: 'Üzüm pekmezi', kcal: 290, p: 0.5, c: 72, f: 0.1, packG: 700, packTL: 160, aisle: 5, al: [] },
  nar_eksisi:    { name: 'Nar ekşisi', kcal: 250, p: 0.5, c: 62, f: 0, packG: 330, packTL: 95, aisle: 5, al: [], packLabel: '330 ml' },
  findik:        { name: 'Fındık içi', kcal: 628, p: 15, c: 16.7, f: 60.8, packG: 200, packTL: 300, aisle: 6, al: ['kuruyemis'] },
  badem:         { name: 'Badem', kcal: 579, p: 21.2, c: 21.6, f: 49.9, packG: 200, packTL: 230, aisle: 6, al: ['kuruyemis'] },
  kuru_kayisi:   { name: 'Kuru kayısı', kcal: 241, p: 3.4, c: 62.6, f: 0.5, packG: 200, packTL: 150, aisle: 6, al: ['sulfit'] },
  kuru_uzum:     { name: 'Kuru üzüm', kcal: 299, p: 3.1, c: 79, f: 0.5, packG: 250, packTL: 90, aisle: 6, al: [] },
  portakal:      { name: 'Portakal', kcal: 47, p: 0.9, c: 11.8, f: 0.1, packG: 1000, packTL: 50, aisle: 0, al: [], unit: { name: 'adet', g: 180 } },
});
INGREDIENTS.muz.unit = { name: 'adet', g: 120 };
INGREDIENTS.elma.unit = { name: 'adet', g: 160 };
INGREDIENTS.ceviz.packTL = 190;

RECIPES.push(
  // ---------- KAHVALTI (pratik, tek kişilik) ----------
  { id: 'simit_kahvalti', name: 'Simit, üçgen peynir, zeytin & haşlanmış yumurta', emoji: '🥯', type: 'breakfast', minutes: 12,
    ing: { simit: 110, ucgen_peynir: 25, zeytin: 25, yumurta: 60, domates: 100, salatalik: 80 },
    steps: ['Yumurtayı kaynayan suya bırakıp 9 dakika haşlayın, soğuk suya alıp soyun.', 'Domates ve salatalığı dilimleyin.', 'Simidi tost makinesinde ya da kuru tavada 1-2 dakika ısıtın.', 'Üçgen peynir ve zeytinle tabağa alın; yanına demli çay.'] },
  { id: 'sucuklu_yumurta', name: 'Sucuklu yumurta & ekmek', emoji: '🍳', type: 'breakfast', minutes: 10,
    ing: { sucuk: 50, yumurta: 120, beyaz_ekmek: 80, domates: 80, biber: 30 },
    steps: ['Sucuğu ince dilimleyip yağ eklemeden tavaya dizin; orta ateşte 1-2 dakika kendi yağında çevirin.', 'Yumurtaları sucukların arasına kırın, kapağı kapatıp 2-3 dakika pişirin (sarısı akışkan kalsın isterseniz 2 dakika).', 'Domates ve biberi dilimleyip ekmekle servis edin.'] },
  { id: 'tahin_pekmez_kahvalti', name: 'Tahin-pekmez, haşlanmış yumurta & süt', emoji: '🍯', type: 'breakfast', minutes: 10,
    ing: { ekmek: 80, tahin: 20, pekmez: 25, yumurta: 120, sut: 250 },
    steps: ['Yumurtaları 9 dakika haşlayın.', 'Küçük bir kasede tahin ile pekmezi kaşıkla iyice karıştırın.', 'Ekmeği kızartıp tahin-pekmezi sürün.', 'Yumurta ve bir bardak sütle servis edin.'] },
  { id: 'serpme_tek', name: 'Tek kişilik serpme kahvaltı', emoji: '🧀', type: 'breakfast', minutes: 12,
    ing: { yumurta: 120, kasar: 40, zeytin: 20, bal: 15, tereyagi: 10, ekmek: 80, domates: 80, salatalik: 60 },
    steps: ['Yumurtaları 9 dakika haşlayın ya da tereyağında sahanda pişirin.', 'Kaşarı dilimleyin; domates ve salatalığı doğrayın.', 'Bal ve tereyağını küçük kaselere alın.', 'Kızarmış ekmekle servis edin.'] },
  { id: 'patatesli_yumurta', name: 'Patatesli yumurta', emoji: '🥔', type: 'breakfast', minutes: 20,
    ing: { patates: 200, yumurta: 120, zeytinyagi: 10, biber: 30, ekmek: 40 },
    steps: ['Patatesleri küçük küp doğrayın.', 'Zeytinyağında, kapağı kapalı orta ateşte ara ara karıştırarak 10-12 dakika yumuşayıp kızarana kadar pişirin.', 'Doğranmış biberi ekleyip 2 dakika çevirin.', 'Yumurtaları üzerine kırın, karıştırarak ya da kapak kapalı 2-3 dakika pişirin; tuz, karabiber, pul biber.'] },
  { id: 'kasarli_omlet', name: 'Kaşarlı omlet & domates', emoji: '🧈', type: 'breakfast', minutes: 8,
    ing: { yumurta: 180, kasar: 30, tereyagi: 5, ekmek: 60, domates: 100 },
    steps: ['Yumurtaları bir tutam tuzla çatalla çırpın.', 'Tereyağını tavada eritip yumurtayı dökün; kenarları tutunca ortaya doğru itin.', 'Rendelenmiş kaşarı yarısına serpip ikiye katlayın, 1 dakika daha pişirin.', 'Domates ve ekmekle servis edin.'] },

  // ---------- ANA YEMEK (pratik) ----------
  { id: 'kofte_ekmek', name: 'Köfte ekmek', emoji: '🥖', type: 'main', minutes: 25,
    ing: { kiyma: 130, sogan: 30, beyaz_ekmek: 125, domates: 60, marul: 30, biber: 20 },
    steps: ['Kıymayı rendelenmiş soğan, tuz, karabiber ve kimyonla 2-3 dakika yoğurun.', 'Ceviz büyüklüğünde parçalar alıp yassı köfte şekli verin.', 'Kızgın, az yağlı tavada her yüzünü 3-4 dakika pişirin; aynı tavada biberi közleyin.', 'Yarım ekmeği ortadan açıp marul, domates, köfte ve biberle doldurun.'] },
  { id: 'tavuk_sandvic', name: 'Izgara tavuklu sandviç', emoji: '🥪', type: 'main', minutes: 20,
    ing: { ekmek: 120, tavuk_gogus: 130, marul: 30, domates: 60, misir: 30, yogurt: 40 },
    steps: ['Tavuk göğsünü 1 cm kalınlıkta dilimleyin; tuz, karabiber, kekik ve az zeytinyağıyla harmanlayın.', 'Kızgın tavada her yüzünü 4-5 dakika, içi beyazlaşana kadar pişirin.', 'Yoğurdu tuz ve karabiberle karıştırıp sos yapın.', 'Ekmeğe sos sürün; marul, domates, mısır ve tavukla kapatın. Bir akşamdan hazırlanıp ertesi gün soğuk yenebilir.'] },
  { id: 'ton_sandvic', name: 'Ton balıklı mısırlı sandviç', emoji: '🐟', type: 'main', minutes: 8,
    ing: { ekmek: 120, ton: 150, misir: 40, marul: 30, domates: 60, yogurt: 30 },
    steps: ['Ton balığının yağını/suyunu süzün.', 'Ton, mısır ve yoğurdu bir kasede karıştırın; tuz, karabiber, isterseniz limon.', 'Ekmeğe marul ve domates dizip harcı yayın.'] },
  { id: 'tavuk_pilav', name: 'Nohutlu tavuk pilav & yoğurt', emoji: '🍚', type: 'main', minutes: 35,
    ing: { pirinc: 90, tavuk_gogus: 140, nohut: 25, tereyagi: 10, yogurt: 100 },
    steps: ['Nohudu önceden ıslatıp haşlayın (ya da hazır haşlanmış nohut kullanın).', 'Tavuğu tuzlu suda 20 dakika haşlayıp didikleyin; suyunu saklayın.', 'Pirinci yıkayıp tereyağında 2 dakika kavurun, 1,5 katı tavuk suyu ve nohudu ekleyin.', 'Kısık ateşte 15 dakika pişirip 10 dakika demlendirin; tavukla servis edin.'] },
  { id: 'manti', name: 'Mantı (hazır) & sarımsaklı yoğurt', emoji: '🥟', type: 'main', minutes: 25,
    ing: { manti: 130, yogurt: 150, tereyagi: 10, salca: 5, sarimsak: 3 },
    steps: ['Mantıyı kaynayan tuzlu suda paketteki süre kadar (genelde 15-20 dakika) haşlayıp süzün.', 'Yoğurdu ezilmiş sarımsakla çırpın.', 'Tereyağını eritip salça ve pul biberi ekleyin, 30 saniye köpürtün.', 'Mantının üzerine önce yoğurt, sonra sosu dökün.'] },
  { id: 'kiymali_patates', name: 'Kıymalı patates (tencere) & yoğurt', emoji: '🥘', type: 'main', minutes: 35,
    ing: { kiyma: 120, patates: 250, sogan: 40, salca: 10, biber: 40, zeytinyagi: 5, yogurt: 100 },
    steps: ['Soğanı az yağda 3 dakika kavurun, kıymayı ekleyip suyunu çekene dek pişirin.', 'Salça ve doğranmış biberi ekleyip 2 dakika çevirin.', 'Küp doğranmış patatesleri ve 1 su bardağı sıcak suyu ekleyin.', 'Kapağı kapalı kısık ateşte 20-25 dakika, patatesler yumuşayana kadar pişirin; yoğurtla servis edin.'] },
  { id: 'lavas_pide', name: 'Tavada kıymalı kaşarlı lavaş pide', emoji: '🫓', type: 'main', minutes: 20,
    ing: { lavas: 90, kiyma: 100, domates: 60, biber: 30, kasar: 30, sogan: 20 },
    steps: ['Kıymayı ince doğranmış soğan ve biberle kavurun, rendelenmiş domatesi ekleyip suyunu çektirin.', 'Lavaşın yarısına harcı yayıp üzerine rendelenmiş kaşarı serpin, ikiye katlayın.', 'Yağsız tavada her yüzünü 2-3 dakika, kaşar eriyene kadar kızartın.', 'Dilimleyip servis edin.'] },
  { id: 'tavuklu_makarna', name: 'Domates soslu tavuklu makarna', emoji: '🍝', type: 'main', minutes: 20,
    ing: { makarna: 100, tavuk_gogus: 120, domates: 120, sogan: 30, zeytinyagi: 8, kasar: 20 },
    steps: ['Makarnayı tuzlu suda paketteki süre kadar haşlayın.', 'Küp doğranmış tavuğu zeytinyağında 5-6 dakika soteleyin, soğanı ekleyin.', 'Rendelenmiş domatesi ekleyip 5 dakika sos kıvamına gelene dek pişirin.', 'Makarnayı sosla karıştırıp üzerine kaşar rendeleyin.'] },

  // ---------- SALATALAR (öğle ve akşam yemeklerinin yanında) ----------
  { id: 'coban_salata', name: 'Çoban salata', emoji: '🥗', type: 'side', minutes: 7,
    ing: { domates: 150, salatalik: 100, biber: 30, sogan: 20, maydanoz: 10, zeytinyagi: 8, limon: 10 },
    steps: ['Domates, salatalık, biber ve soğanı küçük küp doğrayın.', 'Maydanozu ince kıyın.', 'Zeytinyağı, limon suyu ve tuzla harmanlayın.'] },
  { id: 'mevsim_salata', name: 'Mevsim salata', emoji: '🥬', type: 'side', minutes: 7,
    ing: { marul: 100, havuc: 40, domates: 60, zeytinyagi: 8, limon: 10 },
    steps: ['Marulu yıkayıp ince kıyın.', 'Havucu rendeleyin, domatesi doğrayın.', 'Zeytinyağı, limon ve tuzla karıştırın.'] },
  { id: 'cacik_yan', name: 'Cacık', emoji: '🥒', type: 'side', minutes: 5,
    ing: { yogurt: 150, salatalik: 100, sarimsak: 3 },
    steps: ['Salatalığı küçük doğrayın ya da rendeleyin.', 'Yoğurdu ezilmiş sarımsak, tuz ve az suyla çırpın.', 'Salatalığı ekleyin; üzerine nane ve bir damla zeytinyağı.'] },
  { id: 'havuc_salata', name: 'Yoğurtlu havuç salatası', emoji: '🥕', type: 'side', minutes: 8,
    ing: { havuc: 120, yogurt: 120, sarimsak: 3, zeytinyagi: 5 },
    steps: ['Havucu rendeleyip zeytinyağında 2-3 dakika soteleyin, soğutun.', 'Yoğurdu ezilmiş sarımsak ve tuzla karıştırın.', 'Havuçla birleştirin.'] },
  { id: 'gavurdagi', name: 'Gavurdağı salatası', emoji: '🍅', type: 'side', minutes: 10,
    ing: { domates: 120, salatalik: 60, biber: 30, sogan: 20, ceviz: 10, maydanoz: 10, zeytinyagi: 8, nar_eksisi: 10 },
    steps: ['Domates, salatalık, biber ve soğanı çok küçük doğrayın.', 'Cevizi iri kırın, maydanozu kıyın.', 'Zeytinyağı, nar ekşisi, tuz ve sumakla harmanlayın.'] },

  // ---------- ARA ÖĞÜNLER ----------
  { id: 's_muz_findik', name: 'Muz & fındık', emoji: '🍌', type: 'snack', minutes: 1, ing: { muz: 120, findik: 25 }, steps: ['Bir muz ve bir avuç (≈ 25 g) fındık.'] },
  { id: 's_elma_ceviz', name: 'Elma & ceviz', emoji: '🍎', type: 'snack', minutes: 1, ing: { elma: 160, ceviz: 20 }, steps: ['Bir elma ve 4-5 ceviz içi (≈ 20 g).'] },
  { id: 's_portakal_badem', name: 'Portakal & badem', emoji: '🍊', type: 'snack', minutes: 2, ing: { portakal: 180, badem: 25 }, steps: ['Bir portakal ve bir avuç (≈ 25 g, 20 tane) badem.'] },
  { id: 's_kayisi_badem', name: 'Kuru kayısı & badem', emoji: '🥜', type: 'snack', minutes: 1, ing: { kuru_kayisi: 40, badem: 20 }, steps: ['5 kuru kayısı ve 15 badem. Çantada taşınabilir.'] },
  { id: 's_kuruyemis', name: 'Karışık kuruyemiş & kuru üzüm', emoji: '🌰', type: 'snack', minutes: 1, ing: { findik: 15, badem: 15, kuru_uzum: 20 }, steps: ['Fındık, badem ve kuru üzümü karıştırın; haftalık porsiyonları önceden poşetleyebilirsiniz.'] },
  { id: 's_simit_peynir', name: 'Simit & üçgen peynir', emoji: '🥯', type: 'snack', minutes: 2, ing: { simit: 110, ucgen_peynir: 25 }, steps: ['Simidi ikiye bölüp iki üçgen peyniri sürün; yanında çay ya da ayran.'] },
  { id: 's_peynirli_sandvic', name: 'Beyaz peynirli domatesli sandviç', emoji: '🥪', type: 'snack', minutes: 4, ing: { ekmek: 70, beyaz_peynir: 40, domates: 50, salatalik: 40 }, steps: ['İki dilim ekmeğin arasına beyaz peynir, domates ve salatalık koyun.', 'İsterseniz tost makinesinde 2 dakika ısıtın.'] },
  { id: 's_shake', name: 'Muzlu fıstık ezmeli süt (shake)', emoji: '🥤', type: 'snack', minutes: 3, ing: { sut: 300, muz: 120, yulaf: 30, fistik_ezmesi: 15 }, steps: ['Tüm malzemeleri blendera koyun.', '30-40 saniye pürüzsüz olana kadar çekin. Kilo almak için en kolay ek öğündür.'] },
  { id: 's_fistik_ekmek', name: 'Fıstık ezmeli ekmek & süt', emoji: '🥛', type: 'snack', minutes: 2, ing: { ekmek: 60, fistik_ezmesi: 20, sut: 200 }, steps: ['Ekmeğe fıstık ezmesini sürün, bir bardak sütle için.'] },
  { id: 's_yogurt_bal', name: 'Ballı cevizli yoğurt', emoji: '🍯', type: 'snack', minutes: 2, ing: { yogurt: 200, bal: 10, ceviz: 15 }, steps: ['Yoğurdu kaseye alın, üzerine bal gezdirip ceviz serpin.'] },
  { id: 's_sut_bal', name: 'Ilık ballı süt', emoji: '🥛', type: 'snack', minutes: 3, ing: { sut: 250, bal: 10 }, steps: ['Sütü kaynatmadan ılıtın, balı karıştırın. Yatmadan 1 saat önce.'] },
);

// Ara öğünlerin hangi saatlere uygun olduğu
const SNACK_SLOTS = {
  s_muz_findik: ['ara1'], s_elma_ceviz: ['ara1'], s_portakal_badem: ['ara1'], s_kayisi_badem: ['ara1', 'ara2'], s_kuruyemis: ['ara1'],
  s_simit_peynir: ['ara2'], s_peynirli_sandvic: ['ara2'], s_shake: ['ara2'], s_fistik_ekmek: ['ara2', 'gece'],
  s_yogurt_bal: ['gece'], s_sut_bal: ['gece'],
  s_suzme: ['ara2', 'gece'], s_lor: ['ara2'], s_kefir: ['ara2', 'gece'], s_yumurta: ['ara2'], s_ton: ['ara2'], s_tofu: ['ara2'], s_humus: ['ara2'],
};
Object.assign(RECIPE_TAGS, {
  simit_kahvalti: ['ev', 'soguk'], sucuklu_yumurta: ['ev'], tahin_pekmez_kahvalti: ['ev'], serpme_tek: ['ev'], patatesli_yumurta: ['ev'], kasarli_omlet: ['ev'],
  kofte_ekmek: ['ev', 'hafif'], tavuk_sandvic: ['soguk', 'dunya'], ton_sandvic: ['soguk', 'dunya'], tavuk_pilav: ['ev', 'toplu'], manti: ['ev'],
  kiymali_patates: ['ev', 'toplu'], lavas_pide: ['ev', 'dunya'], tavuklu_makarna: ['dunya'],
});
Object.assign(RECIPE_NEEDS, { s_shake: ['blender'] });
for (const r of RECIPES) {
  r.tags = (RECIPE_TAGS[r.id] || []).slice();
  if (r.minutes <= 20 && (r.type === 'breakfast' || r.type === 'main')) r.tags.push('hizli');
  r.needs = RECIPE_NEEDS[r.id] || [];
  if (r.type === 'snack') r.slots = SNACK_SLOTS[r.id] || ['ara2'];
}
// Tofu ara öğünü yalnızca et yemeyenler için; diğerlerinde simit-peynir, yoğurt, yumurta daha gerçekçi.
RECIPES.find((r) => r.id === 's_tofu').vegOnly = true;

Object.assign(GETIR, {
  simit: { q: 'simit', must: 'simit', not: 'cips|kraker|çubuk|mini|bisküvi' },
  beyaz_ekmek: { q: 'ekmek', must: 'ekmek|ekmeği', not: 'galeta|kraker|kızarmış|çubuk|kırıntı|unu|tost|hamburger|sandviç|tam buğday|çavdar' },
  ucgen_peynir: { q: 'üçgen peynir', must: 'üçgen', not: 'cips|kraker' },
  sucuk: { q: 'dana sucuk', must: 'sucuk', not: 'piliç|hindi|tavuk|cips|ceviz' },
  manti: { q: 'mantı', must: 'mantı', not: 'sos|baharat' },
  misir: { q: 'konserve mısır', must: 'mısır', not: 'cips|patlak|unu|nişasta|gevrek|yağı|popcorn|haşlanmış koçan' },
  pekmez: { q: 'üzüm pekmezi', must: 'pekmez', not: 'tahin|helva|keçiboynuzu|dut' },
  nar_eksisi: { q: 'nar ekşisi', must: 'nar ekşi', not: 'sos' },
  findik: { q: 'fındık içi', must: 'fındık', not: 'ezme|çikolata|krema|kaplama|gofret|bar|kek|süt|nutella|kakao' },
  badem: { q: 'badem', must: 'badem', not: 'süt|ezme|un|çikolata|kaplama|şekerleme|bar|kurabiye|yağı' },
  kuru_kayisi: { q: 'kuru kayısı', must: 'kayısı', not: 'reçel|suyu|meyve suyu|yoğurt|lokum|bar' },
  kuru_uzum: { q: 'kuru üzüm', must: 'üzüm', not: 'suyu|pekmez|sirke|kek|yaprak' },
  portakal: { q: 'portakal', must: 'portakal', not: 'suyu|reçel|aroma|çay|kek|kabuk|gazoz|içecek|meyve suyu' },
});
