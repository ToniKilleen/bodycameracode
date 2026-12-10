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
  plaqueFormat: document.getElementById('plaqueFormat'),
  gifRangeRow:  document.getElementById('gifRangeRow'),
  gifFrom:   document.getElementById('gifFrom'),
  gifTo:     document.getElementById('gifTo'),
  plaqueHint:   document.getElementById('plaqueHint'),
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

function exportPlaquePNG() {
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

// ---------- Экспорт в GIF (счётчик времени) ----------

/** "00:00:03" → секунды (null, если неверный формат) */
function parseHMS(s) {
  const m = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(String(s || '').trim());
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** секунды → "00:00:03" */
function formatHMS(t) {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return String(h).padStart(2, '0') + ':' +
         String(m).padStart(2, '0') + ':' +
         String(s).padStart(2, '0');
}

/**
 * GIF с бегущим счётчиком «Время записи»:
 * от `gifFrom` до `gifTo` включительно, один кадр = одна секунда (реальное время).
 * Возвращает Uint8Array готового GIF.
 */
async function encodePlaqueGIF() {
  const from = parseHMS(el.gifFrom.value);
  const to = parseHMS(el.gifTo.value);
  if (from === null || to === null) {
    throw new Error('Формат времени: ЧЧ:ММ:СС, например 00:00:03');
  }
  if (to <= from) throw new Error('«Счёт до» должен быть позже «Счёт от»');
  const totalSec = to - from;
  if (totalSec > 600) throw new Error('Отсчёт длиннее 10 минут — уменьши диапазон');

  const c0 = getConfig();

  // Ширина плашки — под самую длинную строку времени во всех кадрах
  measureCtx.font = `bold ${L.rowSize}px Arial, sans-serif`;
  const lineW = str => measureCtx.measureText(`Время записи: ${str}`).width;
  let bestDur = c0.duration;
  if (lineW(formatHMS(from)) > lineW(bestDur)) bestDur = formatHMS(from);
  if (lineW(formatHMS(to)) > lineW(bestDur)) bestDur = formatHMS(to);

  const c = { ...c0, duration: bestDur };
  const m = layout(c);
  const s = Number(el.scale.value) || 1;
  const W = Math.round(m.w * s);
  const H = Math.round(m.h * s);

  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const ctx = off.getContext('2d');

  const n = totalSec + 1;   // кадры: from, from+1, …, to
  const getFrame = i => {
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, m.w, m.h);
    const lines = [
      `Номер устройства: ${c.device}`,
      `Начало записи: ${c.start}`,
      `Время записи: ${formatHMS(from + i)}`,
    ];
    drawPlaque(ctx, c, { ...m, lines });
    return ctx.getImageData(0, 0, W, H).data;
  };
  const getDelay = () => 100;   // 100 единиц GIF = 1 секунда на кадр
  return encodeGIF(n, W, H, GIF_FPS, getFrame, getDelay);
}

// ---------- UI формата плашки ----------

function updatePlaqueFormatUI() {
  const fmt = el.plaqueFormat.value;
  el.gifRangeRow.hidden = fmt !== 'gif';
  el.download.textContent = '⬇ Скачать ' + fmt.toUpperCase();

  if (fmt !== 'gif') {
    el.plaqueHint.textContent =
      'PNG сохраняется с прозрачным фоном — его можно наложить поверх видео в любом редакторе.';
    return;
  }

  const from = parseHMS(el.gifFrom.value);
  const to = parseHMS(el.gifTo.value);
  el.plaqueHint.textContent = (from !== null && to !== null && to > from && to - from <= 600)
    ? `GIF идёт в реальном времени: ${to - from} секунд, счётчик обновляется каждую секунду. ` +
      'В GIF прозрачность фона только «вкл/выкл» — для полностью прозрачного фона поставь прозрачность 0%.'
    : 'Укажи «Счёт от» и «Счёт до» в формате ЧЧ:ММ:СС — например 00:00:03 и 00:00:10 (максимум 10 минут).';
}

['change', 'input'].forEach(ev => {
  el.plaqueFormat.addEventListener(ev, updatePlaqueFormatUI);
  el.gifFrom.addEventListener(ev, updatePlaqueFormatUI);
  el.gifTo.addEventListener(ev, updatePlaqueFormatUI);
});

el.download.addEventListener('click', async () => {
  const fmt = el.plaqueFormat.value;
  if (fmt !== 'gif') {
    exportPlaquePNG();
    return;
  }

  const btn = el.download;
  btn.disabled = true;
  try {
    btn.textContent = '⏳ Готовлю GIF…';
    const bytes = await encodePlaqueGIF();
    const safeDevice = (getConfig().device || 'plaque').replace(/[^\w\-]+/g, '_');
    const range = `${(el.gifFrom.value || '').replace(/[^\d]/g, '')}-${(el.gifTo.value || '').replace(/[^\d]/g, '')}`;
    downloadBytes(bytes, 'image/gif', `bodycam-${safeDevice}-${range}.gif`);
  } catch (err) {
    console.error(err);
    alert('Не удалось создать GIF: ' + (err && err.message ? err.message : err));
  } finally {
    btn.disabled = false;
    updatePlaqueFormatUI();
  }
});
el.reset.addEventListener('click', resetAll);

// Первый рендер
render();
updatePlaqueFormatUI();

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
   - фото необязательно: без него — отдельная картинка с прозрачным фоном
   - перетаскиваемая область (перемещение и изменение за углы)
   - режимы: сплошной блок с подписью, пиксели, размытие, глитч
   - анимированный глитч в предпросмотре
   - экспорт: PNG (кадр) / GIF и MP4 (анимация с выбором длительности)
   ===================================================================== */

const cz = {
  file:     document.getElementById('censorFile'),
  remove:   document.getElementById('czRemove'),
  sizeRow:  document.getElementById('czSizeRow'),
  wInput:   document.getElementById('czW'),
  hInput:   document.getElementById('czH'),
  stage:    document.getElementById('czStage'),
  canvas:   document.getElementById('czCanvas'),
  hint:     document.getElementById('czHint'),
  info:     document.getElementById('czInfo'),
  color:    document.getElementById('czColor'),
  text:     document.getElementById('czText'),
  block:    document.getElementById('czBlock'),
  blockV:   document.getElementById('czBlockValue'),
  blur:     document.getElementById('czBlur'),
  blurV:    document.getElementById('czBlurValue'),
  animate:  document.getElementById('czAnimate'),
  reseed:   document.getElementById('czReseed'),
  bar:      document.getElementById('czBar'),
  square:   document.getElementById('czSquare'),
  format:   document.getElementById('czFormat'),
  duration: document.getElementById('czDuration'),
  durationWrap: document.getElementById('czDurationWrap'),
  exportHint:   document.getElementById('czExportHint'),
  download: document.getElementById('czDownload'),
};

const C = {
  img: null,                    // HTMLImageElement или null (= режим «без фото»)
  name: 'image',
  mode: 'solid',                // solid | pixel | blur | glitch
  region: { x: 64, y: 108, w: 512, h: 100 },
  scale: 1,                     // CSS-пиксель на пиксель источника
  seed: 42,
  drag: null,
  standaloneW: 640,
  standaloneH: 360,
  animRaf: 0,
  animStart: 0,
  animFrame: -1,
};

const MIN_REGION = 24;
const HANDLE_TOL = 12;
const ANIM_FPS = 12;   // предпросмотр глитча
const GIF_FPS = 10;    // кадры GIF
const MP4_FPS = 24;    // кадры MP4

// ---------- Вспомогательные ----------

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function readableTextColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#000000' : '#ffffff';
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function sourceSize() {
  return C.img
    ? { w: C.img.naturalWidth, h: C.img.naturalHeight }
    : { w: C.standaloneW, h: C.standaloneH };
}

function clampRegion() {
  const s = sourceSize();
  const r = C.region;
  r.w = Math.max(MIN_REGION, Math.min(r.w, s.w));
  r.h = Math.max(MIN_REGION, Math.min(r.h, s.h));
  r.x = Math.max(0, Math.min(r.x, s.w - r.w));
  r.y = Math.max(0, Math.min(r.y, s.h - r.h));
}

function defaultRegion() {
  const iw = C.img.naturalWidth, ih = C.img.naturalHeight;
  C.region = {
    x: Math.round(iw * 0.28),
    y: Math.round(ih * 0.12),
    w: Math.round(iw * 0.44),
    h: Math.max(MIN_REGION, Math.round(ih * 0.14)),
  };
  clampRegion();
}

function defaultRegionStandalone() {
  const w = C.standaloneW, h = C.standaloneH;
  C.region = {
    x: Math.round(w * 0.1),
    y: Math.round(h * 0.3),
    w: Math.round(w * 0.8),
    h: Math.max(MIN_REGION, Math.round(h * 0.28)),
  };
  clampRegion();
}

// ---------- Загрузка и удаление фото ----------

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    C.img = img;
    C.name = (file.name || 'image').replace(/\.[^.]+$/, '');
    defaultRegion();
    cz.remove.hidden = false;
    cz.sizeRow.hidden = true;
    cz.stage.classList.remove('standalone');
    cz.hint.classList.add('hidden');
    cz.canvas.classList.add('visible');
    updateModeAvailability();
    renderCensor();
  };
  img.src = url;
}

cz.file.addEventListener('change', () => {
  if (cz.file.files && cz.file.files[0]) loadImageFile(cz.file.files[0]);
  cz.file.value = '';
});

cz.remove.addEventListener('click', () => {
  C.img = null;
  C.name = 'image';
  cz.remove.hidden = true;
  cz.sizeRow.hidden = false;
  cz.stage.classList.add('standalone');
  defaultRegionStandalone();
  updateModeAvailability();
  renderCensor();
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

// Размеры холста в режиме «без фото»
function readStandaloneSize() {
  const w = parseInt(cz.wInput.value, 10);
  const h = parseInt(cz.hInput.value, 10);
  if (w >= 32 && w <= 4096) C.standaloneW = w;
  if (h >= 32 && h <= 4096) C.standaloneH = h;
  clampRegion();
  renderCensor();
}
cz.wInput.addEventListener('input', readStandaloneSize);
cz.hInput.addEventListener('input', readStandaloneSize);

// ---------- Режимы ----------

function setMode(mode) {
  C.mode = mode;
  document.querySelectorAll('.mode-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === mode));
  document.querySelectorAll('.opt').forEach(o =>
    o.classList.toggle('visible', o.dataset.opt === mode));
  renderCensor();
}

function updateModeAvailability() {
  document.querySelectorAll('.mode-btn').forEach(b => {
    const needsPhoto = b.dataset.mode === 'pixel' || b.dataset.mode === 'blur';
    b.disabled = needsPhoto && !C.img;
  });
  if (!C.img && (C.mode === 'pixel' || C.mode === 'blur')) setMode('solid');
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    setMode(btn.dataset.mode);
  });
});

// ---------- Настройки эффектов ----------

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
cz.animate.addEventListener('change', renderCensor);
cz.reseed.addEventListener('click', () => {
  C.seed = Math.floor(Math.random() * 1e9);
  renderCensor();
});

// Формы области
cz.bar.addEventListener('click', () => {
  const s = sourceSize();
  const cx = C.region.x + C.region.w / 2;
  const cy = C.region.y + C.region.h / 2;
  C.region.w = Math.round(s.w * 0.55);
  C.region.h = Math.max(MIN_REGION, Math.round(s.h * 0.11));
  C.region.x = cx - C.region.w / 2;
  C.region.y = cy - C.region.h / 2;
  clampRegion();
  renderCensor();
});

cz.square.addEventListener('click', () => {
  const s = sourceSize();
  const cx = C.region.x + C.region.w / 2;
  const cy = C.region.y + C.region.h / 2;
  const side = Math.round(Math.min(s.w, s.h) * 0.35);
  C.region.w = side;
  C.region.h = side;
  C.region.x = cx - side / 2;
  C.region.y = cy - side / 2;
  clampRegion();
  renderCensor();
});

// ---------- Отрисовка эффекта (координаты = пиксели источника) ----------

/** Заливка области + опциональная подпись (сплошной блок и база глитча без фото) */
function drawBlockContent(ctx, x, y, w, h) {
  ctx.fillStyle = cz.color.value;
  ctx.fillRect(x, y, w, h);
  const label = cz.text.value.trim();
  if (label) {
    const fs = Math.min(h * 0.6, (w * 1.6) / Math.max(4, label.length));
    ctx.font = `bold ${fs}px Arial, sans-serif`;
    ctx.fillStyle = readableTextColor(cz.color.value);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + fs * 0.05);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
}

function applyEffect(ctx, frame) {
  const img = C.img;
  const r = C.region;
  const f = frame || 0;

  if (C.mode === 'solid') {
    drawBlockContent(ctx, r.x, r.y, r.w, r.h);
    return;
  }

  if (C.mode === 'pixel') {
    if (!img) return;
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
    if (!img) return;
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
    const rnd = mulberry32(C.seed + f * 1013);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    if (img) {
      // Сдвиг фото полосами
      const slices = Math.max(6, Math.round(r.h / 10));
      const sh = r.h / slices;
      for (let i = 0; i < slices; i++) {
        const off = (rnd() * 2 - 1) * r.w * 0.18;
        ctx.drawImage(img, r.x, r.y + i * sh, r.w, sh, r.x + off, r.y + i * sh, r.w, sh);
      }
    } else {
      // Без фото: база (блок с подписью) сдвигается полосами, промежутки прозрачны
      const tmp = document.createElement('canvas');
      tmp.width = Math.max(1, Math.round(r.w));
      tmp.height = Math.max(1, Math.round(r.h));
      const tctx = tmp.getContext('2d');
      drawBlockContent(tctx, 0, 0, tmp.width, tmp.height);
      const slices = Math.max(6, Math.round(r.h / 10));
      const sh = tmp.height / slices;
      for (let i = 0; i < slices; i++) {
        const off = (rnd() * 2 - 1) * r.w * 0.18;
        ctx.drawImage(tmp, 0, i * sh, tmp.width, sh, r.x + off, r.y + i * sh, tmp.width, sh);
      }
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

/** Кадр сцены на контекст (без рамки-оверлея) */
function drawScene(ctx, frame, forceBlack) {
  const s = sourceSize();
  if (forceBlack) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s.w, s.h);
  }
  if (C.img) ctx.drawImage(C.img, 0, 0);
  applyEffect(ctx, frame);
}

// ---------- Предпросмотр ----------

function animationActive() {
  return C.mode === 'glitch' &&
    cz.animate.checked &&
    document.getElementById('tab-censor').classList.contains('active');
}

function syncAnim() {
  const want = animationActive();
  if (want) {
    if (C.animRaf) return;
    C.animStart = performance.now();
    C.animFrame = -1;
    const tick = t => {
      if (!animationActive()) { C.animRaf = 0; return; }
      const f = Math.floor((t - C.animStart) / (1000 / ANIM_FPS));
      if (f !== C.animFrame) {
        C.animFrame = f;
        renderCensor(f);
      }
      C.animRaf = requestAnimationFrame(tick);
    };
    C.animRaf = requestAnimationFrame(tick);
  } else if (C.animRaf) {
    cancelAnimationFrame(C.animRaf);
    C.animRaf = 0;
  }
}

function renderCensor(frame) {
  const canvas = cz.canvas;
  const s = sourceSize();

  clampRegion();

  const maxW = Math.max(240, cz.stage.clientWidth - 24);
  const maxH = Math.max(320, Math.round(window.innerHeight * 0.62));
  let sc = Math.min(maxW / s.w, maxH / s.h, 2);
  if (!(sc > 0)) sc = 1;
  C.scale = sc;

  const dw = Math.round(s.w * sc);
  const dh = Math.round(s.h * sc);
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.round(dw * dpr);
  const ph = Math.round(dh * dpr);

  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  canvas.style.width = dw + 'px';
  canvas.style.height = dh + 'px';

  const f = frame !== undefined
    ? frame
    : (animationActive() ? Math.max(0, C.animFrame) : 0);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0);
  ctx.clearRect(0, 0, s.w, s.h);
  drawScene(ctx, f, false);

  // Оверлей области (только предпросмотр)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = C.region;
  const x = r.x * sc, y = r.y * sc, w = r.w * sc, h = r.h * sc;

  ctx.save();
  ctx.strokeStyle = '#ff3040';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);

  ctx.fillStyle = '#ff3040';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  for (const [hx, hy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.fillRect(hx - 4.5, hy - 4.5, 9, 9);
    ctx.strokeRect(hx - 4.5, hy - 4.5, 9, 9);
  }
  ctx.restore();

  cz.info.textContent = `${s.w}×${s.h} · область ${Math.round(r.w)}×${Math.round(r.h)}`;

  syncAnim();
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
  const p = eventToImage(e);
  const r = C.region;
  const handle = hitHandle(p);

  if (handle) {
    C.drag = { type: 'resize', corner: handle, start: { ...r } };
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
  const p = eventToImage(e);
  const r = C.region;
  const s = sourceSize();

  if (!C.drag) {
    const over = hitHandle(p) ||
      (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    cz.canvas.style.cursor = over ? 'move' : 'crosshair';
    return;
  }

  if (C.drag.type === 'move') {
    r.x = p.x - C.drag.ox;
    r.y = p.y - C.drag.oy;
  } else {
    const st = C.drag.start;
    const c = C.drag.corner;
    let x1 = st.x, y1 = st.y, x2 = st.x + st.w, y2 = st.y + st.h;
    if (c === 'tl' || c === 'bl') x1 = p.x; else x2 = p.x;
    if (c === 'tl' || c === 'tr') y1 = p.y; else y2 = p.y;
    x1 = Math.max(0, Math.min(x1, x2 - MIN_REGION));
    y1 = Math.max(0, Math.min(y1, y2 - MIN_REGION));
    x2 = Math.min(s.w, Math.max(x2, x1 + MIN_REGION));
    y2 = Math.min(s.h, Math.max(y2, y1 + MIN_REGION));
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

// =====================================================================
// Экспорт
// =====================================================================

function downloadBytes(bytes, mime, filename) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function exportBaseName() {
  return `censor-${C.name || 'image'}`;
}

// ---------- PNG (один кадр) ----------

function exportCensorPNG() {
  const s = sourceSize();
  const off = document.createElement('canvas');
  off.width = s.w;
  off.height = s.h;
  const ctx = off.getContext('2d');
  drawScene(ctx, 0, false);
  off.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportBaseName() + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

// ---------- GIF-энкодер (LZW + медианный срез, без зависимостей) ----------

function ByteBuf() {
  this.parts = [];
  this.n = 0;
}
ByteBuf.prototype.u8 = function (v) {
  this.parts.push(Uint8Array.of(v & 255));
  this.n++;
};
ByteBuf.prototype.u16 = function (v) {
  this.parts.push(Uint8Array.of(v & 255, (v >> 8) & 255));
  this.n += 2;
};
ByteBuf.prototype.str = function (s) {
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
  this.parts.push(b);
  this.n += s.length;
};
ByteBuf.prototype.raw = function (arr) {
  this.parts.push(arr);
  this.n += arr.length;
};
ByteBuf.prototype.done = function () {
  const out = new Uint8Array(this.n);
  let o = 0;
  for (const p of this.parts) { out.set(p, o); o += p.length; }
  return out;
};

/** Медианный срез: packed-цвета (0xRRGGBB) → палитра ≤ maxColors */
function medianCut(samples, maxColors) {
  if (samples.length === 0) return [];
  if (samples.length <= maxColors) return [...new Set(samples)];

  const mkBox = list => {
    let rmin = 255, rmax = 0, gmin = 255, gmax = 0, bmin = 255, bmax = 0;
    for (const c of list) {
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
      if (r < rmin) rmin = r; if (r > rmax) rmax = r;
      if (g < gmin) gmin = g; if (g > gmax) gmax = g;
      if (b < bmin) bmin = b; if (b > bmax) bmax = b;
    }
    const rr = rmax - rmin, gr = gmax - gmin, br = bmax - bmin;
    let ch = 0, rng = rr;
    if (gr > rng) { ch = 1; rng = gr; }
    if (br > rng) { ch = 2; rng = br; }
    return { list, ch, rng };
  };

  const boxes = [mkBox(samples)];
  while (boxes.length < maxColors) {
    let bi = -1;
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      if (bx.list.length < 2 || bx.rng <= 0) continue;
      if (bi < 0 || bx.rng > boxes[bi].rng ||
          (bx.rng === boxes[bi].rng && bx.list.length > boxes[bi].list.length)) bi = i;
    }
    if (bi < 0) break;
    const bx = boxes[bi];
    const ch = bx.ch;
    const key = c => ch === 0 ? ((c >> 16) & 255) : ch === 1 ? ((c >> 8) & 255) : (c & 255);
    bx.list.sort((a, b) => key(a) - key(b));
    const mid = bx.list.length >> 1;
    boxes.splice(bi, 1, mkBox(bx.list.slice(0, mid)), mkBox(bx.list.slice(mid)));
  }

  return boxes.map(bx => {
    let r = 0, g = 0, b = 0;
    for (const c of bx.list) { r += (c >> 16) & 255; g += (c >> 8) & 255; b += c & 255; }
    const n = bx.list.length || 1;
    return ((Math.round(r / n)) << 16) | ((Math.round(g / n)) << 8) | Math.round(b / n);
  });
}

/** Квантование кадра: палитра (индекс 0 = прозрачный) + индексы пикселей */
function quantizeFrame(rgba, w, h) {
  const total = w * h;
  const step = Math.max(1, Math.ceil(Math.sqrt(total / 60000)));

  const samples = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (rgba[o + 3] >= 128) samples.push((rgba[o] << 16) | (rgba[o + 1] << 8) | rgba[o + 2]);
  }
  const colors = medianCut(samples, 255);

  const indices = new Uint8Array(total);
  const cache = new Int16Array(32768).fill(-1);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (rgba[o + 3] < 128) continue;          // индекс 0 = прозрачный
    const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let idx = cache[key];
    if (idx < 0) {
      let best = 0, bd = Infinity;
      for (let p = 0; p < colors.length; p++) {
        const c = colors[p];
        const dr = r - ((c >> 16) & 255), dg = g - ((c >> 8) & 255), db = b - (c & 255);
        const d = dr * dr + dg * dg + db * db;
        if (d < bd) { bd = d; best = p; }
      }
      idx = best + 1;                          // +1: индекс0 зарезервирован
      cache[key] = idx;
    }
    indices[i] = idx;
  }
  return { colors, indices };
}

/** LZW-сжатие для GIF */
function lzwEncode(indices, minCodeSize) {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let codeSize = minCodeSize + 1;
  let next = eoi + 1;
  const dict = new Int32Array(1 << 20);        // ключ (prefix<<8)|k, 0 = пусто
  const out = [];
  let cur = 0, curBits = 0;
  const emit = code => {
    cur |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      out.push(cur & 255);
      cur >>>= 8;
      curBits -= 8;
    }
  };

  emit(clear);
  if (indices.length === 0) {
    emit(eoi);
    if (curBits > 0) out.push(cur & 255);
    return Uint8Array.from(out);
  }

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const v = dict[key];
    if (v !== 0) { prefix = v; continue; }
    emit(prefix);
    if (next === 4096) {
      // Таблица полна — очистка (как в omggif/giflib)
      emit(clear);
      dict.fill(0);
      next = eoi + 1;
      codeSize = minCodeSize + 1;
    } else {
      // Бамп ДО присваивания: код, который сейчас добавляем, должен влезать в биты
      if (next >= (1 << codeSize)) codeSize++;
      dict[key] = next;
      next++;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (curBits > 0) out.push(cur & 255);
  return Uint8Array.from(out);
}

/** Собрать GIF89a: getFrame(i) → Uint8ClampedArray RGBA */
async function encodeGIF(frameCount, width, height, fps, getFrame, getDelayCs) {
  const out = new ByteBuf();
  out.str('GIF89a');
  out.u16(width);
  out.u16(height);
  out.u8(0);   // packed: без глобальной палитры
  out.u8(0);   // фон
  out.u8(0);   // пиксель-аспект

  // NETSCAPE2.0 — бесконечный цикл
  out.u8(0x21); out.u8(0xFF); out.u8(11);
  out.str('NETSCAPE2.0');
  out.u8(3); out.u8(1); out.u16(0); out.u8(0);

  for (let f = 0; f < frameCount; f++) {
    if (f % 6 === 5) await sleep(0);           // не блокировать UI надолго
    const rgba = getFrame(f);
    const { colors, indices } = quantizeFrame(rgba, width, height);
    const delay = Math.max(2, getDelayCs ? getDelayCs(f) : Math.round(100 / fps));

    // Graphic Control Extension: disposal=2, прозрачный индекс 0
    out.u8(0x21); out.u8(0xF9); out.u8(4);
    out.u8(0x09);
    out.u16(delay);
    out.u8(0);
    out.u8(0);

    // Image Descriptor + локальная палитра на 256 цветов
    out.u8(0x2C);
    out.u16(0); out.u16(0);
    out.u16(width); out.u16(height);
    out.u8(0x87);
    out.u8(0); out.u8(0); out.u8(0);           // индекс0 = прозрачный (чёрный)
    for (let i = 0; i < 255; i++) {
      const c = i < colors.length ? colors[i] : 0;
      out.u8((c >> 16) & 255);
      out.u8((c >> 8) & 255);
      out.u8(c & 255);
    }

    out.u8(8);                                  // min code size
    const lzw = lzwEncode(indices, 8);
    for (let p = 0; p < lzw.length; p += 255) {
      const chunk = lzw.subarray(p, p + 255);
      out.u8(chunk.length);
      out.raw(chunk);
    }
    out.u8(0);                                  // конец блоков
  }

  out.u8(0x3B);                                 // trailer
  return out.done();
}

async function exportGIF() {
  const s = sourceSize();
  const dur = Number(cz.duration.value) || 3;
  const n = GIF_FPS * dur;

  const off = document.createElement('canvas');
  off.width = s.w;
  off.height = s.h;
  const ctx = off.getContext('2d');

  const getFrame = i => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);
    drawScene(ctx, i, false);
    return ctx.getImageData(0, 0, s.w, s.h).data;
  };

  await sleep(30);                              // дать кнопке отрисовать статус
  const bytes = await encodeGIF(n, s.w, s.h, GIF_FPS, getFrame);
  downloadBytes(bytes, 'image/gif', exportBaseName() + '.gif');
}

// ---------- MP4 (WebCodecs H.264 + mp4-muxer) ----------

async function pickVideoCodec(w, h, fps) {
  const candidates = [
    'avc1.42E028', 'avc1.4D4028', 'avc1.640028',
    'avc1.42E01F', 'avc1.4D401F', 'avc1.42001F',
  ];
  for (const codec of candidates) {
    try {
      const cfg = { codec, width: w, height: h, framerate: fps, bitrate: 4_000_000 };
      const sup = await VideoEncoder.isConfigSupported(cfg);
      if (sup && sup.supported) return codec;
    } catch (_) { /* пробуем следующий */ }
  }
  throw new Error('H.264-кодировщик не поддерживается этим браузером');
}

async function exportMP4() {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs не поддерживается (нужен Chrome/Edge)');
  }
  if (!window.Mp4Muxer) throw new Error('Библиотека MP4 не загрузилась');

  const s = sourceSize();
  const W = Math.max(2, s.w - (s.w % 2));       // чётные размеры для H.264
  const H = Math.max(2, s.h - (s.h % 2));
  const dur = Number(cz.duration.value) || 3;
  const n = MP4_FPS * dur;

  const codec = await pickVideoCodec(W, H, MP4_FPS);

  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const ctx = off.getContext('2d');

  const muxer = new window.Mp4Muxer.Muxer({
    target: new window.Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: W, height: H },
    fastStart: 'in-memory',
  });

  let encError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: e => { encError = e; },
  });
  encoder.configure({
    codec,
    width: W,
    height: H,
    framerate: MP4_FPS,
    bitrate: Math.min(12_000_000, Math.max(1_500_000, W * H * MP4_FPS * 0.12)),
  });

  const sx = W / s.w, sy = H / s.h;
  const frameDur = Math.round(1e6 / MP4_FPS);

  await sleep(30);
  try {
    for (let i = 0; i < n; i++) {
      if (encError) throw encError;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      drawScene(ctx, i, true);                  // в MP4 нет прозрачности — фон чёрный
      const vf = new VideoFrame(off, {
        timestamp: i * frameDur,
        duration: frameDur,
      });
      encoder.encode(vf, { keyFrame: i % (MP4_FPS * 2) === 0 });
      vf.close();
      if (encoder.encodeQueueSize > 8) await sleep(0);
    }
    await encoder.flush();
    if (encError) throw encError;
    muxer.finalize();
    downloadBytes(muxer.target.buffer, 'video/mp4', exportBaseName() + '.mp4');
  } finally {
    try { encoder.close(); } catch (_) { /* уже закрыт */ }
  }
}

// ---------- UI формата и кнопка скачивания ----------

function updateFormatUI() {
  const fmt = cz.format.value;
  cz.durationWrap.hidden = fmt === 'png';
  cz.download.textContent = '⬇ Скачать ' + fmt.toUpperCase();
  cz.exportHint.textContent = fmt === 'png'
    ? 'PNG — один кадр (прозрачный фон, если без фото).'
    : fmt === 'gif'
      ? 'GIF — анимация глитча, кадры зациклены. Больше длительность — больше файл.'
      : 'MP4 — видео H.264; в MP4 нет прозрачности, поэтому фон чёрный.';
}

cz.format.addEventListener('change', updateFormatUI);
cz.format.addEventListener('input', updateFormatUI);

cz.download.addEventListener('click', async () => {
  const fmt = cz.format.value;
  const btn = cz.download;
  btn.disabled = true;
  try {
    if (fmt === 'png') {
      await sleep(20);
      exportCensorPNG();
    } else if (fmt === 'gif') {
      btn.textContent = '⏳ Готовлю GIF…';
      await exportGIF();
    } else {
      btn.textContent = '⏳ Готовлю MP4…';
      await exportMP4();
    }
  } catch (err) {
    console.error(err);
    alert('Не удалось экспортировать: ' + (err && err.message ? err.message : err));
  } finally {
    btn.disabled = false;
    updateFormatUI();
  }
});

// ---------- Реакция на размер окна ----------

window.addEventListener('resize', () => renderCensor());

// ---------- Инициализация ----------

(function initCensor() {
  // MP4 доступен только при наличии WebCodecs и загруженной библиотеки
  const mp4Option = cz.format.querySelector('option[value="mp4"]');
  if (mp4Option &&
      (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined' || !window.Mp4Muxer)) {
    mp4Option.disabled = true;
  }

  defaultRegionStandalone();
  cz.remove.hidden = true;
  cz.sizeRow.hidden = false;
  updateModeAvailability();
  updateFormatUI();
  cz.canvas.classList.add('visible');
  cz.stage.classList.add('standalone');
  renderCensor();
})();

