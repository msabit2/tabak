// Tabak sayfasına eklentinin kurulu olduğunu bildirir ve Tabak'ın gönderdiği listeyi
// eklentinin kendi deposuna (chrome.storage.local) yazar; getir.com sekmesi oradan okur.
document.documentElement.dataset.tabakGetir = '1.1';
window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data || e.data.type !== 'tabak-getir-job') return;
  const items = Array.isArray(e.data.items) ? e.data.items : [];
  if (!items.length) return;
  chrome.storage.local.set({ tabakJob: { createdAt: Date.now(), items } }, () => {
    window.postMessage({ type: 'tabak-getir-ack', count: items.length }, '*');
  });
});
