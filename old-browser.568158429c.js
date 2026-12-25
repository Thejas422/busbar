// Runs before the app, in old JavaScript: tells people with an old browser what to do, instead of showing an empty page.
(function () {
  var ok = false;
  try {
    var simd = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
    ok = !!(window.DecompressionStream && window.HTMLDialogElement && window.indexedDB && window.crypto && window.crypto.subtle && Array.prototype.at && WebAssembly.validate(simd) && new RegExp('(?<!a)b'));
  } catch (e) { ok = false; }
  if (ok) return;
  window.tooOld = true;
  document.getElementById('app').innerText = 'This browser is too old for Busbar.\n\nAndroid: update Chrome in the Play Store, then open this page in Chrome.\niPhone: Busbar needs iOS 16.4 or newer (iPhone 8 and later). Look in Settings, General, Software Update.\nLaptop: update Chrome or Edge.';
  document.getElementById('app').style.cssText = 'padding:24px;font:17px/1.5 sans-serif';
})();
