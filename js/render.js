// Motor de renderização dos slides (Canvas 2D, 1080 × 1350).
// O mesmo desenho alimenta o preview e o PNG exportado: o que se vê é o que se baixa.

export const W = 1080;
export const H = 1350;
export const PAD = 80;

export const THEMES = {
  claro: {
    bg: '#fbfaf9', fg: '#050506', muted: '#5f6068', accent: '#0071e3', mark: '#cce5ff',
    divider: '#e2e2e6', dotIdle: '#d4d4d9', dotActive: '#050506', footnote: '#6e6f76', logo: 'black',
  },
  escuro: {
    bg: '#050506', fg: '#ffffff', muted: 'rgba(255,255,255,0.68)', accent: '#2b8cff', mark: 'rgba(0,113,227,0.6)',
    divider: 'rgba(255,255,255,0.16)', dotIdle: 'rgba(255,255,255,0.28)', dotActive: '#ffffff',
    footnote: 'rgba(255,255,255,0.55)', logo: 'white',
  },
  azul: {
    bg: '#0071e3', fg: '#ffffff', muted: 'rgba(255,255,255,0.82)', accent: '#cce5ff', mark: 'rgba(5,5,6,0.26)',
    divider: 'rgba(255,255,255,0.3)', dotIdle: 'rgba(255,255,255,0.4)', dotActive: '#ffffff',
    footnote: 'rgba(255,255,255,0.72)', logo: 'white',
  },
};

// Famílias disponíveis. "title" é o peso usado no título; ls e lh ajustam
// espaçamento entre letras e entre linhas para cada desenho de letra.
const w4 = (prefix, weights) => Object.fromEntries(weights.map((w) => [w, `${prefix}-${w}.ttf`]));

export const FONT_FAMILIES = {
  'Plus Jakarta Sans': { files: w4('PlusJakartaSans', [400, 500, 600, 700, 800]), title: 800, ls: -0.035, lh: 1.06 },
  Inter: { files: w4('Inter', [400, 500, 600, 700, 800]), title: 800, ls: -0.03, lh: 1.08 },
  Ubuntu: { variable: 'Ubuntu-Variable.ttf', range: '300 700', title: 700, ls: -0.02, lh: 1.08 },
  Poppins: { files: w4('Poppins', [400, 600, 700, 800]), title: 700, ls: -0.025, lh: 1.1 },
  Montserrat: { files: w4('Montserrat', [400, 600, 700, 800]), title: 800, ls: -0.03, lh: 1.08 },
  'DM Sans': { files: w4('DMSans', [400, 600, 700, 800]), title: 700, ls: -0.035, lh: 1.06 },
  Manrope: { files: w4('Manrope', [400, 600, 700, 800]), title: 800, ls: -0.03, lh: 1.08 },
  Outfit: { files: w4('Outfit', [400, 600, 700, 800]), title: 700, ls: -0.02, lh: 1.06 },
  'Playfair Display': { files: w4('PlayfairDisplay', [400, 600, 700, 800]), title: 700, ls: -0.01, lh: 1.1, serif: true },
  'DM Serif Display': { files: w4('DMSerifDisplay', [400]), title: 400, ls: -0.01, lh: 1.08, serif: true },
  'Bebas Neue': { files: w4('BebasNeue', [400]), title: 400, ls: 0.01, lh: 0.95 },
};

const fam = (name) => FONT_FAMILIES[name] || FONT_FAMILIES['Plus Jakarta Sans'];
const css = (name, weight, size) => `${weight} ${size}px "${name}", "Plus Jakarta Sans", sans-serif`;

export const usesPhoto = (slide) => slide.layout !== 'texto';
export const isPhoneLayout = (slide) => slide.layout === 'celular' || slide.layout === 'celular-lado';

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const hasLS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

function setFont(ctx, font, lsEm = 0, size = 0) {
  ctx.font = font;
  if (hasLS) ctx.letterSpacing = `${(lsEm * size).toFixed(2)}px`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function isLight(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return false;
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function polygon(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function drawArrow(ctx, x, cy, size, color) {
  const k = size / 24;
  ctx.save();
  ctx.translate(x, cy - size / 2);
  ctx.scale(k, k);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(5, 12); ctx.lineTo(19, 12);
  ctx.moveTo(12, 5); ctx.lineTo(19, 12); ctx.lineTo(12, 19);
  ctx.stroke();
  ctx.restore();
}

// Seta diagonal (↗) usada no botão de chamada
function drawArrowUpRight(ctx, x, cy, size, color) {
  const k = size / 24;
  ctx.save();
  ctx.translate(x, cy - size / 2);
  ctx.scale(k, k);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(6, 18); ctx.lineTo(18, 6);
  ctx.moveTo(8, 6); ctx.lineTo(18, 6); ctx.lineTo(18, 16);
  ctx.stroke();
  ctx.restore();
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function drawContain(ctx, img, x, y, w, h) {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// Foto em modo "cover" dentro de um retângulo, com zoom e deslocamento.
function drawCover(ctx, img, rect, zoomPct, ox, oy) {
  const base = Math.max(rect.w / img.naturalWidth, rect.h / img.naturalHeight);
  const s = base * (zoomPct / 100);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, rect.x + (rect.w - dw) / 2 + ox, rect.y + (rect.h - dh) / 2 + oy, dw, dh);
}

// ---------------------------------------------------------------------------
// Fundo atrás da foto recortada: local desfocado, cor ou imagem própria
// ---------------------------------------------------------------------------

export const BACKDROPS = [
  ['escritorio', 'Escritório'],
  ['escritorio-noite', 'Escritório à noite'],
  ['barbearia', 'Barbearia'],
  ['restaurante', 'Restaurante'],
  ['restaurante-noite', 'Restaurante à noite'],
];

export function backdropSrc(slide) {
  if (slide.photoBg === 'imagem') return slide.photoBgImage || null;
  return BACKDROPS.some(([id]) => id === slide.photoBg) ? `assets/fundos/${slide.photoBg}.jpg` : null;
}

let scratch = null;
// Desfoque que funciona em qualquer navegador: reduz a imagem e amplia de volta.
// Navegadores com filtro de canvas (Chrome, Edge, Firefox) usam desfoque gaussiano real;
// os demais caem no método de reduzir e ampliar a imagem.
const canFilter = (() => {
  try {
    const c = document.createElement('canvas').getContext('2d');
    c.filter = 'blur(2px)';
    return c.filter === 'blur(2px)';
  } catch {
    return false;
  }
})();

// posX de -100 (mostra o lado esquerdo da foto) a 100 (lado direito)
function panX(img, rect, posX) {
  const s = Math.max(rect.w / img.naturalWidth, rect.h / img.naturalHeight);
  const overflow = img.naturalWidth * s - rect.w;
  return (-(posX || 0) / 100) * (overflow / 2);
}

function drawBlurredCover(ctx, img, rect, blur, posX = 0) {
  if (blur <= 0) {
    drawCover(ctx, img, rect, 100, panX(img, rect, posX), 0);
    return;
  }
  if (canFilter) {
    // desenha com sobra nas bordas e recorta, para o desfoque não clarear os cantos
    const m = blur * 2;
    const big = { x: rect.x - m, y: rect.y - m, w: rect.w + m * 2, h: rect.h + m * 2 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.filter = `blur(${blur}px)`;
    drawCover(ctx, img, big, 100, panX(img, big, posX), 0);
    ctx.restore();
    return;
  }
  const k = 1 + blur / 2.5;
  const w = Math.max(2, Math.round(rect.w / k));
  const h = Math.max(2, Math.round(rect.h / k));
  scratch = scratch || document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const sx = scratch.getContext('2d');
  drawCover(sx, img, { x: 0, y: 0, w, h }, 100, panX(img, { w, h }, posX), 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scratch, 0, 0, w, h, rect.x, rect.y, rect.w, rect.h);
}

function drawBackdrop(ctx, slide, rect, assets) {
  if (slide.photoBg === 'cor') {
    ctx.fillStyle = slide.photoBgColor || '#1f3a5f';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    return;
  }
  const src = backdropSrc(slide);
  const img = src && assets.getImage(src);
  if (img) drawBlurredCover(ctx, img, rect, slide.photoBgBlur || 0, slide.photoBgX || 0);
}

function drawPhotoOrPlaceholder(ctx, img, slide, rect, t, preview, assets) {
  if (img) {
    if (assets.hasAlpha(slide.photo)) drawBackdrop(ctx, slide, rect, assets);
    drawCover(ctx, img, rect, slide.photoZoom, slide.photoX, slide.photoY);
    return;
  }
  ctx.fillStyle = slide.theme === 'claro' ? '#e4e6ea' : 'rgba(255,255,255,0.12)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  if (preview) {
    ctx.fillStyle = slide.theme === 'claro' ? '#8a8d95' : 'rgba(255,255,255,0.6)';
    setFont(ctx, '500 30px Inter');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Escolha uma foto no painel', rect.labelX ?? rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.textAlign = 'left';
  }
}

// ---------------------------------------------------------------------------
// Texto rico: *trecho* vira destaque; \n quebra linha
// ---------------------------------------------------------------------------

function parseRich(text, plain = false) {
  const paras = [];
  let hl = false;
  for (const line of String(text || '').split('\n')) {
    const words = [];
    for (const raw of line.split(/ +/)) {
      if (!raw) continue;
      const pieces = [];
      let buf = '';
      for (const ch of raw) {
        if (ch === '*' && !plain) {
          if (buf) pieces.push({ t: buf, hl });
          buf = '';
          hl = !hl;
        } else buf += ch;
      }
      if (buf) pieces.push({ t: buf, hl });
      if (pieces.length) words.push(pieces);
    }
    paras.push(words);
  }
  // remove parágrafos vazios só no fim
  while (paras.length && !paras[paras.length - 1].length) paras.pop();
  return paras;
}

function layoutRich(ctx, text, style, maxW) {
  const { fontFor, ls, size } = style;
  const measure = (t, hl) => {
    setFont(ctx, fontFor(hl), ls, size);
    return ctx.measureText(t).width;
  };
  const spaceW = measure(' ', false);
  const lines = [];
  for (const words of parseRich(text, style.plain)) {
    if (!words.length) { lines.push({ words: [], w: 0 }); continue; }
    let line = [];
    let lw = 0;
    for (const word of words) {
      const pieces = word.map((p) => ({ ...p, w: measure(p.t, p.hl) }));
      const ww = pieces.reduce((a, p) => a + p.w, 0);
      if (line.length && lw + spaceW + ww > maxW) {
        lines.push({ words: line, w: lw });
        line = [];
        lw = 0;
      }
      lw += (line.length ? spaceW : 0) + ww;
      line.push({ pieces, w: ww });
    }
    lines.push({ words: line, w: lw });
  }
  return { lines, spaceW, height: lines.length * size * style.lh };
}

// halo: cor do contorno suave. Quando dado, desenha só o contorno (passo 1);
// o texto em si é desenhado numa segunda chamada, sem halo.
function drawRich(ctx, laid, style, x, y, maxW, align, halo = null) {
  const { size, lh, ls, fontFor, color, hlColor, marker } = style;
  const lineH = size * lh;
  laid.lines.forEach((line, i) => {
    const top = y + i * lineH;
    const baseline = top + (lineH - size) / 2 + size * 0.8;
    let cx = align === 'center' ? x + (maxW - line.w) / 2 : x;

    // posições das peças
    const placed = [];
    line.words.forEach((word, wi) => {
      if (wi) cx += laid.spaceW;
      for (const p of word.pieces) {
        placed.push({ ...p, x: cx, gapBefore: wi > 0 && p === word.pieces[0] });
        cx += p.w;
      }
    });

    if (halo) {
      ctx.save();
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = halo;
      ctx.strokeStyle = halo;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, size * 0.05);
      ctx.shadowColor = halo;
      ctx.shadowBlur = Math.min(60, Math.max(14, size * 0.7));
      for (const p of placed) {
        setFont(ctx, fontFor(p.hl), ls, size);
        // várias passadas com sombra larga: brilho difuso, sem contorno marcado
        for (let k = 0; k < 3; k++) ctx.strokeText(p.t, p.x, baseline);
      }
      ctx.restore();
      return;
    }

    // marca-texto atrás dos trechos destacados (une palavras vizinhas)
    if (marker) {
      const runs = [];
      for (const p of placed) {
        const last = runs[runs.length - 1];
        if (!p.hl) { runs.push(null); continue; }
        if (last && last.end >= p.x - laid.spaceW - 0.5) last.end = p.x + p.w;
        else runs.push({ start: p.x, end: p.x + p.w });
      }
      ctx.fillStyle = marker;
      for (const r of runs) {
        if (!r) continue;
        const padX = size * 0.12;
        roundRect(ctx, r.start - padX, baseline - size * 0.5, r.end - r.start + padX * 2, size * 0.62, size * 0.16);
        ctx.fill();
      }
    }

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (const p of placed) {
      setFont(ctx, fontFor(p.hl), ls, size);
      ctx.fillStyle = p.hl && hlColor ? hlColor : color;
      ctx.fillText(p.t, p.x, baseline);
    }
  });
}

// ---------------------------------------------------------------------------
// Cabeçalho e rodapé (medidas do PREFERENCIAS.md)
// ---------------------------------------------------------------------------

export const VUNNO_LOGO = { dark: 'assets/logo-black.png', light: 'assets/logo-white.png' };

// Logo para o fundo atual: "dark" é a versão escura (para fundos claros), "light" a clara.
export function logoSrc(project, tone) {
  const dark = project.brandLogoDark;
  const light = project.brandLogoLight;
  return tone === 'white' ? light || dark : dark || light;
}

function drawHeader(ctx, project, idx, total, assets, colors) {
  const cy = 100;
  if (project.showHeader) {
    const x = colors.headerX ?? PAD;
    const iconH = project.logoSize || 54;
    const textSize = project.brandSize || 34;
    const src = logoSrc(project, colors.logo);
    const logo = src ? assets.getImage(src) : null;
    let textX = x;
    if (logo) {
      // altura fixa, largura proporcional (logos retangulares não distorcem)
      const iconW = Math.min(iconH * (logo.naturalWidth / logo.naturalHeight), 520);
      drawContain(ctx, logo, x, cy - iconH / 2, iconW, iconH);
      textX = x + iconW + Math.round(iconH * 0.3);
    }
    if (project.brand) {
      setFont(ctx, `700 ${textSize}px "Plus Jakarta Sans"`, -0.025, textSize);
      ctx.fillStyle = colors.brand;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(project.brand, textX, cy + 1);
    }
  }
  // link em pílula no canto superior direito (ocupa o lugar do contador)
  if (colors.pill && project.url) {
    setFont(ctx, '500 24px Inter', 0, 24);
    const tw = ctx.measureText(project.url).width;
    const h = 54;
    const w = tw + 52;
    const x = W - PAD - w;
    ctx.fillStyle = colors.pill.fill;
    roundRect(ctx, x, cy - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = colors.pill.stroke;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x + 0.75, cy - h / 2 + 0.75, w - 1.5, h - 1.5, h / 2);
    ctx.stroke();
    ctx.fillStyle = colors.pill.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(project.url, x + 26, cy + 1);
  } else if (project.showCounter && total > 1) {
    const num = String(idx + 1).padStart(2, '0');
    const tot = String(total).padStart(2, '0');
    setFont(ctx, '600 25px Inter', 0.08, 25);
    ctx.fillStyle = colors.counter;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    if (colors.counterShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 12;
    }
    // letterSpacing adiciona espaço após o último caractere; compensa no alinhamento à direita
    ctx.fillText(`${num} / ${tot}`, W - PAD + (hasLS ? 2 : 0), cy);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }
}

const FOOT_DIV_Y = H - 108;

function drawFooter(ctx, project, idx, total, t, slide) {
  ctx.fillStyle = t.divider;
  ctx.fillRect(PAD, FOOT_DIV_Y, W - PAD * 2, 1.5);
  const cy = FOOT_DIV_Y + 35;

  ctx.textBaseline = 'middle';
  if (project.url) {
    setFont(ctx, '500 24px Inter', 0, 24);
    ctx.fillStyle = t.muted;
    ctx.textAlign = 'left';
    ctx.fillText(project.url, PAD, cy);
  }

  let right = W - PAD;
  const isLast = idx === total - 1;
  const extra = (slide.footerRight || '').trim();
  if (extra) {
    // texto próprio do slide no lugar do "Deslize"
    setFont(ctx, '600 23px Inter', 0, 23);
    ctx.fillStyle = t.fg;
    ctx.textAlign = 'right';
    ctx.fillText(extra, right, cy);
    right -= ctx.measureText(extra).width + 26;
    ctx.textAlign = 'left';
  } else if (project.showSwipe && total > 1 && !isLast) {
    drawArrow(ctx, right - 24, cy, 24, t.fg);
    setFont(ctx, '500 23px Inter', 0, 23);
    ctx.fillStyle = t.fg;
    ctx.textAlign = 'right';
    const label = project.swipeText || 'Deslize';
    ctx.fillText(label, right - 24 - 10, cy);
    right = right - 24 - 10 - ctx.measureText(label).width - 26;
    ctx.textAlign = 'left';
  }
  if (project.showDots && total > 1) {
    const widths = Array.from({ length: total }, (_, i) => (i === idx ? 30 : 9));
    const gap = 9;
    let x = right - (widths.reduce((a, b) => a + b, 0) + gap * (total - 1));
    widths.forEach((w, i) => {
      ctx.fillStyle = i === idx ? t.dotActive : t.dotIdle;
      roundRect(ctx, x, cy - 4.5, w, 9, 4.5);
      ctx.fill();
      x += w + gap;
    });
  }
}

// ---------------------------------------------------------------------------
// Grafismos da capa diagonal
// ---------------------------------------------------------------------------

const DIAG_PHOTO = [[830, 0], [1080, 0], [1080, 1350], [330, 1350]];

function drawWave(ctx, x, y, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < 4; i++) {
    const dir = i % 2 === 0 ? -14 : 14;
    ctx.quadraticCurveTo(x + 16 + i * 32, y + dir, x + 32 + i * 32, y);
  }
  ctx.stroke();
}

// Largura do triângulo do topo: 385 no padrão, maior quando logo + nome não cabem nele.
function topTriangleWidth(ctx, project, assets) {
  if (!project.showHeader) return 385;
  const iconH = project.logoSize || 54;
  const textSize = project.brandSize || 34;
  let right = 64;
  const src = logoSrc(project, 'white');
  const logo = src ? assets.getImage(src) : null;
  if (logo) right += Math.min(iconH * (logo.naturalWidth / logo.naturalHeight), 520) + Math.round(iconH * 0.3);
  if (project.brand) {
    setFont(ctx, `700 ${textSize}px "Plus Jakarta Sans"`, -0.025, textSize);
    right += ctx.measureText(project.brand).width;
  }
  // a altura fica fixa (não invade o texto); só a largura cresce até a hipotenusa
  // passar com folga pela base do cabeçalho
  const y = 100 + Math.max(iconH, textSize) / 2;
  return Math.max(385, Math.ceil((right + 34) / (1 - y / 465)));
}

// Triângulo azul do canto inferior direito: sempre por cima da foto.
export function shapeColors(slide) {
  const main = slide.shapeColor || '#0071e3';
  const sep = slide.shapeSeparate;
  return {
    top: sep ? slide.shapeColorTop || main : main,
    strip: sep ? slide.shapeColorStrip || main : main,
    corner: sep ? slide.shapeColorCorner || main : main,
  };
}

function drawDiagonalCorner(ctx, slide) {
  ctx.fillStyle = shapeColors(slide).corner;
  polygon(ctx, [[1080, 1040], [1080, 1350], [960, 1350]]);
  ctx.fill();
}

function drawDiagonalGraphics(ctx, t, slide, topW = 385) {
  const col = shapeColors(slide);
  ctx.fillStyle = col.top;
  polygon(ctx, [[0, 0], [topW, 0], [0, 465]]); ctx.fill();
  ctx.fillStyle = col.strip;
  // faixa paralela à borda diagonal da foto (830,0 → 330,1350), com respiro de 24px
  polygon(ctx, [[330, 1135], [386, 1135], [306, 1350], [250, 1350]]); ctx.fill();

  if (!slide.graphics) return;
  ctx.strokeStyle = t.fg;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  drawWave(ctx, 338, 345, t.fg);
  ctx.beginPath();
  ctx.moveTo(-10, 1190); ctx.bezierCurveTo(60, 1180, 128, 1245, 134, 1358);
  ctx.moveTo(-10, 1236); ctx.bezierCurveTo(38, 1230, 88, 1276, 92, 1358);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Celular (desenhado no próprio slide; a foto enviada vira a tela)
// ---------------------------------------------------------------------------

const PHONE_RATIO = 2.06;
const PHONE_COLORS = {
  preto: { body: '#1d1d21', rim: '#55555d', btn: '#2c2c32', side: ['#3a3a41', '#0c0c0f'] },
  prata: { body: '#d9dadf', rim: '#f6f6f8', btn: '#babbc2', side: ['#e6e7eb', '#8e8f96'] },
  branco: { body: '#f3f3f5', rim: '#ffffff', btn: '#d6d7dc', side: ['#ffffff', '#b4b5bb'] },
};

// Inclinações prontas: [giro lateral, inclinação para trás, rotação]
export const PHONE_POSES = {
  reto: [0, 0, 0],
  esquerda: [-28, 6, 4],
  direita: [28, 6, -4],
  deitado: [0, 34, 0],
};

const hasTilt = (s) => !!(s.phoneTiltY || s.phoneTiltX || s.phoneRotate);

// Posição padrão do celular em cada modelo, sem os ajustes do usuário
function phoneBase(slide) {
  const k = (slide.phoneSize || 100) / 100;
  if (slide.layout === 'celular') {
    const w = Math.round(500 * k);
    const h = Math.round(w * PHONE_RATIO);
    return { x: Math.round((W - w) / 2), y: 610, w, h };
  }
  const w = Math.round(410 * k);
  const h = Math.round(w * PHONE_RATIO);
  return { x: W - PAD - w, y: Math.round((190 + FOOT_DIV_Y - h) / 2), w, h };
}

export function phoneGeom(slide) {
  const b = phoneBase(slide);
  return { ...b, x: b.x + (slide.phoneX || 0), y: b.y + (slide.phoneY || 0) };
}

function screenRect(g) {
  const b = Math.round(g.w * 0.034);
  return { x: g.x + b, y: g.y + b, w: g.w - b * 2, h: g.h - b * 2, r: g.w * 0.155 - b };
}

// Quanto a imagem pode andar dentro da tela sem deixar borda vazia.
function screenLimits(slide, img) {
  if (!img) return { mx: 0, my: 0 };
  const sr = screenRect(phoneGeom(slide));
  const base = Math.max(sr.w / img.naturalWidth, sr.h / img.naturalHeight);
  const s = base * (Math.max(100, slide.photoZoom) / 100);
  return {
    mx: Math.max(0, (img.naturalWidth * s - sr.w) / 2),
    my: Math.max(0, (img.naturalHeight * s - sr.h) / 2),
  };
}

/**
 * Mantém o celular no slide e a imagem cobrindo a tela inteira.
 * Ajusta o próprio slide; devolve true se algum valor mudou.
 */
export function clampPhone(slide, img) {
  const before = [slide.phoneX, slide.phoneY, slide.photoX, slide.photoY, slide.photoZoom].join();
  slide.photoZoom = clamp(Math.round(slide.photoZoom), 100, 400);
  const b = phoneBase(slide);
  // pelo menos metade da largura e um terço da altura continuam visíveis
  slide.phoneX = Math.round(clamp(slide.phoneX || 0, -b.x - b.w * 0.5, W - b.w * 0.5 - b.x));
  slide.phoneY = Math.round(clamp(slide.phoneY || 0, -b.y - b.h * 0.5, H - b.h * 0.33 - b.y));
  const { mx, my } = screenLimits(slide, img);
  slide.photoX = Math.round(clamp(slide.photoX || 0, -mx, mx));
  slide.photoY = Math.round(clamp(slide.photoY || 0, -my, my));
  return before !== [slide.phoneX, slide.phoneY, slide.photoX, slide.photoY, slide.photoZoom].join();
}

function drawPhone(ctx, slide, g, img, t, preview) {
  const c = PHONE_COLORS[slide.phoneColor] || PHONE_COLORS.preto;
  const R = g.w * 0.155;

  // botões laterais, atrás do corpo
  const bw = Math.max(4, g.w * 0.011);
  ctx.fillStyle = c.btn;
  for (const [top, len] of [[0.17, 0.045], [0.245, 0.075], [0.335, 0.075]]) {
    roundRect(ctx, g.x - bw, g.y + g.h * top, bw * 2, g.h * len, bw);
    ctx.fill();
  }
  roundRect(ctx, g.x + g.w - bw, g.y + g.h * 0.27, bw * 2, g.h * 0.11, bw);
  ctx.fill();

  // corpo, sem sombra nem brilho em volta
  ctx.fillStyle = c.body;
  roundRect(ctx, g.x, g.y, g.w, g.h, R);
  ctx.fill();

  // aro claro e moldura preta da tela
  const lw = Math.max(2, g.w * 0.006);
  ctx.strokeStyle = c.rim;
  ctx.lineWidth = lw;
  roundRect(ctx, g.x + lw / 2, g.y + lw / 2, g.w - lw, g.h - lw, R - lw / 2);
  ctx.stroke();
  const i = g.w * 0.013;
  ctx.fillStyle = '#050506';
  roundRect(ctx, g.x + i, g.y + i, g.w - i * 2, g.h - i * 2, R - i);
  ctx.fill();

  // tela
  const sr = screenRect(g);
  ctx.save();
  roundRect(ctx, sr.x, sr.y, sr.w, sr.h, sr.r);
  ctx.clip();
  if (img) {
    // a imagem sempre cobre a tela inteira: zoom mínimo de 100% e deslocamento limitado
    const { mx, my } = screenLimits(slide, img);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
    drawCover(ctx, img, sr, Math.max(100, slide.photoZoom), clamp(slide.photoX || 0, -mx, mx), clamp(slide.photoY || 0, -my, my));
  } else {
    ctx.fillStyle = slide.theme === 'claro' ? '#e9eaee' : '#1c1c21';
    ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
    if (preview) {
      ctx.fillStyle = slide.theme === 'claro' ? '#8a8d95' : 'rgba(255,255,255,0.6)';
      setFont(ctx, `500 ${Math.round(g.w * 0.055)}px Inter`);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const mid = Math.max(sr.y + sr.h * 0.3, Math.min(sr.y + sr.h / 2, H - 200));
      ctx.fillText('Envie a captura', sr.x + sr.w / 2, mid - g.w * 0.04);
      ctx.fillText('de tela no painel', sr.x + sr.w / 2, mid + g.w * 0.04);
      ctx.textAlign = 'left';
    }
  }
  ctx.restore();

  // ilha da câmera
  if (slide.phoneIsland) {
    const iw = g.w * 0.27;
    const ih = g.w * 0.075;
    ctx.fillStyle = '#050506';
    roundRect(ctx, g.x + (g.w - iw) / 2, sr.y + g.w * 0.028, iw, ih, ih / 2);
    ctx.fill();
  }
}

// ---- Celular em 3D: o aparelho é desenhado reto num canvas à parte e
// projetado com perspectiva por uma malha de triângulos.

let phoneBuf = null;

// Função que leva um ponto do celular reto (coordenadas do slide, z = profundidade) ao slide.
function phoneProjector(g, slide) {
  const cx = g.x + g.w / 2;
  const cy = g.y + g.h / 2;
  const ay = ((slide.phoneTiltY || 0) * Math.PI) / 180;
  const ax = ((slide.phoneTiltX || 0) * Math.PI) / 180;
  const az = ((slide.phoneRotate || 0) * Math.PI) / 180;
  const [sy, cyy, sx, cxx, sz, czz] = [Math.sin(ay), Math.cos(ay), Math.sin(ax), Math.cos(ax), Math.sin(az), Math.cos(az)];
  const d = g.h * 2.4; // distância da câmera: perspectiva suave, como foto de produto
  return (x, y, z = 0) => {
    let px = x - cx;
    let py = y - cy;
    let pz = z;
    [px, py] = [px * czz - py * sz, px * sz + py * czz];
    [px, pz] = [px * cyy + pz * sy, -px * sy + pz * cyy];
    [py, pz] = [py * cxx - pz * sx, py * sx + pz * cxx];
    const k = d / (d - pz);
    return [cx + px * k, cy + py * k];
  };
}

// Contorno do corpo (retângulo arredondado) como lista de pontos
function phoneOutline(g, R, per = 10) {
  const pts = [];
  const corners = [
    [g.x + g.w - R, g.y + R, -Math.PI / 2], [g.x + g.w - R, g.y + g.h - R, 0],
    [g.x + R, g.y + g.h - R, Math.PI / 2], [g.x + R, g.y + R, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= per; i++) {
      const a = a0 + (i / per) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
    }
  }
  return pts;
}

// Desenha um triângulo da imagem de origem (s*) no triângulo de destino (d*).
function drawTri(ctx, img, s0, s1, s2, d0, d1, d2) {
  const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  if (!den) return;
  const du1 = d1[0] - d0[0], du2 = d2[0] - d0[0], dv1 = d1[1] - d0[1], dv2 = d2[1] - d0[1];
  const sx1 = s1[0] - s0[0], sx2 = s2[0] - s0[0], sy1 = s1[1] - s0[1], sy2 = s2[1] - s0[1];
  const a = (du1 * sy2 - du2 * sy1) / den;
  const c = (du2 * sx1 - du1 * sx2) / den;
  const b = (dv1 * sy2 - dv2 * sy1) / den;
  const d = (dv2 * sx1 - dv1 * sx2) / den;
  const e = d0[0] - a * s0[0] - c * s0[1];
  const f = d0[1] - b * s0[0] - d * s0[1];
  // recorte um pouco maior que o triângulo para não aparecer emenda entre eles
  const mx = (d0[0] + d1[0] + d2[0]) / 3;
  const my = (d0[1] + d1[1] + d2[1]) / 3;
  const grow = (p) => {
    const vx = p[0] - mx, vy = p[1] - my;
    const l = Math.hypot(vx, vy) || 1;
    return [p[0] + (vx / l) * 0.8, p[1] + (vy / l) * 0.8];
  };
  const [g0, g1, g2] = [grow(d0), grow(d1), grow(d2)];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  const x0 = Math.max(0, Math.floor(Math.min(s0[0], s1[0], s2[0])) - 2);
  const y0 = Math.max(0, Math.floor(Math.min(s0[1], s1[1], s2[1])) - 2);
  const x1 = Math.min(img.width, Math.ceil(Math.max(s0[0], s1[0], s2[0])) + 2);
  const y1 = Math.min(img.height, Math.ceil(Math.max(s0[1], s1[1], s2[1])) + 2);
  if (x1 > x0 && y1 > y0) ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}

function drawPhone3D(ctx, slide, g, img, t, preview) {
  const c = PHONE_COLORS[slide.phoneColor] || PHONE_COLORS.preto;
  const R = g.w * 0.155;
  const proj = phoneProjector(g, slide);

  // 1) celular reto num canvas à parte, com folga para os botões laterais
  const k = 1.5;
  const m = Math.ceil(g.w * 0.04);
  const ox = g.x - m;
  const oy = g.y - m;
  const bw = g.w + m * 2;
  const bh = g.h + m * 2;
  if (!phoneBuf) phoneBuf = document.createElement('canvas');
  phoneBuf.width = Math.ceil(bw * k);
  phoneBuf.height = Math.ceil(bh * k);
  const pc = phoneBuf.getContext('2d');
  pc.setTransform(k, 0, 0, k, -ox * k, -oy * k);
  pc.clearRect(ox, oy, bw, bh);
  drawPhone(pc, slide, g, img, t, preview);

  // 2) espessura: laterais do aparelho entre a frente e o verso
  const depth = g.w * 0.07;
  const outline = phoneOutline(g, R);
  const front = outline.map(([x, y]) => proj(x, y, 0));
  const back = outline.map(([x, y]) => proj(x, y, -depth));
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // lado virado para cima/esquerda mais claro, o oposto mais escuro
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[j];
    const nx = y1 - y0, ny = -(x1 - x0);
    const shade = (-nx * 0.6 - ny * 0.8) / (Math.hypot(nx, ny) || 1);
    ctx.fillStyle = shade > 0 ? c.side[0] : c.side[1];
    ctx.beginPath();
    ctx.moveTo(...front[i]); ctx.lineTo(...front[j]); ctx.lineTo(...back[j]); ctx.lineTo(...back[i]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3) frente projetada pela malha
  const nx = 9;
  const ny = 18;
  const src = [];
  const dst = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = ox + (bw * i) / nx;
      const y = oy + (bh * j) / ny;
      src.push([(x - ox) * k, (y - oy) * k]);
      dst.push(proj(x, y, 0));
    }
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const cIdx = a + nx + 1;
      const d = cIdx + 1;
      drawTri(ctx, phoneBuf, src[a], src[b], src[d], dst[a], dst[b], dst[d]);
      drawTri(ctx, phoneBuf, src[a], src[d], src[cIdx], dst[a], dst[d], dst[cIdx]);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Bloco de texto (sobretítulo, título, apoio, chamada)
// ---------------------------------------------------------------------------

function buildTextBlock(ctx, slide, t, maxW) {
  const titleName = FONT_FAMILIES[slide.titleFont] ? slide.titleFont : 'Plus Jakarta Sans';
  const titleFam = fam(titleName);
  const bodyName = FONT_FAMILIES[slide.bodyFont] ? slide.bodyFont : 'Inter';
  const ty = { cta: (s) => css(bodyName, 600, s) };
  const hlMode = slide.highlight;
  const items = [];

  if (slide.eyebrow.trim()) {
    const size = slide.eyebrowSize;
    const style = {
      size, lh: 1.3, ls: 0.16,
      fontFor: () => css(bodyName, 700, size), color: t.accent,
    };
    items.push({ style, text: slide.eyebrow.toUpperCase().replace(/\*/g, ''), gap: 0 });
  }
  if (slide.title.trim()) {
    const size = slide.titleSize;
    const style = {
      size, lh: titleFam.lh, ls: titleFam.ls,
      fontFor: () => css(titleName, titleFam.title, size), color: t.fg,
      hlColor: hlMode === 'cor' ? t.accent : null,
      marker: hlMode === 'marca' ? t.mark : null,
    };
    items.push({ style, text: slide.title, gap: items.length ? Math.round(size * 0.3) : 0 });
  }
  if (slide.body.trim()) {
    const size = slide.bodySize;
    const style = {
      size, lh: 1.42, ls: 0,
      fontFor: (hl) => css(bodyName, hl ? 600 : 400, size), color: t.muted, hlColor: t.fg,
    };
    items.push({ style, text: slide.body, gap: items.length ? Math.round(size * 0.8) : 0 });
  }
  for (const it of items) it.laid = layoutRich(ctx, it.text, it.style, maxW);

  // lista de destaques: blocos separados por linha em branco; 1ª linha é o título
  let list = null;
  const entries = String(slide.items || '')
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((l) => l.length)
    .map((l) => ({ title: l[0], desc: l.slice(1).join(' ') }));
  if (entries.length) {
    const ts = Math.round(slide.bodySize * 0.84);
    const ds = Math.round(slide.bodySize * 0.7);
    const indent = Math.round(ts * 0.95);
    const bar = Math.max(3, Math.round(ts * 0.13));
    const titleStyle = { size: ts, lh: 1.3, ls: -0.01, fontFor: () => css(bodyName, 700, ts), color: t.fg, hlColor: t.accent };
    const descStyle = { size: ds, lh: 1.42, ls: 0, fontFor: (hl) => css(bodyName, hl ? 600 : 400, ds), color: t.muted, hlColor: t.fg };
    const innerGap = Math.round(ds * 0.3);
    const laidEntries = entries.map(({ title, desc }) => {
      const tl = layoutRich(ctx, title, titleStyle, maxW - indent);
      const dl = desc ? layoutRich(ctx, desc, descStyle, maxW - indent) : null;
      return { tl, dl, h: tl.height + (dl ? innerGap + dl.height : 0) };
    });
    const between = Math.round(ts * 1.05);
    const w = indent + Math.max(...laidEntries.flatMap((e) => [...e.tl.lines, ...(e.dl ? e.dl.lines : [])].map((l) => l.w)));
    list = {
      entries: laidEntries, titleStyle, descStyle, indent, bar, innerGap, between, w,
      gap: items.length ? Math.round(slide.bodySize * 1.15) : 0,
      height: laidEntries.reduce((a, e) => a + e.h, 0) + between * (laidEntries.length - 1),
    };
  }

  let cta = null;
  if (slide.cta.trim()) {
    const text = slide.cta.trim();
    if (slide.ctaStyle === 'botao') {
      const size = Math.round(slide.bodySize * 0.84);
      setFont(ctx, ty.cta(size), 0, size);
      const arrow = Math.round(size * 0.78);
      const padX = Math.round(size * 1.15);
      const tw = ctx.measureText(text).width;
      cta = {
        button: true, size, text, arrow, padX, tw,
        w: tw + size * 0.45 + arrow + padX * 2, h: Math.round(size * 2.5),
        gap: items.length || list ? Math.round(size * 1.6) : 0,
      };
    } else {
      const size = Math.round(slide.bodySize * 0.88);
      setFont(ctx, ty.cta(size), 0, size);
      cta = { size, text, w: ctx.measureText(text).width + 14 + size, h: size * 1.3, gap: items.length || list ? Math.round(size * 1.3) : 0 };
    }
  }

  const height = items.reduce((a, it) => a + it.gap + it.laid.height, 0)
    + (list ? list.gap + list.height : 0)
    + (cta ? cta.gap + cta.h : 0);
  return { items, list, cta, height, ty };
}

// Cor do botão de chamada: azul da marca; no tema azul, botão branco
function buttonColors(t) {
  return t.bg === '#0071e3' ? { bg: '#ffffff', fg: '#0071e3' } : { bg: '#0071e3', fg: '#ffffff' };
}

function drawTextBlock(ctx, block, align, t, x, y, maxW, guard = 'nenhum') {
  // proteção para o texto quando ele passa por cima da foto
  if (guard === 'painel') {
    const widths = block.items.flatMap((it) => it.laid.lines.map((l) => l.w));
    if (block.list) widths.push(block.list.w);
    if (block.cta) widths.push(block.cta.w);
    const w = Math.min(maxW, Math.max(0, ...widths));
    const px = align === 'center' ? x + (maxW - w) / 2 : x;
    const pad = 30;
    ctx.save();
    ctx.fillStyle = rgba(t.bg, 0.86);
    roundRect(ctx, px - pad, y - pad, w + pad * 2, block.height + pad * 2, 26);
    ctx.fill();
    ctx.restore();
  }
  const passes = guard === 'halo' ? [t.bg, null] : [null];
  for (const halo of passes) {
    let cy = y;
    for (const it of block.items) {
      cy += it.gap;
      drawRich(ctx, it.laid, it.style, x, cy, maxW, align, halo);
      cy += it.laid.height;
    }
    if (block.list) {
      const L = block.list;
      cy += L.gap;
      const lx = align === 'center' ? x + (maxW - L.w) / 2 : x;
      for (const e of L.entries) {
        if (!halo) {
          ctx.fillStyle = t.accent;
          ctx.fillRect(lx, cy + 2, L.bar, e.h - 4);
        }
        drawRich(ctx, e.tl, L.titleStyle, lx + L.indent, cy, maxW - L.indent, 'left', halo);
        if (e.dl) drawRich(ctx, e.dl, L.descStyle, lx + L.indent, cy + e.tl.height + L.innerGap, maxW - L.indent, 'left', halo);
        cy += e.h + L.between;
      }
      cy -= L.between;
    }
    if (block.cta?.button) {
      const { size, text, w, h, gap, arrow, padX, tw } = block.cta;
      cy += gap;
      if (!halo) {
        const sx = align === 'center' ? x + (maxW - w) / 2 : x;
        const col = buttonColors(t);
        ctx.save();
        ctx.fillStyle = col.bg;
        roundRect(ctx, sx, cy, w, h, h / 2);
        ctx.fill();
        setFont(ctx, block.ty.cta(size), 0, size);
        ctx.fillStyle = col.fg;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(text, sx + padX, cy + h / 2 + 1);
        drawArrowUpRight(ctx, sx + padX + tw + size * 0.45, cy + h / 2, arrow, col.fg);
        ctx.restore();
      }
    } else if (block.cta) {
      const { size, text, w, gap } = block.cta;
      cy += gap;
      const mid = cy + (size * 1.3) / 2;
      const sx = align === 'center' ? x + (maxW - w) / 2 : x;
      ctx.save();
      setFont(ctx, block.ty.cta(size), 0, size);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      if (halo) {
        ctx.fillStyle = halo;
        ctx.strokeStyle = halo;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, size * 0.05);
        ctx.shadowColor = halo;
        ctx.shadowBlur = Math.min(60, Math.max(14, size * 0.7));
        for (let k = 0; k < 3; k++) ctx.strokeText(text, sx, mid);
        drawArrow(ctx, sx + w - size, mid, size, halo);
      } else {
        ctx.fillStyle = t.accent;
        ctx.fillText(text, sx, mid);
        drawArrow(ctx, sx + w - size, mid, size, t.accent);
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Slide completo
// ---------------------------------------------------------------------------

/**
 * Desenha um slide em um contexto 1080 × 1350.
 * @returns {{ overflow: boolean, photoRect: object|null }}
 */
export function drawSlide(ctx, { slide, project, index, total, assets, preview = false }) {
  const t = THEMES[slide.theme] || THEMES.claro;
  const img = slide.photo ? assets.getImage(slide.photo) : null;
  const showFooter = project.showFooter && slide.layout !== 'diagonal';

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  let photoRect = null;
  let textX = PAD;
  let textW = (W - PAD * 2) * (slide.textWidth / 100);
  let regionTop = project.showHeader || (project.showCounter && total > 1) ? 190 : PAD;
  let regionBottom;
  const headerColors = { logo: t.logo, brand: t.fg, counter: t.muted };
  if (slide.urlPill) {
    headerColors.pill = slide.theme === 'claro'
      ? { fill: 'rgba(5,5,6,0.04)', stroke: t.divider, text: t.fg }
      : { fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,255,255,0.2)', text: t.fg };
  }
  let phone = null;

  // ---- fundo por layout
  if (slide.layout === 'foto-fundo') {
    photoRect = { x: 0, y: 0, w: W, h: H };
    drawPhotoOrPlaceholder(ctx, img, slide, photoRect, t, preview, assets);
    const o = slide.overlay / 100;
    const base = slide.theme === 'claro' ? '#fbfaf9' : slide.theme === 'azul' ? '#003f80' : '#050506';
    ctx.fillStyle = rgba(base, o * 0.3);
    ctx.fillRect(0, 0, W, H);
    // gradiente do lado do texto
    if (slide.showText) {
      let g;
      if (slide.vpos === 'top') g = ctx.createLinearGradient(0, 0, 0, H * 0.75);
      else if (slide.vpos === 'bottom') g = ctx.createLinearGradient(0, H, 0, H * 0.25);
      if (g) {
        g.addColorStop(0, rgba(base, Math.min(0.96, o * 1.05)));
        g.addColorStop(1, rgba(base, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = rgba(base, o * 0.45);
        ctx.fillRect(0, 0, W, H);
      }
    }
    // véus discretos para cabeçalho e rodapé
    if (project.showHeader || project.showCounter) {
      const g = ctx.createLinearGradient(0, 0, 0, 260);
      g.addColorStop(0, rgba(base, o * 0.55)); g.addColorStop(1, rgba(base, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 260);
    }
    if (showFooter) {
      const g = ctx.createLinearGradient(0, H, 0, H - 300);
      g.addColorStop(0, rgba(base, o * 0.7)); g.addColorStop(1, rgba(base, 0));
      ctx.fillStyle = g; ctx.fillRect(0, H - 300, W, 300);
    }
  } else if (slide.layout === 'foto-card') {
    const cardH = Math.round(H * (slide.photoHeight / 100));
    photoRect = { x: PAD, y: regionTop - 10, w: W - PAD * 2, h: cardH };
    ctx.save();
    roundRect(ctx, photoRect.x, photoRect.y, photoRect.w, photoRect.h, 36);
    ctx.clip();
    drawPhotoOrPlaceholder(ctx, img, slide, photoRect, t, preview, assets);
    ctx.restore();
    regionTop = photoRect.y + photoRect.h + 56;
  } else if (slide.layout === 'foto-topo') {
    // foto de ponta a ponta no alto, dissolvendo na cor do fundo
    const ph = Math.round(H * (slide.photoHeight / 100));
    photoRect = { x: 0, y: 0, w: W, h: ph };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, ph);
    ctx.clip();
    drawPhotoOrPlaceholder(ctx, img, slide, photoRect, t, preview, assets);
    ctx.restore();
    const fade = Math.round(ph * 0.42);
    const g = ctx.createLinearGradient(0, ph - fade, 0, ph);
    g.addColorStop(0, rgba(t.bg, 0));
    g.addColorStop(1, t.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, ph - fade, W, fade + 1);
    // véu suave no alto para o logo e o contador não sumirem na foto
    if (project.showHeader || project.showCounter || slide.urlPill) {
      const v = ctx.createLinearGradient(0, 0, 0, 240);
      v.addColorStop(0, rgba(t.bg, 0.72));
      v.addColorStop(1, rgba(t.bg, 0));
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, 240);
    }
    regionTop = ph + 10;
  } else if (isPhoneLayout(slide)) {
    phone = phoneGeom(slide);
    if (hasTilt(slide)) drawPhone3D(ctx, slide, phone, img, t, preview);
    else drawPhone(ctx, slide, phone, img, t, preview);
    if (slide.layout === 'celular') {
      regionBottom = phone.y - 48;
      // com rodapé, o celular "afunda" atrás dele em vez de passar por cima do link
      if (showFooter && phone.y + phone.h > FOOT_DIV_Y - 90) {
        const top = FOOT_DIV_Y - 90;
        const g = ctx.createLinearGradient(0, top, 0, FOOT_DIV_Y - 14);
        g.addColorStop(0, rgba(t.bg, 0));
        g.addColorStop(1, t.bg);
        ctx.fillStyle = g;
        ctx.fillRect(0, top, W, FOOT_DIV_Y - 14 - top);
        ctx.fillStyle = t.bg;
        ctx.fillRect(0, FOOT_DIV_Y - 14, W, H);
      }
    } else {
      // texto na coluna da esquerda, até um respiro antes do celular
      textW = Math.max(240, phone.x - 56 - PAD) * (slide.textWidth / 100);
    }
  } else if (slide.layout === 'diagonal') {
    photoRect = { x: 330, y: 0, w: 750, h: H, labelX: 800 };
    if (img && assets.hasAlpha(slide.photo)) {
      // foto recortada: fundo escolhido na diagonal, grafismos, e a pessoa por cima
      ctx.save();
      polygon(ctx, DIAG_PHOTO);
      ctx.clip();
      drawBackdrop(ctx, slide, photoRect, assets);
      ctx.restore();
      drawDiagonalGraphics(ctx, t, slide, topTriangleWidth(ctx, project, assets));
      drawCover(ctx, img, photoRect, slide.photoZoom, slide.photoX, slide.photoY);
    } else {
      ctx.save();
      polygon(ctx, DIAG_PHOTO);
      ctx.clip();
      drawPhotoOrPlaceholder(ctx, img, slide, photoRect, t, preview, assets);
      ctx.restore();
      drawDiagonalGraphics(ctx, t, slide, topTriangleWidth(ctx, project, assets));
    }
    drawDiagonalCorner(ctx, slide);
    textX = 72;
    textW = 520 * (slide.textWidth / 100);
    regionTop = 380;
    regionBottom = 1080;
    // o contador fica sobre o que estiver atrás da foto: papel, cor escolhida ou imagem
    const cutout = img && assets.hasAlpha(slide.photo);
    const lightBehind = cutout && (slide.photoBg === 'nenhum' || (slide.photoBg === 'cor' && isLight(slide.photoBgColor)));
    Object.assign(headerColors, {
      ...(isLight(shapeColors(slide).top) ? { logo: 'black', brand: '#050506' } : { logo: 'white', brand: '#ffffff' }),
      headerX: 64,
      counter: lightBehind ? t.muted : '#ffffff', counterShadow: !lightBehind,
    });
    if (headerColors.pill) headerColors.pill = { fill: 'rgba(5,5,6,0.45)', stroke: 'rgba(255,255,255,0.35)', text: '#ffffff' };
  }

  // na capa diagonal e ao lado do celular o texto é sempre alinhado à esquerda
  const align = slide.layout === 'diagonal' || slide.layout === 'celular-lado' ? 'left' : slide.align;
  if (align === 'center') textX = (W - textW) / 2;

  // ---- letras miúdas (sempre no rodapé, acima da divisória)
  let footnoteTop = showFooter ? FOOT_DIV_Y : H - PAD + 20;
  if (slide.footnote.trim()) {
    const fs = 17;
    const style = { size: fs, lh: 1.4, ls: 0, plain: true, fontFor: () => `400 ${fs}px Inter`, color: slide.layout === 'diagonal' ? t.muted : t.footnote };
    const fw = slide.layout === 'diagonal' ? 420 : W - PAD * 2;
    const fx = slide.layout === 'diagonal' ? 72 : PAD;
    const laid = layoutRich(ctx, slide.footnote, style, fw);
    const bottom = showFooter ? FOOT_DIV_Y - 22 : H - (slide.layout === 'diagonal' ? 40 : PAD);
    footnoteTop = bottom - laid.height;
    drawRich(ctx, laid, style, fx, footnoteTop, fw, 'left');
  }

  if (regionBottom === undefined) regionBottom = footnoteTop - 40;
  else regionBottom = Math.min(regionBottom, footnoteTop - 30);

  // ---- texto principal
  let overflow = false;
  if (slide.showText) {
    const block = buildTextBlock(ctx, slide, t, textW);
    const avail = regionBottom - regionTop;
    let y;
    if (slide.vpos === 'top') y = regionTop;
    else if (slide.vpos === 'bottom') y = regionBottom - block.height;
    else y = regionTop + (avail - block.height) / 2;
    if (block.height > avail + 1) overflow = true;
    // a largura também pode estourar (palavra única maior que a área)
    for (const it of block.items) if (it.laid.lines.some((l) => l.w > textW + 1)) overflow = true;
    for (const e of block.list?.entries || []) {
      if ([...e.tl.lines, ...(e.dl ? e.dl.lines : [])].some((l) => l.w > textW - block.list.indent + 1)) overflow = true;
    }
    const guard = usesPhoto(slide) && !isPhoneLayout(slide) ? slide.textGuard || 'halo' : 'nenhum';
    drawTextBlock(ctx, block, align, t, textX, y, textW, guard);
    // onda de baixo da capa diagonal acompanha o fim do texto, sem encostar nele
    if (slide.layout === 'diagonal' && slide.graphics) {
      const wy = y + block.height + 64;
      if (wy < 1110) drawWave(ctx, 104, wy, t.fg);
    }
  }

  // ---- cabeçalho e rodapé por cima de tudo
  drawHeader(ctx, project, index, total, assets, headerColors);
  if (showFooter) drawFooter(ctx, project, index, total, t, slide);

  ctx.restore();
  return { overflow, photoRect, phone };
}
