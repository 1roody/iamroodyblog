// Faint ASCII smoke behind the home page.
// Cheap by design: ~12 fps, glyphs blitted from a pre-rendered atlas, only cells whose glyph
// changed since the last frame are repainted, the grid is capped (cells grow on big screens),
// rAF pauses on hidden tabs, and reduced-motion users get a single still frame.
(() => {
  const canvas = document.getElementById("ascii-fog");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CHARS = " .·:-=+*#%";
  const BITS = "01";
  const LEVELS = 8;          // alpha steps in the atlas
  const BASE_W = 10, BASE_H = 18, BASE_FONT = 12;
  const MAX_CELLS = 9000;
  const FRAME_MS = 1000 / 12;
  const MAX_ALPHA = 0.2;

  // value noise
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const fade = (t) => t * t * (3 - 2 * t);
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const a = perm[perm[X] + Y], b = perm[perm[X + 1] + Y];
    const c = perm[perm[X] + Y + 1], d = perm[perm[X + 1] + Y + 1];
    const u = fade(xf), v = fade(yf);
    const top = a + (b - a) * u, bot = c + (d - c) * u;
    return (top + (bot - top) * v) / 255;
  }

  let dpr = 1, cols = 0, rows = 0, atlas = null, state = null;
  // SW/SH: cell size in whole device pixels, so per-cell clears never leave seams.
  let SW = BASE_W, SH = BASE_H, CELL_W = BASE_W, CELL_H = BASE_H, FONT_DEV = BASE_FONT;
  const symbols = CHARS + BITS;
  let pointerX = -1e4, pointerY = -1e4, lanternX = -1e4, lanternY = -1e4;
  let glitchRow = -1, glitchUntil = 0, nextGlitch = performance.now() + 4000;

  function buildAtlas() {
    atlas = document.createElement("canvas");
    atlas.width = symbols.length * SW;
    atlas.height = LEVELS * SH;
    const a = atlas.getContext("2d");
    a.font = `${FONT_DEV}px "Site Mono", "DejaVu Sans Mono", monospace`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    for (let l = 0; l < LEVELS; l++) {
      a.fillStyle = `rgba(150, 152, 152, ${((l + 1) / LEVELS) * MAX_ALPHA})`;
      for (let s = 0; s < symbols.length; s++) {
        a.fillText(symbols[s], s * SW + SW / 2, l * SH + SH / 2);
      }
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    const grow = Math.max(1, Math.sqrt((w / BASE_W) * (h / BASE_H) / MAX_CELLS));
    SW = Math.round(BASE_W * grow * dpr); SH = Math.round(BASE_H * grow * dpr);
    CELL_W = SW / dpr; CELL_H = SH / dpr; FONT_DEV = BASE_FONT * grow * dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    cols = Math.ceil(w / CELL_W);
    rows = Math.ceil(h / CELL_H);
    state = new Uint8Array(cols * rows);
    buildAtlas();
  }

  function draw(now) {
    const t = now / 1000;

    if (!still && now > nextGlitch) {
      glitchRow = (Math.random() * rows) | 0;
      glitchUntil = now + 90 + Math.random() * 160;
      nextGlitch = now + 5000 + Math.random() * 7000;
    }
    const glitching = now < glitchUntil;

    lanternX += (pointerX - lanternX) * 0.12;
    lanternY += (pointerY - lanternY) * 0.12;

    const sw = SW, sh = SH;
    const bitBase = CHARS.length;
    for (let r = 0; r < rows; r++) {
      const yn = r / rows;
      // smoke pools near the floor and thins out toward the top
      const weight = 0.25 + 0.85 * yn * yn;
      const isGlitch = glitching && (r === glitchRow || r === glitchRow + 1);
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        let code = 0, sym = 0, level = 0;
        const n1 = noise(c * 0.045 + t * 0.03, r * 0.09 + t * 0.12);
        const n2 = noise(c * 0.11 - t * 0.05, r * 0.19 + t * 0.2);
        let d = ((n1 * 0.65 + n2 * 0.35) - 0.42) * 2.6 * weight;

        const dx = c * CELL_W - lanternX, dy = r * CELL_H - lanternY;
        const dist2 = dx * dx + dy * dy;
        const lantern = dist2 < 40000 ? 1 - Math.sqrt(dist2) / 200 : 0;
        d += lantern * 0.35;

        if (isGlitch) {
          if (Math.random() < 0.55) {
            sym = bitBase + (Math.random() < 0.5 ? 0 : 1);
            level = 3 + ((Math.random() * 3) | 0);
            code = 1 + sym * LEVELS + level;
          }
        } else if (d > 0.1) {
          if (d > 1) d = 1;
          sym = Math.min(CHARS.length - 1, 1 + ((d * (CHARS.length - 1)) | 0));
          level = Math.min(LEVELS - 1, (d * LEVELS) | 0);
          code = 1 + sym * LEVELS + level;
        }
        if (code === state[i]) continue;
        state[i] = code;
        const x = c * sw, y = r * sh;
        ctx.clearRect(x, y, sw, sh);
        if (code) ctx.drawImage(atlas, sym * sw, level * sh, sw, sh, x, y, sw, sh);
      }
    }
  }

  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < FRAME_MS) return;
    last = now;
    draw(now);
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resize(); if (still) draw(0); }, 150);
  });
  if (!still) {
    window.addEventListener("pointermove", (e) => { pointerX = e.clientX; pointerY = e.clientY; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { pointerX = pointerY = -1e4; });
  }

  (document.fonts ? document.fonts.load(`${BASE_FONT}px "Site Mono"`) : Promise.resolve())
    .catch(() => {})
    .then(() => {
      resize();
      canvas.classList.add("on");
      if (still) draw(0);
      else requestAnimationFrame(loop);
    });
})();
