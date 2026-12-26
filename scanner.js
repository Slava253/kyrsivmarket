/* scanner.js — универсальный сканер: камера + 2D-сканер / ручной ввод */
(function(){
  if (window.__scannerInit) return;
  window.__scannerInit = true;

  const style = document.createElement('style');
  style.textContent = `
    .scn-modal{position:fixed;inset:0;background:rgba(0,0,0,.8);backdrop-filter:blur(6px);z-index:2000;display:none;align-items:center;justify-content:center;padding:20px}
    .scn-modal.show{display:flex}
    .scn-body{background:#141b33;border:1px solid #26305a;border-radius:20px;padding:22px;width:100%;max-width:460px;max-height:92vh;overflow-y:auto;color:#e8ecff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
    .scn-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
    .scn-head b{font-size:17px}
    .scn-close{background:transparent;border:1px solid #26305a;color:#8b95c2;width:32px;height:32px;border-radius:10px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center}
    .scn-reader{width:100%;min-height:220px;background:#000;border-radius:12px;overflow:hidden;margin-bottom:10px;display:flex;align-items:center;justify-content:center;color:#8b95c2;font-size:13px;text-align:center;padding:8px}
    .scn-input{width:100%;padding:13px 14px;border-radius:12px;border:1px solid #26305a;background:#0f1530;color:#e8ecff;font-size:15px;margin-bottom:10px;font-family:inherit;outline:none;box-sizing:border-box}
    .scn-input:focus{border-color:#5b7cff}
    .scn-row{display:flex;gap:8px}
    .scn-btn{flex:1;padding:13px;border-radius:12px;border:none;cursor:pointer;font-size:15px;font-weight:600;background:linear-gradient(135deg,#5b7cff,#7c5bff);color:#fff;font-family:inherit}
    .scn-btn:active{transform:scale(.98)}
    .scn-btn.ok{background:#25d18a}
    .scn-hint{margin-top:8px;font-size:12px;color:#8b95c2;line-height:1.4}
  `;
  document.head.appendChild(style);

  const modal = document.createElement('div');
  modal.className = 'scn-modal';
  modal.id = 'scnModal';
  modal.innerHTML = `
    <div class="scn-body">
      <div class="scn-head"><b id="scnTitle">Сканирование</b><button class="scn-close" id="scnClose">✕</button></div>
      <div class="scn-reader" id="scnReader">Нажмите «Включить камеру» или введите код</div>
      <input class="scn-input" id="scnInput" placeholder="Код / QR (2D-сканер или вручную)" autocomplete="off"/>
      <div class="scn-row">
        <button class="scn-btn ok" id="scnCamBtn">📷 Включить камеру</button>
        <button class="scn-btn" id="scnApplyBtn">Применить</button>
      </div>
      <div class="scn-hint" id="scnHint"></div>
    </div>
  `;
  document.body.appendChild(modal);

  let scannerInstance = null;
  let scannerActive = false;
  let scannerCallback = null;

  function stopCamera(){
    if (!scannerActive || !scannerInstance) return;
    try { scannerInstance.stop(); scannerInstance.clear(); } catch(e){}
    scannerActive = false;
    scannerInstance = null;
    const btn = document.getElementById('scnCamBtn');
    const reader = document.getElementById('scnReader');
    if (btn) btn.textContent = '📷 Включить камеру';
    if (reader) reader.textContent = 'Нажмите «Включить камеру» или введите код';
  }

  function closeScanner(){
    stopCamera();
    modal.classList.remove('show');
    scannerCallback = null;
  }

  window.closeScanner = closeScanner;
  window.stopScannerCamera = stopCamera;

  window.openScanner = function(title, hint, callback){
    scannerCallback = callback;
    document.getElementById('scnTitle').textContent = title || 'Сканирование';
    document.getElementById('scnHint').textContent = hint || '';
    document.getElementById('scnInput').value = '';
    document.getElementById('scnReader').textContent = 'Нажмите «Включить камеру» или введите код';
    document.getElementById('scnCamBtn').textContent = '📷 Включить камеру';
    modal.classList.add('show');
    setTimeout(() => document.getElementById('scnInput').focus(), 100);
  };

  document.getElementById('scnClose').onclick = closeScanner;
  modal.addEventListener('click', e => { if (e.target === modal) closeScanner(); });

  document.getElementById('scnCamBtn').onclick = async () => {
    if (scannerActive) { stopCamera(); return; }
    if (typeof Html5Qrcode === 'undefined') { alert('Библиотека камеры не загружена'); return; }
    const reader = document.getElementById('scnReader');
    reader.innerHTML = '';
    scannerInstance = new Html5Qrcode('scnReader');
    try {
      await scannerInstance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          if (scannerCallback) scannerCallback(decodedText);
        },
        () => {}
      );
      scannerActive = true;
      document.getElementById('scnCamBtn').textContent = '⏹ Остановить камеру';
    } catch (err) {
      alert('Камера не запустилась: ' + (err.message || err));
      scannerInstance = null;
    }
  };

  document.getElementById('scnApplyBtn').onclick = () => {
    const val = document.getElementById('scnInput').value.trim();
    if (!val) return;
    if (scannerCallback) scannerCallback(val);
    document.getElementById('scnInput').value = '';
  };

  document.getElementById('scnInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = document.getElementById('scnInput').value.trim();
      if (!val) return;
      if (scannerCallback) scannerCallback(val);
      document.getElementById('scnInput').value = '';
    }
  });
})();
