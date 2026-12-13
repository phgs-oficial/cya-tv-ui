/* Loader: busca js/app.enc (cifrado) e decripta com a chave vinda do app Android.
   Sem o app (sem window.Android.cryptoKey), não há como decifrar. */
(function () {
  function fail(msg) {
    document.body.innerHTML = '<div style="color:#fff;font-family:sans-serif;padding:40px">' + msg + '</div>';
  }
  if (!window.Android || !window.Android.cryptoKey) {
    fail('Este app só roda dentro do CYA TV instalado na TV.');
    return;
  }
  function b64d(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  fetch('js/app.enc').then(function (r) { return r.text(); }).then(function (b64) {
    var raw = b64d(b64.trim());
    var nonce = raw.slice(0, 12), ct = raw.slice(12);
    var keyRaw = b64d(window.Android.cryptoKey());
    return crypto.subtle.importKey('raw', keyRaw, 'AES-GCM', false, ['decrypt']).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ct);
    });
  }).then(function (buf) {
    var src = new TextDecoder().decode(buf);
    var s = document.createElement('script'); s.text = src; document.body.appendChild(s);
  }).catch(function (e) {
    fail('Erro ao carregar o app: ' + e.message);
  });
})();
