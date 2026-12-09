/* =====================================================================
   Генератор плашек Bodycam
   Плашка рисуется на <canvas> — предпросмотр и экспорт используют одну
   и ту же функцию drawPlaque(), поэтому PNG совпадает с превью 1:1.
   ===================================================================== */

'use strict';

// ---------- Элементы страницы ----------
const el = {
  title:     document.getElementById('title'),
  device:    document.getElementById('device'),
  start:     document.getElementById('start'),
  duration:  document.getElementById('duration'),
  accent:    document.getElementById('accent'),
  textColor: document.getElementById('textColor'),
  bgColor:   document.getElementById('bgColor'),
  bgAlpha:   document.getElementById('bgAlpha'),
  bgAlphaValue: document.getElementById('bgAlphaValue'),
  showButtons: document.getElementById('showButtons'),
  scale:     document.getElementById('scale'),
  exportSize: document.getElementById('exportSize'),
  sizeInfo:  document.getElementById('sizeInfo'),
  preview:   document.getElementById('preview'),
  download:  document.getElementById('download'),
  reset:     document.getElementById('reset'),
};

const DEFAULTS = {
  title: 'Ведется запись',
  device: '631-871',
  start: '10.12.2026 / 00:50',
  duration: '00:00:03',
  accent: '#ff3040',
  textColor: '#ffffff',
  bgColor: '#000000',
  bgAlpha: 72,
  showButtons: true,
  scale: 2,
};

// Геометрия плашки (логические пиксели, 1×)
const L = {
  padX: 16,
  padY: 13,
  radius: 10,       // скругление самой плашки
  borderWidth: 2,

  titleSize: 20,    // размер шрифта заголовка
  titleH: 24,       // высота строки заголовка
  dotR: 6,          // радиус красной точки
  dotGap: 10,       // отступ точки от текста
  glow: 10,         // свечение точки

  rowSize: 18,      // размер шрифта строк
  lineH: 24,        // высота строки
  gapTitle: 7,      // отступ после заголовка

  btnH: 34,         // высота кнопок
  btnGap: 12,       // зазор между кнопками
  btnRadius: 8,
  btnBorder: 1.5,

  minW: 400,        // минимальная ширина плашки
};

// Канвас только для измерения текста
const measureCanvas = document.createElement('canvas');
const measureCtx = measureCanvas.getContext('2d');

// ---------- Вспомогательные функции ----------

/** Скруглённый прямоугольник (совместимо со старыми браузерами) */
function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** #rrggbb -> 'rgba(r,g,b,a)' */
function hexToRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(0,0,0,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Читаем текущие настройки из полей ввода */
function getConfig() {
  return {
    title: el.title.value.trim() || DEFAULTS.title,
    device: el.device.value.trim(),
    start: el.start.value.trim(),
    duration: el.duration.value.trim(),
    accent: el.accent.value,
    textColor: el.textColor.value,
    bgColor: el.bgColor.value,
    bgAlpha: (Number(el.bgAlpha.value) || 0) / 100,
    showButtons: el.showButtons.checked,
    scale: Number(el.scale.value) || 1,
  };
}

/** Строки плашки */
function getLines(c) {
  return [
    `Номер устройства: ${c.device}`,
    `Начало записи: ${c.start}`,
    `Время записи: ${c.duration}`,
  ];
}

// ---------- Расчёт размеров ----------

function layout(c) {
  const lines = getLines(c);
  const ctx = measureCtx;

  ctx.font = `bold ${L.rowSize}px Arial, sans-serif`;
  const linesW = lines.map(t => ctx.measureText(t).width);

  ctx.font = `bold ${L.titleSize}px Arial, sans-serif`;
  const titleW = L.dotR * 2 + L.dotGap + ctx.measureText(c.title).width;

  const contentW = Math.max(...linesW, titleW);
  const w = Math.max(L.minW, Math.ceil(contentW + L.padX * 2));

  const buttonsH = c.showButtons ? L.gapTitle + L.btnH : 0;
  const h = L.padY * 2 + L.titleH + L.gapTitle + L.lineH * lines.length + buttonsH;

  return { w, h, lines };
}

// ---------- Отрисовка плашки ----------

/**
 * Рисует плашку в точке (0,0) текущего контекста.
 * Контекст должен быть масштабирован так, что 1 единица = 1 логический пиксель.
 */
function drawPlaque(ctx, c, m) {
  ctx.save();

  // --- фон (может быть полностью прозрачным) ---
  roundRectPath(ctx, L.borderWidth / 2, L.borderWidth / 2,
                m.w - L.borderWidth, m.h - L.borderWidth, L.radius);
  if (c.bgAlpha > 0) {
    ctx.fillStyle = hexToRgba(c.bgColor, c.bgAlpha);
    ctx.fill();
  }

  // --- рамка ---
  ctx.lineWidth = L.borderWidth;
  ctx.strokeStyle = c.accent;
  ctx.stroke();

  ctx.textBaseline = 'middle';

  // --- заголовок: светящаяся точка + текст ---
  const titleY = L.padY + L.titleH / 2;
  const dotX = L.padX + L.dotR;

  ctx.save();
  ctx.shadowColor = c.accent;
  ctx.shadowBlur = L.glow;
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(dotX, titleY, L.dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `bold ${L.titleSize}px Arial, sans-serif`;
  ctx.fillStyle = c.textColor;
  ctx.fillText(c.title, dotX + L.dotR + L.dotGap, titleY + 1);

  // --- строки данных ---
  ctx.font = `bold ${L.rowSize}px Arial, sans-serif`;
  const rowsTop = L.padY + L.titleH + L.gapTitle;
  m.lines.forEach((line, i) => {
    const y = rowsTop + L.lineH * (i + 0.5);
    ctx.fillText(line, L.padX, y);
  });

  // --- кнопки пауза / стоп ---
  if (c.showButtons) {
    const btnY = rowsTop + L.lineH * m.lines.length + L.gapTitle;
    const innerW = m.w - L.padX * 2;
    const bw = (innerW - L.btnGap) / 2;

    drawButton(ctx, L.padX, btnY, bw, L.btnH, 'pause', c);
    drawButton(ctx, L.padX + bw + L.btnGap, btnY, bw, L.btnH, 'stop', c);
  }

  ctx.restore();
}

/** Одна кнопка-обводка с иконкой */
function drawButton(ctx, x, y, w, h, icon, c) {
  roundRectPath(ctx, x, y, w, h, L.btnRadius);
  ctx.lineWidth = L.btnBorder;
  ctx.strokeStyle = c.accent;
  ctx.stroke();

  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.fillStyle = c.textColor;

  if (icon === 'pause') {
    const barW = 4.5;
    const barH = 14;
    const gap = 5;
    roundRectPath(ctx, cx - gap / 2 - barW, cy - barH / 2, barW, barH, 1.5);
    ctx.fill();
    roundRectPath(ctx, cx + gap / 2, cy - barH / 2, barW, barH, 1.5);
    ctx.fill();
  } else {
    roundRectPath(ctx, cx - 6, cy - 6, 12, 12, 1.5);
    ctx.fill();
  }
}

// ---------- Предпросмотр ----------

function render() {
  const c = getConfig();
  const m = layout(c);
  const dpr = window.devicePixelRatio || 1;

  const canvas = el.preview;
  canvas.width = Math.round(m.w * dpr);
  canvas.height = Math.round(m.h * dpr);
  canvas.style.width = m.w + 'px';
  canvas.style.height = m.h + 'px';

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, m.w, m.h);
  drawPlaque(ctx, c, m);

  // Подписи размеров
  el.sizeInfo.textContent = `${m.w} × ${m.h} px`;
  const s = c.scale;
  el.exportSize.textContent = `${Math.round(m.w * s)} × ${Math.round(m.h * s)} px`;
  el.bgAlphaValue.textContent = `${Math.round(c.bgAlpha * 100)}%`;
}

// ---------- Экспорт в PNG ----------

function exportPNG() {
  const c = getConfig();
  const m = layout(c);
  const s = c.scale;

  const off = document.createElement('canvas');
  off.width = Math.round(m.w * s);
  off.height = Math.round(m.h * s);

  const ctx = off.getContext('2d');
  ctx.scale(s, s);
  drawPlaque(ctx, c, m);

  const safeDevice = (c.device || 'plaque').replace(/[^\w\-]+/g, '_');
  const filename = `bodycam-${safeDevice}-${m.w}x${m.h}@${s}x.png`;

  off.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

// ---------- Сброс ----------

function resetAll() {
  el.title.value = DEFAULTS.title;
  el.device.value = DEFAULTS.device;
  el.start.value = DEFAULTS.start;
  el.duration.value = DEFAULTS.duration;
  el.accent.value = DEFAULTS.accent;
  el.textColor.value = DEFAULTS.textColor;
  el.bgColor.value = DEFAULTS.bgColor;
  el.bgAlpha.value = DEFAULTS.bgAlpha;
  el.showButtons.checked = DEFAULTS.showButtons;
  el.scale.value = String(DEFAULTS.scale);
  render();
}

// ---------- Привязка событий ----------

[
  el.title, el.device, el.start, el.duration,
  el.accent, el.textColor, el.bgColor, el.bgAlpha,
  el.showButtons, el.scale,
].forEach(node => {
  node.addEventListener('input', render);
  node.addEventListener('change', render);
});

el.download.addEventListener('click', exportPNG);
el.reset.addEventListener('click', resetAll);

// Первый рендер
render();

/* =====================================================================
   Вкладки
   ===================================================================== */

document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'censor') renderCensor();
  });
});

/* =====================================================================
   Вкладка 2: Цензура лица / глаз
   Загрузка фото → перетаскиваемая область → эффект → экспорт PNG.
   ===================================================================== */

const cz = {
  file:   document.getElementById('censorFile'),
  stage:  document.getElementById('czStage'),
  canvas: document.getElementById('czCanvas'),
  hint:   document.getElementById('czHint'),
  info:   document.getElementById('czInfo'),
  color:  document.getElementById('czColor'),
  text:   document.getElementById('czText'),
  block:  document.getElementById('czBlock'),
  blockV: document.getElementById('czBlockValue'),
  blur:   document.getElementById('czBlur'),
  blurV:  document.getElementById('czBlurValue'),
  reseed: document.getElementById('czReseed'),
  bar:    document.getElementById('czBar'),
  square: document.getElementById('czSquare'),
  download: document.getElementById('czDownload'),
};

const C = {
  img: null,          // HTMLImageElement или null
  name: 'image',
  mode: 'solid',      // solid | pixel | blur | glitch
  region: { x: 0, y: 0, w: 100, h: 40 },
  scale: 1,           // CSS-пиксель на пиксель изображения
  seed: 42,
  drag: null,         // { type:'move'|'resize', corner?, ox?, oy? }
};

const MIN_REGION = 24;        // минимальный размер области (пиксели изображения)
const HANDLE_TOL = 12;        // чувствительность углов (CSS-пиксели)

// ---------- Вспомогательные ----------

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Нужен ли чёрный или белый текст поверх блока */
function readableTextColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#000000' : '#ffffff';
}

function clampRegion() {
  const img = C.img;
  if (!img) return;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const r = C.region;
  r.w = Math.max(MIN_REGION, Math.min(r.w, iw));
  r.h = Math.max(MIN_REGION, Math.min(r.h, ih));
  r.x = Math.max(0, Math.min(r.x, iw - r.w));
  r.y = Math.max(0, Math.min(r.y, ih - r.h));
}

function defaultRegion() {
  const img = C.img;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  C.region = {
    x: Math.round(iw * 0.28),
    y: Math.round(ih * 0.12),
    w: Math.round(iw * 0.44),
    h: Math.max(MIN_REGION, Math.round(ih * 0.14)),
  };
  clampRegion();
}

// ---------- Загрузка изображения ----------

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    C.img = img;
    C.name = (file.name || 'image').replace(/\.[^.]+$/, '');
    defaultRegion();
    cz.download.disabled = false;
    cz.canvas.classList.add('visible');
    cz.hint.classList.add('hidden');
    renderCensor();
  };
  img.src = url;
}

cz.file.addEventListener('change', () => {
  if (cz.file.files && cz.file.files[0]) loadImageFile(cz.file.files[0]);
  cz.file.value = '';
});

// Перетаскивание файла на сцену
['dragenter', 'dragover'].forEach(ev => {
  cz.stage.addEventListener(ev, e => {
    e.preventDefault();
    cz.stage.classList.add('dragover');
  });
});
['dragleave', 'drop'].forEach(ev => {
  cz.stage.addEventListener(ev, e => {
    e.preventDefault();
    cz.stage.classList.remove('dragover');
  });
});
cz.stage.addEventListener('drop', e => {
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) loadImageFile(f);
});

// Вставка из буфера обмена (Ctrl+V)
window.addEventListener('paste', e => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) { loadImageFile(f); e.preventDefault(); }
      break;
    }
  }
});

// ---------- Режимы и настройки ----------

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    C.mode = btn.dataset.mode;
    document.querySelectorAll('.opt').forEach(o => {
      o.classList.toggle('visible', o.dataset.opt === C.mode);
    });
    renderCensor();
  });
});

cz.color.addEventListener('input', renderCensor);
cz.text.addEventListener('input', renderCensor);
cz.block.addEventListener('input', () => {
  cz.blockV.textContent = cz.block.value;
  renderCensor();
});
cz.blur.addEventListener('input', () => {
  cz.blurV.textContent = cz.blur.value;
  renderCensor();
});
cz.reseed.addEventListener('click', () => {
  C.seed = Math.floor(Math.random() * 1e9);
  renderCensor();
});

// Формы области
cz.bar.addEventListener('click', () => {
  if (!C.img) return;
  const iw = C.img.naturalWidth, ih = C.img.naturalHeight;
  const cx = C.region.x + C.region.w / 2;
  const cy = C.region.y + C.region.h / 2;
  C.region.w = Math.round(iw * 0.55);
  C.region.h = Math.max(MIN_REGION, Math.round(ih * 0.11));
  C.region.x = cx - C.region.w / 2;
  C.region.y = cy - C.region.h / 2;
  clampRegion();
  renderCensor();
});

cz.square.addEventListener('click', () => {
  if (!C.img) return;
  const iw = C.img.naturalWidth, ih = C.img.naturalHeight;
  const cx = C.region.x + C.region.w / 2;
  const cy = C.region.y + C.region.h / 2;
  const side = Math.round(Math.min(iw, ih) * 0.35);
  C.region.w = side;
  C.region.h = side;
  C.region.x = cx - side / 2;
  C.region.y = cy - side / 2;
  clampRegion();
  renderCensor();
});

// ---------- Отрисовка эффекта (координаты = пиксели изображения) ----------

function applyEffect(ctx) {
  const img = C.img;
  const r = C.region;

  if (C.mode === 'solid') {
    ctx.fillStyle = cz.color.value;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    const label = cz.text.value.trim();
    if (label) {
      const fs = Math.min(r.h * 0.6, (r.w * 1.6) / Math.max(4, label.length));
      ctx.font = `bold ${fs}px Arial, sans-serif`;
      ctx.fillStyle = readableTextColor(cz.color.value);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + fs * 0.05);
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
    }
    return;
  }

  if (C.mode === 'pixel') {
    const block = Math.max(2, Number(cz.block.value) || 16);
    const bw = Math.max(1, Math.round(r.w / block));
    const bh = Math.max(1, Math.round(r.h / block));
    const tmp = document.createElement('canvas');
    tmp.width = bw;
    tmp.height = bh;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, bw, bh);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, bw, bh, r.x, r.y, r.w, r.h);
    ctx.restore();
    return;
  }

  if (C.mode === 'blur') {
    const amount = Math.max(1, Number(cz.blur.value) || 12);
    const tmp = document.createElement('canvas');
    tmp.width = img.naturalWidth;
    tmp.height = img.naturalHeight;
    const tctx = tmp.getContext('2d');
    tctx.filter = `blur(${amount}px)`;
    tctx.drawImage(img, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
    return;
  }

  if (C.mode === 'glitch') {
    const rnd = mulberry32(C.seed);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    // Сдвиг полосами
    const slices = Math.max(6, Math.round(r.h / 10));
    const sh = r.h / slices;
    for (let i = 0; i < slices; i++) {
      const off = (rnd() * 2 - 1) * r.w * 0.18;
      ctx.drawImage(img, r.x, r.y + i * sh, r.w, sh, r.x + off, r.y + i * sh, r.w, sh);
    }

    // Цветной шум
    const cols = ['#ff2f40', '#2fff9f', '#2f6fff', '#ffffff', '#000000', '#ffe14a'];
    for (let i = 0; i < 70; i++) {
      const bwx = 2 + rnd() * r.w * 0.14;
      const bhy = 2 + rnd() * 12;
      const x = r.x + rnd() * Math.max(1, r.w - bwx);
      const y = r.y + rnd() * Math.max(1, r.h - bhy);
      ctx.globalAlpha = 0.25 + rnd() * 0.6;
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.fillRect(x, y, bwx, bhy);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

// ---------- Предпросмотр ----------

function renderCensor() {
  const canvas = cz.canvas;
  const img = C.img;

  if (!img) {
    cz.info.textContent = 'фото не загружено';
    return;
  }

  clampRegion();

  const maxW = Math.max(240, cz.stage.clientWidth - 24);
  const maxH = Math.max(320, Math.round(window.innerHeight * 0.62));
  const iw = img.naturalWidth, ih = img.naturalHeight;
  let s = Math.min(maxW / iw, maxH / ih, 2);
  if (!(s > 0)) s = 1;
  C.scale = s;

  const dw = Math.round(iw * s);
  const dh = Math.round(ih * s);
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.round(dw * dpr);
  canvas.height = Math.round(dh * dpr);
  canvas.style.width = dw + 'px';
  canvas.style.height = dh + 'px';

  const ctx = canvas.getContext('2d');

  // Картинка + эффект (координаты изображения)
  ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
  ctx.drawImage(img, 0, 0);
  applyEffect(ctx);

  // Оверлей области (только предпросмотр, координаты CSS)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = C.region;
  const x = r.x * s, y = r.y * s, w = r.w * s, h = r.h * s;

  ctx.save();
  ctx.strokeStyle = '#ff3040';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);

  // Угловые ручки
  ctx.fillStyle = '#ff3040';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  for (const [hx, hy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.fillRect(hx - 4.5, hy - 4.5, 9, 9);
    ctx.strokeRect(hx - 4.5, hy - 4.5, 9, 9);
  }
  ctx.restore();

  cz.info.textContent = `${iw}×${ih} · область ${Math.round(r.w)}×${Math.round(r.h)}`;
}

// ---------- Перемещение / изменение области ----------

function eventToImage(e) {
  const rect = cz.canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / C.scale,
    y: (e.clientY - rect.top) / C.scale,
  };
}

function hitHandle(p) {
  const r = C.region;
  const tol = HANDLE_TOL / C.scale;
  const corners = {
    tl: { x: r.x, y: r.y },
    tr: { x: r.x + r.w, y: r.y },
    bl: { x: r.x, y: r.y + r.h },
    br: { x: r.x + r.w, y: r.y + r.h },
  };
  for (const key of Object.keys(corners)) {
    const c = corners[key];
    if (Math.abs(p.x - c.x) <= tol && Math.abs(p.y - c.y) <= tol) return key;
  }
  return null;
}

cz.canvas.addEventListener('pointerdown', e => {
  if (!C.img) return;
  const p = eventToImage(e);
  const r = C.region;
  const handle = hitHandle(p);

  if (handle) {
    C.drag = { type: 'resize', corner: handle, ox: p.x, oy: p.y, start: { ...r } };
  } else if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
    C.drag = { type: 'move', ox: p.x - r.x, oy: p.y - r.y };
    cz.canvas.style.cursor = 'grabbing';
  } else {
    return;
  }
  cz.canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});

cz.canvas.addEventListener('pointermove', e => {
  if (!C.img) return;
  const p = eventToImage(e);
  const r = C.region;
  const iw = C.img.naturalWidth, ih = C.img.naturalHeight;

  if (!C.drag) {
    // Смена курсора при наведении на ручку
    const over = hitHandle(p) ||
      (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    cz.canvas.style.cursor = over ? 'move' : 'crosshair';
    return;
  }

  if (C.drag.type === 'move') {
    r.x = p.x - C.drag.ox;
    r.y = p.y - C.drag.oy;
  } else {
    const s = C.drag.start;
    const c = C.drag.corner;
    let x1 = s.x, y1 = s.y, x2 = s.x + s.w, y2 = s.y + s.h;
    if (c === 'tl' || c === 'bl') x1 = p.x; else x2 = p.x;
    if (c === 'tl' || c === 'tr') y1 = p.y; else y2 = p.y;
    x1 = Math.max(0, Math.min(x1, x2 - MIN_REGION));
    y1 = Math.max(0, Math.min(y1, y2 - MIN_REGION));
    x2 = Math.min(iw, Math.max(x2, x1 + MIN_REGION));
    y2 = Math.min(ih, Math.max(y2, y1 + MIN_REGION));
    r.x = x1; r.y = y1; r.w = x2 - x1; r.h = y2 - y1;
  }
  clampRegion();
  renderCensor();
});

function endDrag(e) {
  if (!C.drag) return;
  C.drag = null;
  cz.canvas.style.cursor = 'crosshair';
  try { cz.canvas.releasePointerCapture(e.pointerId); } catch (_) { /* нет захвата */ }
}
cz.canvas.addEventListener('pointerup', endDrag);
cz.canvas.addEventListener('pointercancel', endDrag);

// ---------- Экспорт ----------

cz.download.addEventListener('click', () => {
  const img = C.img;
  if (!img) return;

  const off = document.createElement('canvas');
  off.width = img.naturalWidth;
  off.height = img.naturalHeight;
  const ctx = off.getContext('2d');
  ctx.drawImage(img, 0, 0);
  applyEffect(ctx);

  const filename = `censor-${C.name || 'image'}.png`;
  off.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
});

// ---------- Реакция на размер окна ----------

window.addEventListener('resize', () => {
  if (C.img) renderCensor();
});
