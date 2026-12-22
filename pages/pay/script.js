(function () {
  var hash = decodeURIComponent(location.hash.slice(1));
  var autoOpen = hash.indexOf("open:") === 0;
  var invoice = (autoOpen ? hash.slice(5) : hash).trim().toLowerCase();

  // Swaps the whole page for one of the empty states.
  function showEmpty(id) {
    ["header", "invoice-view", "actions"].forEach(function (other) {
      document.getElementById(other).hidden = true;
    });
    document.getElementById(id).hidden = false;
  }

  // Only a bech32 BOLT11 invoice is ever put into the page or a link.
  if (!/^ln(bc|tb|bcrt|tbs)[0-9a-z]{20,4000}$/.test(invoice)) {
    showEmpty("invalid");
    return;
  }

  // Expiry = signed timestamp (first 35 bits) + the "x" field (default 1h).
  // The description is the "d" field.
  function decode(invoice) {
    var CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
    var data = invoice.slice(invoice.lastIndexOf("1") + 1);
    var words = [];
    for (var i = 0; i < data.length; i++) words.push(CHARSET.indexOf(data[i]));
    // Tagged fields sit between the timestamp and the signature + checksum.
    var end = words.length - 104 - 6;
    if (end < 7) return {};
    function num(from, len) {
      for (var n = 0, j = from; j < from + len; j++) n = n * 32 + words[j];
      return n;
    }
    function text(from, len) {
      var bytes = [];
      for (var acc = 0, bits = 0, j = from; j < from + len; j++) {
        acc = ((acc << 5) | words[j]) & 0xfff;
        bits += 5;
        if (bits >= 8) bytes.push((acc >> (bits -= 8)) & 255);
      }
      return new TextDecoder().decode(new Uint8Array(bytes));
    }
    var expiry = 3600;
    var description = "";
    for (i = 7; i + 3 <= end; i += 3 + num(i + 1, 2)) {
      if (words[i] === 6) expiry = num(i + 3, num(i + 1, 2));
      if (words[i] === 13) description = text(i + 3, num(i + 1, 2)).trim();
    }
    return { expires: (num(0, 7) + expiry) * 1000, description: description };
  }

  var decoded = decode(invoice);
  var expires = decoded.expires || null;
  if (expires !== null && expires <= Date.now()) {
    showEmpty("expired");
    return;
  }

  // Amount from the human-readable part, e.g. lnbc21u -> ₿2,100.
  var m = /^ln(?:bc|tb|bcrt|tbs)(\d+)([munp]?)1/.exec(invoice);
  if (m) {
    var msat =
      Number(m[1]) * { m: 1e8, u: 1e5, n: 100, p: 0.1, "": 1e11 }[m[2]];
    if (msat >= 1000) {
      var amount = "₿" + Math.floor(msat / 1000).toLocaleString("en-US");
      document.getElementById("amount").textContent = amount;
      document
        .getElementById("amount")
        .style.setProperty("--len", amount.length);
    }
  }

  if (decoded.description) {
    document.getElementById("description").textContent = decoded.description;
  }
  document.getElementById("short").textContent =
    invoice.slice(0, 6) + "…" + invoice.slice(-6);

  var link = "lightning:" + invoice;
  if (window.QRCode) {
    // Uppercase is the compact QR form for BOLT11 (alphanumeric mode).
    new QRCode(document.getElementById("qr"), {
      text: "LIGHTNING:" + invoice.toUpperCase(),
      width: 320,
      height: 320,
    });
  } else {
    document.getElementById("qr-wrapper").hidden = true;
  }

  document.getElementById("open").href = link;
  document.getElementById("invoice-view").hidden = false;
  document.getElementById("actions").hidden = false;

  var copy = document.getElementById("copy");
  var copyLabel = document.getElementById("copy-label");
  function copyInvoice() {
    function done() {
      copyLabel.textContent = "Copied";
      setTimeout(function () {
        copyLabel.textContent = "Copy";
      }, 1500);
    }
    function fallback() {
      var area = document.createElement("textarea");
      area.value = invoice;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      done();
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(invoice).then(done, fallback);
    } else {
      fallback();
    }
  }
  copy.addEventListener("click", copyInvoice);
  document.getElementById("qr-wrapper").addEventListener("click", copyInvoice);

  // setTimeout overflows past ~24.8 days, so skip far-off expiries.
  if (expires !== null && expires - Date.now() < 2147483647) {
    setTimeout(showEmpty, expires - Date.now(), "expired");
  }

  if (autoOpen) location.href = link;
})();
