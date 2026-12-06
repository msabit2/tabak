const st = document.getElementById('st');
const fresh = (j) => j && j.items && j.items.length && Date.now() - j.createdAt < 6 * 3600e3;
const isGetir = (u) => /^https:\/\/(www\.)?getir\.com\//.test(u || '');

async function activeTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  return t;
}
// Simgeye basınca Chrome bu sekmeye geçici izin verir (activeTab): sayfayı yenilemeden paneli aç.
async function startHere(tab) {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['getir.js'] });
  window.close();
}

chrome.storage.local.get('tabakJob', async ({ tabakJob: j }) => {
  const tab = await activeTab().catch(() => null);
  const onGetir = tab && isGetir(tab.url);
  if (fresh(j)) {
    const mins = Math.max(1, Math.round((Date.now() - j.createdAt) / 60000));
    st.innerHTML = `<b>${j.items.length} ürün</b> sepete eklenmeyi bekliyor <small>(${mins} dk önce Tabak'tan geldi)</small>
      <button class="p" id="go">${onGetir ? 'Bu Getir sekmesinde başlat' : "Getir'i aç ve eklemeye başla"}</button>
      <button class="g" id="clr">Listeyi sil</button>`;
    document.getElementById('go').onclick = () => (onGetir ? startHere(tab).catch((e) => alert('Başlatılamadı: ' + e.message)) : chrome.tabs.create({ url: 'https://getir.com/kategoriler/' }));
    document.getElementById('clr').onclick = () => chrome.storage.local.remove('tabakJob', () => location.reload());
  } else if (onGetir) {
    st.innerHTML = `✅ Eklenti kurulu.<p>Bekleyen yeni liste yok.</p><button class="p" id="panel">Paneli göster</button>`;
    document.getElementById('panel').onclick = () => startHere(tab).catch((e) => alert(e.message));
  } else {
    st.innerHTML = `✅ Eklenti kurulu ve çalışıyor.<p>Bekleyen liste yok. Tabak'ta “Getir sepetime ekle”ye basınca liste buraya gelir.</p>`;
  }
});
document.getElementById('tabak').onclick = () => chrome.tabs.create({ url: 'http://localhost:5173/#/liste' });
