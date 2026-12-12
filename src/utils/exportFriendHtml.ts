import {
  DEFAULT_IMAGES,
  InvitationConfig,
  buildGoogleMapsUrl,
  parseTimeOptions,
} from '../types/invitation';

function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return m;
    }
  });
}

async function imageUrlToDataUrl(url: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });
    const maxW = 540;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return null;
  }
}

const FALLBACK_SVG_AVATAR =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='380' viewBox='0 0 300 380'><rect width='300' height='380' fill='%23ffe6ef'/><circle cx='150' cy='140' r='56' fill='%23f79ec0' opacity='0.55'/><path d='M60 330c0-55 40-95 90-95s90 40 90 95' fill='%23f38ab3' opacity='0.55'/><text x='150' y='356' text-anchor='middle' font-family='sans-serif' font-size='16' fill='%23b83f6f'>Coquette Yearbook</text></svg>";

export async function downloadStandaloneFriendHtml(
  config: InvitationConfig
): Promise<void> {
  const portraitSrc =
    config.avatarDataUrl ||
    (await imageUrlToDataUrl(DEFAULT_IMAGES.portrait)) ||
    FALLBACK_SVG_AVATAR;

  const options = parseTimeOptions(config.timeSlots);
  const mapsUrl = buildGoogleMapsUrl(config.place);
  const targetTimestamp = new Date(config.eventDateISO).getTime();
  const safeTargetTs = Number.isFinite(targetTimestamp)
    ? targetTimestamp
    : Date.now() + 7 * 86400000;

  const optionsHtml = options
    .map(
      (opt) =>
        `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
    )
    .join('\n              ');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Thiệp mời kỷ yếu — ${escapeHtml(config.name)}</title>
  <style>
    :root {
      --bg-cream: #fff7fa;
      --pink-100: #ffe6ef;
      --pink-200: #ffc8dc;
      --pink-300: #f79ec0;
      --rose-500: #d95b8c;
      --rose-600: #b83f6f;
      --ink: #4a2434;
      --muted: #7c4d62;
      --card: rgba(255, 255, 255, 0.94);
      --border: rgba(217, 91, 140, 0.24);
      --shadow: 0 18px 45px rgba(184, 63, 111, 0.14);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      color: var(--ink);
      background-color: var(--bg-cream);
      background-image:
        linear-gradient(45deg, rgba(255, 200, 220, 0.34) 25%, transparent 25%),
        linear-gradient(-45deg, rgba(255, 200, 220, 0.34) 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, rgba(255, 200, 220, 0.34) 75%),
        linear-gradient(-45deg, transparent 75%, rgba(255, 200, 220, 0.34) 75%);
      background-size: 36px 36px;
      background-position: 0 0, 0 18px, 18px -18px, -18px 0;
      min-height: 100vh;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 40;
      display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;
      padding: 10px 14px; background: rgba(255, 245, 249, 0.92);
      backdrop-filter: blur(10px); border-bottom: 1px solid var(--border);
    }
    .btn {
      appearance: none; border: 1px solid var(--border); background: #fff;
      color: var(--ink); padding: 8px 14px; border-radius: 999px;
      font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .btn.primary {
      background: linear-gradient(135deg, #f38ab3, #d95b8c);
      color: #fff; border: none;
    }
    .container { max-width: 680px; margin: 28px auto 64px; padding: 0 16px; }
    .card {
      background: var(--card); border: 2px dashed rgba(217, 91, 140, 0.35);
      border-radius: 28px; padding: 34px 26px; box-shadow: var(--shadow);
      text-align: center;
    }
    .bow-svg { width: 84px; height: auto; display: block; margin: 0 auto 10px; }
    .kicker {
      font-size: 12px; letter-spacing: 0.22em; text-transform: uppercase;
      color: var(--rose-500); font-weight: 700; margin-bottom: 8px;
    }
    h1 {
      margin: 6px 0 18px; font-size: clamp(30px, 6vw, 44px);
      color: var(--rose-600); font-weight: 800;
    }
    .avatar-wrap {
      width: 148px; height: 186px; margin: 0 auto 22px; border-radius: 999px;
      padding: 6px; background: linear-gradient(180deg, #fff, #ffd4e4);
      border: 3px solid var(--pink-300);
      box-shadow: 0 10px 24px rgba(217, 91, 140, 0.18); overflow: hidden;
    }
    .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; border-radius: 999px; display: block; }
    .info-grid { display: grid; gap: 12px; text-align: left; margin: 18px 0 22px; }
    .info-box { background: #fff9fb; border: 1px solid var(--border); border-radius: 18px; padding: 14px 16px; }
    .info-label { font-size: 12px; font-weight: 700; color: var(--rose-500); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 4px; }
    .info-value { font-size: 15px; font-weight: 600; color: var(--ink); }
    .map-link { display: inline-block; margin-top: 8px; font-size: 13px; color: var(--rose-600); font-weight: 700; text-decoration: none; }
    .map-link:hover { text-decoration: underline; }
    .countdown { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 18px 0 24px; }
    .cd-item { background: var(--pink-100); border: 1px solid var(--border); border-radius: 16px; padding: 12px 6px; }
    .cd-num { font-size: 22px; font-weight: 800; color: var(--rose-600); font-variant-numeric: tabular-nums; }
    .cd-lbl { font-size: 11px; color: var(--muted); font-weight: 600; }
    .rsvp-section { margin-top: 24px; padding-top: 22px; border-top: 1px dashed var(--border); text-align: left; }
    .rsvp-section h2 { margin: 0 0 12px; font-size: 20px; color: var(--rose-600); text-align: center; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 5px; }
    .field input, .field select, .field textarea {
      width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border);
      background: #fff; font-size: 14px; color: var(--ink);
    }
    .muted-note { font-size: 12px; color: var(--muted); margin-top: 8px; text-align: center; }
    .thank-you {
      display: none; background: #fff0f6; border: 1px solid var(--pink-300);
      border-radius: 18px; padding: 20px; text-align: center; color: var(--rose-600); font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn" id="musicBtn" type="button">♪ Hộp nhạc: Tắt</button>
    <button class="btn primary" id="copyFriendLinkBtn" type="button">Copy link bạn bè</button>
  </div>

  <main class="container">
    <section class="card">
      <svg class="bow-svg" viewBox="0 0 120 64" fill="none" aria-hidden="true">
        <path d="M52 32C32 10 10 14 12 32C14 50 36 52 52 32Z" fill="#f79ec0" stroke="#d95b8c" stroke-width="2.5"/>
        <path d="M68 32C88 10 110 14 108 32C106 50 84 52 68 32Z" fill="#f79ec0" stroke="#d95b8c" stroke-width="2.5"/>
        <path d="M54 36L38 60L48 58L60 40L72 58L82 60L66 36Z" fill="#f38ab3" stroke="#d95b8c" stroke-width="2"/>
        <rect x="52" y="23" width="16" height="18" rx="7" fill="#d95b8c"/>
      </svg>

      <div class="kicker">${escapeHtml(config.subtitle)}</div>
      <h1>${escapeHtml(config.name)}</h1>

      <div class="avatar-wrap">
        <img alt="Ảnh kỷ yếu ${escapeHtml(config.name)}" src="${portraitSrc}" />
      </div>

      <div class="info-grid">
        <div class="info-box">
          <div class="info-label">Khung giờ chụp ảnh</div>
          <div class="info-value">${escapeHtml(config.timeSlots)}</div>
        </div>
        <div class="info-box">
          <div class="info-label">Địa điểm</div>
          <div class="info-value">${escapeHtml(config.place)}</div>
          <a class="map-link" target="_blank" rel="noopener noreferrer" href="${escapeHtml(mapsUrl)}">Mở Google Maps →</a>
        </div>
      </div>

      <div class="countdown" aria-label="Đếm ngược">
        <div class="cd-item"><div class="cd-num" id="cdDays">00</div><div class="cd-lbl">Ngày</div></div>
        <div class="cd-item"><div class="cd-num" id="cdHours">00</div><div class="cd-lbl">Giờ</div></div>
        <div class="cd-item"><div class="cd-num" id="cdMins">00</div><div class="cd-lbl">Phút</div></div>
        <div class="cd-item"><div class="cd-num" id="cdSecs">00</div><div class="cd-lbl">Giây</div></div>
      </div>

      <section class="rsvp-section">
        <h2>Xác nhận tham dự &amp; Lưu bút</h2>
        <form id="rsvpForm">
          <div class="field">
            <label for="guestName">Tên của bạn *</label>
            <input id="guestName" type="text" required placeholder="Nhập tên để gửi xác nhận..." />
          </div>
          <div class="field">
            <label for="attendance">Tham dự khung giờ nào?</label>
            <select id="attendance">
              ${optionsHtml}
            </select>
          </div>
          <div class="field">
            <label for="wishText">Lời chúc lưu bút (Không bắt buộc)</label>
            <textarea id="wishText" rows="3" placeholder="Viết vài lời chúc cho Trang nhé..."></textarea>
          </div>
          <button class="btn primary" style="width:100%" type="submit">Gửi xác nhận</button>
          <p class="muted-note">Sau khi gửi, phần lưu bút sẽ tự khóa lại để giữ riêng tư.</p>
        </form>
        <div class="thank-you" id="thankYouBox">
          Cảm ơn bạn đã gửi xác nhận! Lưu bút của bạn đã được ghi nhận và khóa chế độ xem danh sách.
        </div>
      </section>
    </section>
  </main>

  <script>
    const STORAGE_KEY = "qtrang_yearbook_guestbook_v1";
    const SUBMITTED_KEY = "qtrang_yearbook_submitted_v1";
    const form = document.getElementById("rsvpForm");
    const thankYouBox = document.getElementById("thankYouBox");

    if (localStorage.getItem(SUBMITTED_KEY) === "1") {
      form.style.display = "none";
      thankYouBox.style.display = "block";
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const entry = {
        name: document.getElementById("guestName").value.trim(),
        attendance: document.getElementById("attendance").value,
        wish: document.getElementById("wishText").value.trim(),
        at: new Date().toLocaleString("vi-VN")
      };
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      list.unshift(entry);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      localStorage.setItem(SUBMITTED_KEY, "1");
      form.style.display = "none";
      thankYouBox.style.display = "block";
    });

    document.getElementById("copyFriendLinkBtn").addEventListener("click", async () => {
      const btn = document.getElementById("copyFriendLinkBtn");
      try {
        await navigator.clipboard.writeText(window.location.href);
        btn.textContent = "Đã copy link!";
        setTimeout(() => { btn.textContent = "Copy link bạn bè"; }, 2000);
      } catch {}
    });

    let audioCtx, timerId, playing = false;
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    document.getElementById("musicBtn").addEventListener("click", () => {
      const btn = document.getElementById("musicBtn");
      if (!playing) {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        let i = 0;
        const playNote = () => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = notes[i % notes.length];
          gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.55);
          osc.connect(gain); gain.connect(audioCtx.destination);
          osc.start(); osc.stop(audioCtx.currentTime + 0.6);
          i++;
        };
        playNote();
        timerId = setInterval(playNote, 650);
        playing = true;
        btn.textContent = "♪ Hộp nhạc: Bật";
      } else {
        clearInterval(timerId);
        playing = false;
        btn.textContent = "♪ Hộp nhạc: Tắt";
      }
    });

    const target = ${safeTargetTs};
    function tick() {
      const diff = Math.max(0, target - Date.now());
      document.getElementById("cdDays").textContent = String(Math.floor(diff / 86400000)).padStart(2, "0");
      document.getElementById("cdHours").textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
      document.getElementById("cdMins").textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
      document.getElementById("cdSecs").textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
    }
    tick();
    setInterval(tick, 1000);
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
