"use strict";

// Download sheet for layout pages. index.js beside this file still drives the
// older markup on learn/ and the Netlify function pages.
(function () {
  const sheet = document.getElementById("getSheet");
  if (!sheet) return;
  const qr = sheet.querySelector("[data-get-qr]");
  const store = (host) => sheet.querySelector(`a[href*="${host}"]`).href;

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".download-btn")) return;
    const ua = navigator.userAgent;
    const url = /Android/i.test(ua)
      ? store("play.google.com")
      : /iPhone|iPad|iPod/i.test(ua) && store("apps.apple.com");
    e.preventDefault();
    if (url) return void (window.location.href = url);
    if (!qr.firstChild && window.QRCode) {
      new window.QRCode(qr, { text: qr.dataset.getQr, width: 280, height: 280 });
    }
    sheet.showModal();
  });

  // The body fills the dialog, so a click on the dialog itself is the backdrop.
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet || e.target.closest(".get-sheet__close")) sheet.close();
  });
})();
