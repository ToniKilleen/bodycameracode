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
