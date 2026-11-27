const API_URL = "https://script.google.com/macros/s/AKfycbzJUn-nI7EQ9DyrW19d4LfqZfpc-diN0Tg_HHucmUVFOQFvcsqHBfxj1W_92n0NaKjc2Q/exec";
const SESSION_KEY = "pbfc_session_v1";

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

// Converts legacy drive.google.com/uc?id=... links into iOS Safari-compatible lh3 CDN URLs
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
    saveSession({ mobile: s.mobile, pin: s.pin, user: data.user, players: data.players });
    return getSession();
  }
  return s;
}

// Center-crops any camera/gallery image into an exact 600x600 1:1 JPEG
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
