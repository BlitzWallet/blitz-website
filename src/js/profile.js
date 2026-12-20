// /u/:username. netlify/dynamic-profile.js fills the username into the page
// built from pages/profile/index.njk; this loads the avatar and draws the QR.
(function () {
  const root = document.getElementById("profile");
  const username = root.dataset.username;
  const address = username + "@blitzwalletapp.com";
  const SPOKE_COUNTS = [4, 6, 8, 10, 12];

  function getBadgeConfig(bytes) {
  const b = bytes;
  const spokeCount = SPOKE_COUNTS[b[0] % 5];
  const spokeBits = (b[1] << 16) | (b[2] << 8) | b[3];
  const rotationSteps = b[4] % 16;
  const baseAngle = rotationSteps * (360 / spokeCount / 16);
  const spokes = Array.from({ length: spokeCount }, (_, i) => {
    const bits = (spokeBits >> (i * 2)) & 0b11;
    const height =
      bits === 0b11 ? "tall" : bits === 0b01 || bits === 0b10 ? "medium" : "short";
    return { angle: baseAngle + i * (360 / spokeCount), height };
  });
  return { spokes };
  }

  function buildIdenticonSVG(bytes, size) {
  const clipId = `ic-clip-${Math.random().toString(36).slice(2, 8)}`;
  const { spokes } = getBadgeConfig(bytes);
  const cx = size / 2, cy = size / 2, r = size / 2;
  const bgColor = "#e3e3e3";
  const strokeColor = "#262626";
  const tallOuterR = r * 0.85, mediumOuterR = r * 0.65, shortOuterR = r * 0.45;
  const hubR = r * 0.1, ringR = r * 0.3;
  const sw = Math.max(1.5, size * 0.03);
  const lines = spokes
    .map(({ angle, height }) => {
      const rad = (angle - 90) * (Math.PI / 180);
      const tipR = height === "tall" ? tallOuterR : height === "medium" ? mediumOuterR : shortOuterR;
      const opacity = height === "tall" ? 1 : height === "medium" ? 0.7 : 0.4;
      const x1 = cx + hubR * Math.cos(rad), y1 = cy + hubR * Math.sin(rad);
      const x2 = cx + tipR * Math.cos(rad), y2 = cy + tipR * Math.sin(rad);
      return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${strokeColor}" stroke-width="${sw}" stroke-linecap="round" opacity="${opacity}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <defs><clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${bgColor}"/>
    <g clip-path="url(#${clipId})">
      ${lines}
      <circle cx="${cx}" cy="${cy}" r="${ringR}" fill="none" stroke="${strokeColor}" stroke-width="2"/>
      <circle cx="${cx}" cy="${cy}" r="${hubR}" fill="${bgColor}"/>
      <circle cx="${cx}" cy="${cy}" r="${(hubR * 0.55).toFixed(2)}" fill="${strokeColor}"/>
    </g>
  </svg>`;
  }


  function openInApp(event) {
    if (event && event.isTrusted !== true) return;
    window.location.href = "blitz-wallet://u/" + username;
  }

  // Returns the profile object, or null on a network error / non-OK response.
  async function fetchProfileData() {
    try {
      const res = await fetch(`/getTipsData/${encodeURIComponent(username)}`);
      if (!res.ok) return null;
      const payload = await res.json();
      return (payload && payload.data) || payload || {};
    } catch (err) {
      console.error("Failed to load profile data", err);
      return null;
    }
  }

  async function renderAvatar({ uuid, hasProfileImage, storageBaseUrl }) {
    const primaryEl = document.getElementById("avatar-primary");
    const badgeEl = document.getElementById("avatar-badge");
    const toggleEl = document.getElementById("avatar-toggle");

    if (uuid && crypto?.subtle) {
      const bytes = new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(uuid)),
      );
      badgeEl.innerHTML = buildIdenticonSVG(bytes, 125);
      toggleEl.addEventListener("click", () => toggleEl.classList.toggle("flipped"));
    } else {
      badgeEl.hidden = true;
      toggleEl.disabled = true;
    }

    if (hasProfileImage && storageBaseUrl) {
      const img = document.createElement("img");
      img.alt = "";
      img.onload = () => primaryEl.replaceChildren(img);
      img.src = storageBaseUrl;
    }
  }

  const show = (id) => {
    document.getElementById("error").hidden = id !== "error";
    root.hidden = id === "error";
  };

  document.querySelector("#profile .cta-phone").addEventListener("click", (e) => {
    e.preventDefault();
    openInApp(e);
  });

  const addressEl = document.getElementById("address");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      addressEl.textContent = "Copied";
      setTimeout(() => (addressEl.textContent = address), 1500);
    } catch (e) {
      // No clipboard access: the address stays on screen to select by hand.
    }
  };
  addressEl.addEventListener("click", copy);
  document.getElementById("qr").addEventListener("click", copy);
  new window.QRCode(document.getElementById("qr"), { text: address, width: 352, height: 352 });

  fetchProfileData()
    .then((profile) => (profile ? renderAvatar(profile) : show("error")))
    .catch((err) => console.error("Failed to render avatar", err));
})();
