# Tabak — bütçene göre haftalık yemek planı

Bütçeni, marketini, hedef kilonu, gün düzenini ve diyetini alır. Karşılığında şunları çıkarır:

- 7 günlük, 6 öğünlük ev yemeği planı
- saatli günlük akış (öğün + ev antrenmanı + yürüyüş + uyku)
- gram gram tarifler
- reyon sıralı alışveriş listesi

Kilo ve öğün takibini yapar, tartı trendine göre kaloriyi ayarlar.

## Canlı adres (iPhone dahil)

**https://msabit2.github.io/tabak/**

iPhone'da:
1. Safari'de adresi aç.
2. Paylaş → **Ana Ekrana Ekle**.
3. Tabak'ı ana ekrandaki simgeden aç.

Bildirimler için Profil → Hatırlatmalar'ı ana ekrandaki uygulamadan aç; bildirimler yalnızca uygulama açıkken gelir. Veriler (tartılar, kayıtlar, Gemini anahtarı) yalnızca o cihazın tarayıcısında durur, sunucuya gitmez. Mac'ten taşımak için Profil → Yedeği indir, AirDrop ile telefona gönder, sonra telefonda Profil → Yedekten yükle.

Kodu güncelledikten sonra `git push` yeterli; GitHub Pages 1-2 dakikada yeni sürümü yayınlar.

## Bilgisayarda çalıştırma

```bash
node serve.js
```

Sonra tarayıcıda http://localhost:5173 adresini aç (telefonda mobil görünüm için tasarlandı). Derleme ya da paket kurulumu gerekmez.

## Özellikler

- **Hedef kilo:** kilo al / koru / ver, hedef kilo, haftalık hız. Hız seçenekleri 0,25 kg, kilonun ~%0,5'i ve 0,5 kg; boya göre sağlıklı BKİ aralığı ve tahmini varış tarihi gösterilir. Hedefe gelince koruma moduna geçmeyi önerir.
- **Günün akışı (Bugün):** uyanış/uyku saatine göre yerleşir (varsayılan 09:00–00:00). Akış: kahvaltı, kuşluk ara öğünü, öğle, antrenman/yürüyüş, ikindi ara öğünü, akşam, gece ara öğünü, yarına hazırlık, ekran kısma, uyku.
- **Öğün sonrası soru:** öğün saatinden 45 dk sonra "Nasıl geçti?" kartı çıkar. Cevaplar: hepsini / yarısını / fazlasını yedim, başka bir şey yedim, atladım. "Başka bir şey" Gemini ile kaloriye çevrilir ya da elle girilir. Plan dışı yediklerin ve su takibi de burada.
- **Günlük tartı ve ilerleme:**
  - 7 günlük ortalama ve son 21 günün eğiminden gerçek haftalık hız; SVG grafik.
  - Gerçek hız plandan ≥0,15 kg/hafta saparsa kalori ayarı önerir (±50'nin katı, en çok ±250, en az 10 günde bir).
  - Öğünleri yarım yiyorsan önce planı yemeni söyler.
- **Hareket programı:**
  - Haftada 3 gün evde ekipmansız tüm vücut kuvvet (A/B, seviye seviye hareketler, ısınma/soğuma, set-tekrar-dinlenme).
  - Diğer günler yürüyüş: her 2 haftada +5 dk, Cumartesi uzun yürüyüş, Pazar esneme.
  - Dambıl/barfiks varsa hareketler ona göre değişir. Kalori katkısı MET ile hesaplanır.
- **Ara öğünler ve salata:** meyve + kuruyemiş, simit + üçgen peynir, peynirli sandviç, yoğurt-bal, süt, kefir… Öğle ve akşama gerektiğinde çoban, mevsim, gavurdağı, cacık, havuç salatası eklenir.
- **🎯 Hedefe kalan:** O gün en az bir öğün işaretlendiyse, sıradaki öğünler de hesaba katılarak kalan kalori/protein açığı hesaplanır. Açık 200 kcal'nin üstündeyse ev ölçüsüyle hızlı seçenekler önerilir (süt, muz-süt, fındık, simit-peynir, süzme yoğurt-bal…). Tek dokunuşla kaydedilir. Değerler besin veritabanından hesaplanır; uykuya yakın saatlerde hafif seçenekler öne çıkar. Aynı liste "Plan dışı yedim" formunda da "Hızlı seç" olarak var.
- **📅 Son 7 gün özeti ve 📏 vücut ölçüleri:** İlerleme'de haftalık kilo değişimi, planı yeme oranı, kuvvet günleri ve su ortalaması görünür. 2 haftada bir bel, kol ve göğüs ölçülür. Bel, alınan her kiloda 1,2 cm'den hızlı artıyorsa hız düşürmesi önerilir (kaba ölçüt).
- **💾 Yedek:** Profil'den tüm veriler JSON olarak indirilir ve geri yüklenir. Gemini anahtarı yedeğe konmaz. 7+ tartıdan sonra 14 günde bir İlerleme'de hatırlatılır.
- **Uygulama olarak kur:** Chrome'da adres çubuğundaki "Yükle" simgesiyle Tabak ayrı bir pencere olarak kurulur. Servis çalışanı sayesinde son açılan sürüm sunucu kapalıyken de açılır (veriler zaten tarayıcıda).
- **Hatırlatmalar:** öğün, tartı ve antrenman bildirimleri. Yalnızca Tabak bir sekmede açıkken çalışır.
- **Gerçeklik kontrolü (Gemini + Google Arama):** Profil'den fiyat ve besin değerlerini güncel kaynaklarla doğrulatırsın. Mantıksız sonuçlar elenir; onayladıkların yerel verinin üzerine yazılır.
- **Kurulum (12 adım):** market logoları, "Kimler yiyecek?", bütçe kaydırıcısı, hedef ve vücut ölçüleri, "Hangi öğünleri planlayalım?" (sıcak/soğuk öğle, protein ara öğünü), görmek istemediğin yiyecekler ve alerjenler, kaydırmalı "Nasıl bir hafta istersin?" kartları, "Mutfağında neler var?", tekrar ve başlangıç günü, hedefler. Ardından "Haftan hazırlanıyor" ekranı.
- **Evde eksikler → Getir sepeti:** tarifte eksik malzemeleri seç (ya da alışveriş listesinin tamamını al), "Getir sepetime ekle" de. Getir'de ürünler aranır, uygun boy/paket seçilir ve senin hesabındaki sepete eklenir. Sipariş verilmez; siparişi sen tamamlarsın. Kurulum aşağıda.
- **Trendyol Go'ya aktar:** Trendyol Go'nun web sepeti olmadığından liste kopyalanır, uygulama açılır, ürünleri tek tek aratıp işaretlersin.
- **👎 Beğenmedim:** bir öğünde "Beğenmedim" de, neyi beğenmediğini seç (malzeme, yemeğin tamamı ya da serbest metin: "ıspanak, mantar, acı"). O malzemeyi içeren tarifler bir daha önerilmez, bu haftaki ilgili öğünler hemen değişir ya da Gemini ile tüm hafta için yeni menü oluşturulur. Listeyi Profil'den düzenleyebilirsin.
- **Mutfağında zaten olanlar:** listede "Evde var" dediğin ürünler kasa toplamından düşülür.
- **Hedefler:** Mifflin–St Jeor × günlük yaşam katsayısı, artı antrenmanın net kalorisi, artı/eksi hedef hızı (hız × 7000 kcal ÷ 7). Protein kilo almada 1,8 g/kg, kas ve kilo vermede 2,0 g/kg; kalorinin %35'i ile sınırlı. Formül adım adım gösterilir, istenirse elle girilebilir.
- **Plan motoru** (`js/planner.js`): yüzlerce kombinasyon dener; her gün tek tek protein tabanı ve ±%6 kalori bandına göre porsiyonları ayarlar, gerekirse protein ara öğünü ekler; bütçeyi aşan haftaları cezalandırır. Ana yemekler "bir kez pişir, iki öğün ye" mantığıyla tekrar eder.
- **Bugün:** sıradaki öğün, yenen protein/kalori, seri (🔥), hafta şeridi, öğün işaretleme.
- **Öğün işlemleri:** değiştir, dışarıda yedim, "bir daha önerme".
- **Alışveriş listesi:** reyon sıralı, gerçek paket boyutları, yenen yiyecek maliyeti ile kasa toplamı ayrı, paylaşma/kopyalama.
- **Tarifler:** gram gram malzemeler, tencere miktarı (hane için), "Bunu nasıl hesaplıyoruz?" tablosu.
- **Asistan (Gemini, isteğe bağlı):** hedefe uygun yeni tarif üretme, elindekilerle tarif, plan hakkında sohbet. Yapay zekâ yalnızca veritabanındaki malzemeleri kullanabilir; böylece besin ve fiyat hesapları yerel ve şeffaf kalır.

## Getir eklentisi (bir kerelik kurulum)

1. Chrome'da `chrome://extensions` adresini aç, sağ üstten **Geliştirici modu**nu aç.
2. **Paketlenmemiş öğe yükle** → bu klasördeki `getir-eklenti` klasörünü seç.
3. Tabak'ı aynı Chrome'da `http://localhost:5173` adresinden aç.
4. getir.com'da bir kez giriş yap ve teslimat adresini seç.

Eklenti dosyaları güncellenince `chrome://extensions` sayfasında eklentinin ↻ (yeniden yükle) düğmesine bas, sonra Tabak ve Getir sekmelerini yenile. Araç çubuğundaki **T** simgesine tıklayınca eklentinin durumu ve bekleyen liste görünür. Getir sekmesindeyken buradaki "Bu Getir sekmesinde başlat" düğmesi paneli sayfayı yenilemeden açar. Chrome "sayfayı yeniden yükleyin" derse eklentinin site erişimi "Tıklandığında" ayarlıdır. Eklenti ayrıntılarında **Site erişimi → Belirli sitelerde** seçilirse her seferinde sorulmaz.

Tabak'ta "Getir sepetime ekle"ye basınca getir.com açılır ve sağ altta bir panel çıkar. "Sepete eklemeye başla"ya bas, sekmede kal. Eklenti yalnızca senin açık oturumunda arama kutusunu ve "+" butonlarını kullanır. Şifre ya da ödeme bilgisi görmez, sipariş vermez. Mağazada o an satışta olmayan ürünü atlar ve bir sonraki uygun ürünü dener. Bulamadığı ürünleri panelde ⚠️ ile gösterir. Getir sayfa yapısını değiştirirse eklentinin güncellenmesi gerekebilir.

## Gemini anahtarı

Asistan sekmesinden ya da Profil → Yapay zekâ bölümünden girilir. Anahtar yalnızca tarayıcının localStorage'ında tutulur ve sadece Google'a gönderilir. Model varsayılan olarak `gemini-4-hydrogen`; Profil'den değiştirilebilir. Haftalık menüyü Gemini yazar; porsiyon, protein, kalori ve fiyat hesabı yerel motorda yapılır. Beğenmediğin malzemeler ve yemekler Gemini'ye de bildirilir.

## Veriler

- `js/data.js`: malzemeler (100 g başına besin değerleri, USDA FoodData Central'a dayalı yuvarlanmış değerler), tahmini Aralık 2026 paket fiyatları, market fiyat çarpanları, tarifler.
- Fiyatlar elle girilmiş tahminlerdir; canlı market fiyatı değildir. Güncellemek için `packTL` değerlerini düzenle.

Tabak bir planlama aracıdır, tıbbi tavsiye değildir. Kronik bir hastalığın, sakatlığın ya da yeme bozukluğu geçmişin varsa programa başlamadan önce doktoruna/diyetisyenine danış.
