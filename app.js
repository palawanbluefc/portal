const API_URL = "https://script.google.com/macros/s/AKfycbzJUn-nI7EQ9DyrW19d4LfqZfpc-diN0Tg_HHucmUVFOQFvcsqHBfxj1W_92n0NaKjc2Q/exec";
const SESSION_KEY = "pbfc_session_v1";
const SCHOOLS_CACHE_KEY = "pbfc_schools_v1";

let loadedSchools = [];

async function loadSchoolsDatalist(datalistId = "ppc-schools") {
  const dl = document.getElementById(datalistId);
  if (!dl) return;

  // 1. Use session schools or localStorage cache immediately for zero-lag typing
  const session = getSession();
  if (session && Array.isArray(session.schools) && session.schools.length > 0) {
    loadedSchools = session.schools;
    renderSchoolOptions(dl, loadedSchools);
    return;
  }

  try {
    const cached = JSON.parse(localStorage.getItem(SCHOOLS_CACHE_KEY) || "[]");
    if (cached.length > 0) {
      loadedSchools = cached;
      renderSchoolOptions(dl, loadedSchools);
    }
  } catch (e) {}

  // 2. Fetch fresh list from the Google Sheet "Schools" tab
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "get_schools" })
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.schools)) {
      loadedSchools = data.schools;
      localStorage.setItem(SCHOOLS_CACHE_KEY, JSON.stringify(loadedSchools));
      renderSchoolOptions(dl, loadedSchools);
    }
  } catch (e) {}
}

function renderSchoolOptions(dl, schools) {
  dl.innerHTML = "";
  schools.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s.name;
    const loc = [s.barangay, s.municipality, s.province].filter(Boolean).join(", ");
    if (loc) opt.label = loc;
    dl.appendChild(opt);
  });
}

// Formats names to Proper Case while preserving "de los", "dela", "III", "Jr.", etc.
function toProperName(str, isMiddleName = false) {
  let clean = String(str || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  if (isMiddleName && /^(no|none|n\/a|-)$/i.test(clean)) return "";

  const lowerParticles = new Set(["de", "del", "dela", "los", "las", "ng", "sa"]);
  const upperSuffixes = new Set(["II", "III", "IV", "V", "VI"]);

  return clean.split(" ").map((word) => {
    const upper = word.toUpperCase().replace(/\./g, "");
    if (upperSuffixes.has(upper)) return upper;
    if (upper === "JR" || upper === "SR") return upper[0] + upper[1].toLowerCase() + ".";

    const lower = word.toLowerCase();
    if (lowerParticles.has(lower)) return lower;

    return lower.split("-").map(part =>
      part ? part.charAt(0).toUpperCase() + part.slice(1) : ""
    ).join("-");
  }).join(" ");
}

// Formats addresses and custom school names cleanly, preserving exact match from Schools tab
function toProperPhrase(str) {
  let clean = String(str || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";

  const exactSchool = loadedSchools.find(s => s.name.toLowerCase() === clean.toLowerCase());
  if (exactSchool) return exactSchool.name;

  const smallWords = new Set(["of", "the", "and", "in", "at", "de", "del", "dela", "los", "las"]);
  return clean.split(" ").map((word, idx) => {
    const upper = word.toUpperCase();
    if (/^(PSU|PNS|HTU|WPU|PBFC|DEPED|NHS|ES|II|III|IV)$/.test(upper)) return upper;
    const lower = word.toLowerCase();
    if (idx > 0 && smallWords.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join(" ");
}

function saveSession(sessionObj) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
}

function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch (e) {
    return null;
  }
}

function requireAuth() {
  const s = getSession();
  if (!s || !s.user) {
    window.location.href = "index.html";
    return null;
  }
  return s;
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = "index.html";
}

function formatDrivePhotoUrl(url) {
  if (!url) return "";
  const match = String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/) || String(url).match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://lh3.googleusercontent.com/d/${match[1]}=s600`;
  }
  return url;
}

async function refreshSessionData() {
  const s = getSession();
  if (!s) return null;
  const res = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({ action: "login", mobile: s.mobile, pin: s.pin })
  });
  const data = await res.json();
  if (data.success) {
    saveSession({ mobile: s.mobile, pin: s.pin, user: data.user, players: data.players, schools: data.schools || s.schools });
    return getSession();
  }
  return s;
}

function cropImageTo1x1(file, callback) {
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const size = 600;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;

      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      callback(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
