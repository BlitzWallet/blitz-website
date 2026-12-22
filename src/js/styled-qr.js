// The app's QR style (BlitzWallet StyledQRCode.js): round dots, rounded eyes,
// Blitz badge in the middle, always dark on white.
// Load right after qrcodejs; it keeps the `new QRCode(el, options)` API and
// only uses the library for the module matrix (colour options are ignored).
(function () {
  var Lib = window.QRCode;
  if (!Lib) return;
  var INK = "#15161a";
  var LOGO = "/public/favicon/favicon.svg";

  function matrixFor(text, level) {
    // ponytail: reads qrcodejs internals (_oQRCode); fine while the CDN tag is pinned to 1.0.0.
    return new Lib(document.createElement("div"), {
      text: text,
      width: 1,
      height: 1,
      correctLevel: level,
    })._oQRCode;
  }

  function QR(el, options) {
    var badge = true;
    var qr;
    try {
      qr = matrixFor(options.text, Lib.CorrectLevel.H);
    } catch (e) {
      // Too long for level H: drop to M, which can't spare room for the badge.
      qr = matrixFor(options.text, Lib.CorrectLevel.M);
      badge = false;
    }
    var n = qr.getModuleCount();
    var mid = n / 2;
    var ring = n * 0.08; // badge is 25% of the code, as in the app

    var dots = "";
    for (var row = 0; row < n; row++) {
      for (var col = 0; col < n; col++) {
        var inEye =
          (row < 7 && (col < 7 || col >= n - 7)) || (row >= n - 7 && col < 7);
        var underBadge =
          badge && Math.hypot(col + 0.5 - mid, row + 0.5 - mid) <= ring + 0.75;
        if (inEye || underBadge || !qr.isDark(row, col)) continue;
        dots +=
          "M" +
          (col + 0.5) +
          " " +
          (row + 0.05) +
          "a.45.45 0 1 0 0 .9a.45.45 0 1 0 0-.9z";
      }
    }

    function square(x, y, size, radius, fill) {
      return (
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        size +
        '" height="' +
        size +
        '" rx="' +
        radius +
        '" fill="' +
        fill +
        '"/>'
      );
    }
    var eyes = [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ]
      .map(function (p) {
        return (
          square(p[0], p[1], 7, 1.2, INK) +
          square(p[0] + 1, p[1] + 1, 5, 0.8, "#fff") +
          square(p[0] + 2, p[1] + 2, 3, 0.35, INK)
        );
      })
      .join("");

    var logo = ring * 1.25;
    el.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      n +
      " " +
      n +
      '" width="' +
      (options.width || 256) +
      '" height="' +
      (options.height || 256) +
      '" style="display:block;max-width:100%;height:auto">' +
      '<rect width="' +
      n +
      '" height="' +
      n +
      '" fill="#fff"/>' +
      '<path d="' +
      dots +
      '" fill="' +
      INK +
      '"/>' +
      eyes +
      (badge
        ? '<image href="' +
          LOGO +
          '" x="' +
          (mid - logo / 2) +
          '" y="' +
          (mid - logo / 2) +
          '" width="' +
          logo +
          '" height="' +
          logo +
          '"/>'
        : "") +
      "</svg>";
  }

  QR.CorrectLevel = Lib.CorrectLevel;
  window.QRCode = QR;
})();
