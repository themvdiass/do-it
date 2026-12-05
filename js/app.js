import { W, H, drawSlide, usesPhoto, isPhoneLayout, clampPhone, PHONE_POSES, FONT_FAMILIES, BACKDROPS, backdropSrc, VUNNO_LOGO, logoSrc } from './render.js?v=23';
import { loadProject, saveProject, loadBrands, saveBrands } from './storage.js?v=23';

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

function newSlide(over = {}) {
  return {
    id: uid(),
    layout: 'texto', theme: 'claro', titleFont: 'Plus Jakarta Sans', bodyFont: 'Inter',
    photo: null, photoZoom: 100, photoX: 0, photoY: 0, overlay: 65, photoHeight: 42,
    photoBg: 'escritorio', photoBgColor: '#1f3a5f', photoBgImage: null, photoBgBlur: 0, photoBgX: 0,
    shapeColor: '#0071e3', shapeSeparate: false, shapeColorTop: '#0071e3', shapeColorStrip: '#0071e3', shapeColorCorner: '#0071e3',
    phoneSize: 100, phoneX: 0, phoneY: 0, phoneTiltY: 0, phoneTiltX: 0, phoneRotate: 0, phonePose: 'reto', phoneColor: 'preto', phoneIsland: true, dragTarget: 'tela',
    showText: true,
    eyebrow: '', title: '', body: '', items: '', cta: '', ctaStyle: 'seta', footnote: '',
    urlPill: false, footerRight: '',
    titleSize: 84, bodySize: 32, eyebrowSize: 22, textWidth: 100,
    align: 'center', vpos: 'center', highlight: 'cor', graphics: true, textGuard: 'halo',
    ...over,
  };
}

function defaultProject() {
  return {
    version: 1,
    name: 'Novo carrossel',
    brand: 'Vunno',
    brandLogoDark: VUNNO_LOGO.dark,
    brandLogoLight: VUNNO_LOGO.light,
    logoSize: 54,
    brandSize: 34,
    url: 'usevunno.com',
    showHeader: true, showCounter: true, showFooter: true, showDots: true, showSwipe: true,
    swipeText: 'Deslize',
    caption: '',
    slides: [
      newSlide({
        eyebrow: 'Gestão profissional',
        title: 'Sua agenda cheia, sem *mensagem perdida.*',
        body: 'Clientes marcam sozinhos pelo seu link e você acompanha tudo em um painel.',
        cta: 'Veja como funciona',
      }),
      newSlide({
        theme: 'azul', align: 'left', vpos: 'bottom', titleSize: 96,
        eyebrow: 'Passo 01',
        title: 'Compartilhe seu link em *segundos.*',
        body: 'Copie o link do seu perfil e envie no WhatsApp ou na bio do Instagram.',
      }),
      newSlide({
        layout: 'foto-fundo', theme: 'escuro', align: 'left', vpos: 'bottom', titleSize: 92,
        eyebrow: 'Teste grátis',
        title: '7 dias para conhecer o *Vunno.*',
        footnote: '*Sem cartão de crédito. Cancele quando quiser.',
      }),
    ],
  };
}

// Marca pronta da Vunno + marcas que o usuário salvar
const VUNNO_BRAND = {
  id: 'vunno', name: 'Vunno', builtin: true,
  brandLogoDark: VUNNO_LOGO.dark, brandLogoLight: VUNNO_LOGO.light, logoSize: 54, brandSize: 34,
};
const BRAND_KEYS = ['brandLogoDark', 'brandLogoLight', 'logoSize', 'brandSize'];
let savedBrands = [];
const allBrands = () => [VUNNO_BRAND, ...savedBrands];
const brandMatches = (b) => b.name === project.brand && BRAND_KEYS.every((k) => (b[k] ?? null) === (project[k] ?? null));

let project = defaultProject();
let current = 0;
const slide = () => project.slides[current];

// ---------------------------------------------------------------------------
// Recursos (fontes, logos, fotos)
// ---------------------------------------------------------------------------

// Cada família é baixada só quando algum slide passa a usá-la.
const fontLoads = new Map();
const fontsReady = new Set();

function ensureFamily(name) {
  if (!FONT_FAMILIES[name]) return Promise.resolve();
  if (fontLoads.has(name)) return fontLoads.get(name);
  const f = FONT_FAMILIES[name];
  const faces = f.variable
    ? [new FontFace(name, `url(fonts/${f.variable})`, { weight: f.range })]
    : Object.entries(f.files).map(([w, file]) => new FontFace(name, `url(fonts/${file})`, { weight: w }));
  const p = Promise.all(faces.map((face) => face.load().then(() => document.fonts.add(face)))).then(() => {
    fontsReady.add(name);
  });
  fontLoads.set(name, p);
  return p;
}

const slideFamilies = (s) => [s.titleFont, s.bodyFont];

// Garante as fontes do slide; se ainda não chegaram, redesenha quando chegarem.
function fontsFor(s) {
  const missing = slideFamilies(s).filter((n) => FONT_FAMILIES[n] && !fontsReady.has(n));
  if (missing.length) Promise.all(missing.map(ensureFamily)).then(() => scheduleRender(true)).catch(() => {});
  return missing.length === 0;
}

// Detecta se a imagem tem áreas transparentes (foto recortada).
function detectAlpha(img) {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, size, size);
  const data = cx.getImageData(0, 0, size, size).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

const imageCache = new Map();
function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src).promise;
  const img = new Image();
  const entry = { img, ready: false, alpha: false };
  entry.promise = new Promise((resolve, reject) => {
    img.onload = () => {
      entry.alpha = !src.startsWith('data:image/jpeg') && detectAlpha(img);
      entry.ready = true;
      resolve(img);
    };
    img.onerror = reject;
  });
  img.src = src;
  imageCache.set(src, entry);
  return entry.promise;
}

const assets = {
  getImage(src) {
    const e = imageCache.get(src);
    if (e && e.ready) return e.img;
    loadImage(src)
      .then(() => {
        scheduleRender(true);
        // atualiza o aviso de transparência quando a foto salva termina de carregar
        if (slide()?.photo === src) renderInspector();
      })
      .catch(() => {});
    return null;
  },
  hasAlpha(src) {
    return !!imageCache.get(src)?.alpha;
  },
};

async function loadResources() {
  // Jakarta e Inter são usadas no cabeçalho e no rodapé de todo slide
  await Promise.all([ensureFamily('Plus Jakarta Sans'), ensureFamily('Inter')]);
  await Promise.all([loadImage(VUNNO_LOGO.dark), loadImage(VUNNO_LOGO.light)]);
}

// ---------------------------------------------------------------------------
// Elementos
// ---------------------------------------------------------------------------

const $ = (sel, root = document) => root.querySelector(sel);
const canvas = $('#stage-canvas');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

// Ajusta o preview para caber inteiro na área disponível, sempre em 4:5.
const canvasWrap = canvas.parentElement;
new ResizeObserver(() => {
  const cs = getComputedStyle(canvasWrap);
  const availW = canvasWrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = canvasWrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const w = Math.max(120, Math.floor(Math.min(availW, availH * (W / H))));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${Math.round(w * (H / W))}px`;
}).observe(canvasWrap);

const els = {
  slideList: $('#slide-list'),
  inspector: $('#inspector-slide'),
  carousel: $('#inspector-carousel'),
  caption: $('#caption'),
  captionCount: $('#caption-count'),
  captionTags: $('#caption-tags'),
  projectName: $('#project-name'),
  stageLabel: $('#stage-label'),
  warning: $('#stage-warning'),
  saveState: $('#save-state'),
  photoInput: $('#photo-input'),
  bgInput: $('#bg-input'),
  logoInput: $('#logo-input'),
  importInput: $('#import-input'),
};

// ---------------------------------------------------------------------------
// Renderização
// ---------------------------------------------------------------------------

let renderQueued = false;
let thumbsDirty = new Set();

function scheduleRender(allThumbs = false) {
  if (allThumbs) project.slides.forEach((s) => thumbsDirty.add(s.id));
  else if (slide()) thumbsDirty.add(slide().id);
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderMain();
    renderThumbs();
  });
}

let lastPhotoRect = null;
function renderMain() {
  fontsFor(slide());
  const info = drawSlide(ctx, {
    slide: slide(), project, index: current, total: project.slides.length, assets, preview: true,
  });
  lastPhotoRect = info.photoRect;
  els.warning.hidden = !info.overflow;
  els.stageLabel.textContent = `Slide ${current + 1} de ${project.slides.length}`;
  canvas.classList.toggle('can-drag', usesPhoto(slide()) && (!!slide().photo || isPhone(slide())));
}

const offscreen = document.createElement('canvas');
offscreen.width = W;
offscreen.height = H;
const offCtx = offscreen.getContext('2d');

function renderThumbs() {
  project.slides.forEach((s, i) => {
    if (!thumbsDirty.has(s.id)) return;
    fontsFor(s);
    const thumb = els.slideList.querySelector(`[data-id="${s.id}"] canvas`);
    if (!thumb) return;
    drawSlide(offCtx, { slide: s, project, index: i, total: project.slides.length, assets, preview: true });
    const tctx = thumb.getContext('2d');
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(offscreen, 0, 0, thumb.width, thumb.height);
  });
  thumbsDirty = new Set();
}

// ---------------------------------------------------------------------------
// Lista de slides
// ---------------------------------------------------------------------------

const ICON = {
  up: '<svg viewBox="0 0 24 24"><polyline points="6 15 12 9 18 15"/></svg>',
  down: '<svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

function renderSlideList() {
  els.slideList.innerHTML = '';
  project.slides.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'slide-item' + (i === current ? ' is-active' : '');
    li.dataset.id = s.id;
    li.innerHTML = `
      <button class="slide-thumb" type="button" aria-label="Abrir slide ${i + 1}">
        <canvas width="216" height="270"></canvas>
        <span class="slide-num">${String(i + 1).padStart(2, '0')}</span>
      </button>
      <div class="slide-actions">
        <button type="button" data-act="up" title="Mover para cima" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button>
        <button type="button" data-act="down" title="Mover para baixo" ${i === project.slides.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
        <button type="button" data-act="copy" title="Duplicar">${ICON.copy}</button>
        <button type="button" data-act="del" title="Excluir" ${project.slides.length === 1 ? 'disabled' : ''}>${ICON.trash}</button>
      </div>`;
    els.slideList.appendChild(li);
  });
  scheduleRender(true);
}

els.slideList.addEventListener('click', (e) => {
  const li = e.target.closest('.slide-item');
  if (!li) return;
  const i = project.slides.findIndex((s) => s.id === li.dataset.id);
  const act = e.target.closest('[data-act]')?.dataset.act;
  const list = project.slides;
  if (act === 'up' && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; current = i - 1; }
  else if (act === 'down' && i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; current = i + 1; }
  else if (act === 'copy') { list.splice(i + 1, 0, { ...structuredClone(list[i]), id: uid() }); current = i + 1; }
  else if (act === 'del') {
    if (list.length === 1 || !confirm(`Excluir o slide ${i + 1}?`)) return;
    list.splice(i, 1);
    current = Math.min(current, list.length - 1);
  } else if (!act) current = i;
  else return;
  changed({ list: true });
});

$('#add-slide').addEventListener('click', () => {
  const base = slide();
  // novo slide herda o estilo do atual, com texto em branco
  project.slides.splice(current + 1, 0, newSlide({
    theme: base.theme, titleFont: base.titleFont, bodyFont: base.bodyFont, align: base.align, vpos: base.vpos, highlight: base.highlight,
    titleSize: base.titleSize, bodySize: base.bodySize, eyebrowSize: base.eyebrowSize,
    title: 'Novo slide',
  }));
  current += 1;
  changed({ list: true });
});

// ---------------------------------------------------------------------------
// Inspector (controles gerados a partir de um esquema)
// ---------------------------------------------------------------------------

const photoLayout = (s) => usesPhoto(s);
const isPhone = (s) => isPhoneLayout(s);
const plainPhoto = (s) => photoLayout(s) && !isPhone(s);
const isCutout = (s) => !!s.photo && assets.hasAlpha(s.photo) && !isPhone(s);
const hasText = (s) => s.showText;

const FONT_OPTIONS = Object.keys(FONT_FAMILIES).map((n) => [n, FONT_FAMILIES[n].serif ? `${n} (serifa)` : n]);

const SLIDE_FIELDS = [
  { type: 'brandlink' },
  { section: 'Layout' },
  { key: 'layout', type: 'seg', options: [
    ['texto', 'Só texto'], ['foto-fundo', 'Foto de fundo'], ['foto-card', 'Foto + texto'], ['foto-topo', 'Foto no topo'],
    ['diagonal', 'Capa diagonal'], ['celular', 'Celular abaixo'], ['celular-lado', 'Texto + celular'],
  ] },
  { key: 'theme', label: 'Tema', type: 'seg', options: [['claro', 'Claro'], ['escuro', 'Escuro'], ['azul', 'Azul']] },

  { section: 'Foto', showIf: plainPhoto },
  { section: 'Tela do celular', showIf: isPhone },
  { type: 'photo', showIf: photoLayout },
  { key: 'photoZoom', label: 'Zoom', type: 'range', min: 50, max: 400, unit: '%', reset: 100, showIf: plainPhoto },
  { key: 'photoX', label: 'Posição horizontal', type: 'range', min: -900, max: 900, unit: 'px', reset: 0, showIf: plainPhoto },
  { key: 'photoY', label: 'Posição vertical', type: 'range', min: -900, max: 900, unit: 'px', reset: 0, showIf: plainPhoto },
  { key: 'photoZoom', label: 'Zoom da tela', type: 'range', min: 100, max: 400, unit: '%', reset: 100, showIf: isPhone },
  { key: 'photoX', label: 'Imagem na tela: horizontal', type: 'range', min: -900, max: 900, unit: 'px', reset: 0, showIf: isPhone },
  { key: 'photoY', label: 'Imagem na tela: vertical', type: 'range', min: -900, max: 900, unit: 'px', reset: 0, showIf: isPhone },
  { key: 'overlay', label: 'Véu para leitura', type: 'range', min: 0, max: 100, unit: '%', reset: 65, showIf: (s) => s.layout === 'foto-fundo' },
  { key: 'photoHeight', label: 'Altura da foto', type: 'range', min: 25, max: 65, unit: '%', reset: 42, showIf: (s) => s.layout === 'foto-card' || s.layout === 'foto-topo' },

  { section: 'Celular', showIf: isPhone },
  { key: 'dragTarget', label: 'Arrastar no preview move', type: 'seg', options: [['tela', 'A imagem da tela'], ['celular', 'O celular']], showIf: isPhone },
  { key: 'phoneSize', label: 'Tamanho do celular', type: 'range', min: 60, max: 140, unit: '%', reset: 100, showIf: isPhone },
  { key: 'phoneX', label: 'Posição horizontal', type: 'range', min: -700, max: 700, unit: 'px', reset: 0, showIf: isPhone },
  { key: 'phoneY', label: 'Posição vertical', type: 'range', min: -900, max: 900, unit: 'px', reset: 0, showIf: isPhone },
  { key: 'phonePose', label: 'Inclinação em 3D', type: 'seg', options: [['reto', 'Reto'], ['esquerda', 'Virado à esquerda'], ['direita', 'Virado à direita'], ['deitado', 'Deitado para trás']], showIf: isPhone },
  { key: 'phoneTiltY', label: 'Girar para os lados', type: 'range', min: -50, max: 50, unit: '°', reset: 0, showIf: isPhone },
  { key: 'phoneTiltX', label: 'Inclinar para frente ou para trás', type: 'range', min: -45, max: 45, unit: '°', reset: 0, showIf: isPhone },
  { key: 'phoneRotate', label: 'Rotação', type: 'range', min: -30, max: 30, unit: '°', reset: 0, showIf: isPhone },
  { key: 'phoneColor', label: 'Cor do aparelho', type: 'seg', options: [['preto', 'Preto'], ['prata', 'Prata'], ['branco', 'Branco']], showIf: isPhone },
  { key: 'phoneIsland', label: 'Ilha da câmera no topo da tela', type: 'toggle', showIf: isPhone },
  { key: 'photoBg', label: 'Fundo atrás da pessoa', type: 'backdrop', showIf: (s) => photoLayout(s) && isCutout(s) },
  { key: 'photoBgColor', label: 'Cor do fundo', type: 'color', showIf: (s) => photoLayout(s) && isCutout(s) && s.photoBg === 'cor' },
  { key: 'photoBgX', label: 'Parte da foto visível', type: 'range', min: -100, max: 100, unit: '', reset: 0,
    showIf: (s) => photoLayout(s) && isCutout(s) && s.photoBg !== 'cor' && s.photoBg !== 'nenhum' },
  { key: 'photoBgBlur', label: 'Desfoque do fundo', type: 'range', min: 0, max: 60, unit: 'px', reset: 0,
    showIf: (s) => photoLayout(s) && isCutout(s) && s.photoBg !== 'cor' && s.photoBg !== 'nenhum' },
  { section: 'Formas da capa', showIf: (s) => s.layout === 'diagonal' },
  { key: 'shapeSeparate', label: 'Uma cor para cada forma', type: 'toggle', showIf: (s) => s.layout === 'diagonal' },
  { key: 'shapeColor', label: 'Cor das formas', type: 'color', showIf: (s) => s.layout === 'diagonal' && !s.shapeSeparate },
  { key: 'shapeColorTop', label: 'Triângulo do topo (atrás do logo)', type: 'color', showIf: (s) => s.layout === 'diagonal' && s.shapeSeparate },
  { key: 'shapeColorStrip', label: 'Faixa inferior', type: 'color', showIf: (s) => s.layout === 'diagonal' && s.shapeSeparate },
  { key: 'shapeColorCorner', label: 'Canto inferior direito', type: 'color', showIf: (s) => s.layout === 'diagonal' && s.shapeSeparate },
  { key: 'graphics', label: 'Ondas e arcos decorativos', type: 'toggle', showIf: (s) => s.layout === 'diagonal' },

  { section: 'Legenda no slide' },
  { key: 'showText', label: 'Mostrar texto no slide', type: 'toggle' },
  { key: 'eyebrow', label: 'Sobretítulo', type: 'text', placeholder: 'Ex.: Como funciona', showIf: hasText },
  { key: 'title', label: 'Título', type: 'textarea', rows: 3, hint: 'Use *asteriscos* para destacar. Enter quebra a linha.', showIf: hasText },
  { key: 'body', label: 'Texto de apoio', type: 'textarea', rows: 3, showIf: hasText },
  { key: 'items', label: 'Lista de destaques', type: 'textarea', rows: 5, showIf: hasText,
    placeholder: 'Identidade em destaque\nFoto de capa, logo e selo verificado.\n\nTudo em um toque\nWhatsApp, Instagram e botão de agendar.',
    hint: 'Primeira linha: título do item. Linha seguinte: descrição. Deixe uma linha em branco entre os itens.' },
  { key: 'cta', label: 'Chamada', type: 'text', placeholder: 'Ex.: Teste grátis', showIf: hasText },
  { key: 'ctaStyle', label: 'Estilo da chamada', type: 'seg', options: [['seta', 'Link com seta'], ['botao', 'Botão']], showIf: hasText },
  { key: 'footnote', label: 'Letras miúdas (rodapé)', type: 'textarea', rows: 2, placeholder: 'Regulamento, termos…' },

  { section: 'Topo e rodapé deste slide' },
  { key: 'urlPill', label: 'Link no canto superior (no lugar do contador)', type: 'toggle' },
  { key: 'footerRight', label: 'Texto à direita do rodapé', type: 'text', placeholder: 'Ex.: 7 dias grátis para testar',
    hint: 'Aparece no lugar do "Deslize". Vazio mantém o padrão.', showIf: (s) => project.showFooter && s.layout !== 'diagonal' },

  { section: 'Tamanho e posição', showIf: hasText },
  { key: 'titleSize', label: 'Título', type: 'range', min: 32, max: 160, unit: 'px', reset: 84, showIf: hasText },
  { key: 'bodySize', label: 'Texto de apoio', type: 'range', min: 16, max: 56, unit: 'px', reset: 32, showIf: hasText },
  { key: 'eyebrowSize', label: 'Sobretítulo', type: 'range', min: 14, max: 36, unit: 'px', reset: 22, showIf: hasText },
  { key: 'textWidth', label: 'Largura do texto', type: 'range', min: 40, max: 100, unit: '%', reset: 100, showIf: hasText },
  { key: 'align', label: 'Alinhamento', type: 'seg', options: [['left', 'Esquerda'], ['center', 'Centro']], showIf: (s) => hasText(s) && s.layout !== 'diagonal' && s.layout !== 'celular-lado' },
  { key: 'vpos', label: 'Posição vertical', type: 'seg', options: [['top', 'Topo'], ['center', 'Meio'], ['bottom', 'Base']], showIf: hasText },
  { key: 'textGuard', label: 'Texto sobre a foto', type: 'seg', options: [['halo', 'Brilho suave'], ['painel', 'Fundo'], ['nenhum', 'Nenhum']], showIf: (s) => hasText(s) && plainPhoto(s) },
  { key: 'highlight', label: 'Destaque do título', type: 'seg', options: [['cor', 'Cor'], ['marca', 'Marca-texto'], ['nenhum', 'Nenhum']], showIf: hasText },
  { key: 'titleFont', label: 'Fonte do título', type: 'select', options: FONT_OPTIONS, showIf: hasText },
  { key: 'bodyFont', label: 'Fonte do texto', type: 'select', options: FONT_OPTIONS, showIf: hasText },
];

const PROJECT_FIELDS = [
  { section: 'Marca' },
  { type: 'brands' },
  { key: 'brand', label: 'Nome no cabeçalho', type: 'text', placeholder: 'Deixe vazio para mostrar só o ícone' },
  { type: 'logos' },
  { key: 'logoSize', label: 'Tamanho do ícone', type: 'range', min: 24, max: 140, unit: 'px', reset: 54 },
  { key: 'brandSize', label: 'Tamanho do nome', type: 'range', min: 16, max: 72, unit: 'px', reset: 34 },
  { key: 'url', label: 'Link no rodapé', type: 'text' },
  { section: 'Elementos do carrossel' },
  { key: 'showHeader', label: 'Cabeçalho com logo', type: 'toggle' },
  { key: 'showCounter', label: 'Contador (01 / 05)', type: 'toggle' },
  { key: 'showFooter', label: 'Rodapé com link', type: 'toggle' },
  { key: 'showDots', label: 'Indicadores de progresso', type: 'toggle', showIf: (p) => p.showFooter },
  { key: 'showSwipe', label: 'Convite para deslizar', type: 'toggle', showIf: (p) => p.showFooter },
  { key: 'swipeText', label: 'Texto do convite', type: 'text', showIf: (p) => p.showFooter && p.showSwipe },
];

// Campos cuja mudança mostra ou esconde outros controles
const STRUCTURAL = new Set(['layout', 'showText', 'showFooter', 'showSwipe', 'photo', 'shapeSeparate']);

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function fieldHtml(f, obj) {
  if (f.showIf && !f.showIf(obj)) return '';
  if (f.section) return `<h3 class="insp-section">${f.section}</h3>`;
  const v = obj[f.key];
  switch (f.type) {
    case 'seg':
      return `<div class="field">${f.label ? `<span class="field-label">${f.label}</span>` : ''}
        <div class="seg${f.options.length > 3 ? ' seg-grid' : ''}" role="radiogroup">${f.options
          .map(([val, lab]) => `<button type="button" role="radio" aria-checked="${v === val}" data-key="${f.key}" data-val="${val}">${lab}</button>`)
          .join('')}</div></div>`;
    case 'range':
      return `<div class="field field-range">
        <span class="field-label">${f.label}<button type="button" class="range-val" data-reset="${f.key}" title="Clique para voltar ao padrão">${v}${f.unit}</button></span>
        <input type="range" min="${f.min}" max="${f.max}" step="1" value="${v}" data-key="${f.key}" data-unit="${f.unit}" />
      </div>`;
    case 'select':
      return `<label class="field"><span class="field-label">${f.label}</span><select data-key="${f.key}">${f.options
        .map(([val, lab]) => `<option value="${esc(val)}" ${v === val ? 'selected' : ''}>${esc(lab)}</option>`)
        .join('')}</select></label>`;
    case 'backdrop': {
      const opt = (val, label, style = '') =>
        `<button type="button" class="swatch" role="radio" aria-checked="${v === val}" data-key="${f.key}" data-val="${val}">
          <span class="swatch-img" style="${style}"></span><span class="swatch-label">${label}</span></button>`;
      const custom = obj.photoBgImage ? `background-image:url(${obj.photoBgImage})` : '';
      return `<div class="field"><span class="field-label">${f.label}</span>
        <div class="swatches" role="radiogroup">
          ${BACKDROPS.map(([id, label]) => opt(id, label, `background-image:url(assets/fundos/${id}.jpg)`)).join('')}
          ${opt('cor', 'Cor', `background:${obj.photoBgColor}`)}
          ${opt('imagem', obj.photoBgImage ? 'Sua imagem' : 'Enviar imagem', custom)}
          ${opt('nenhum', 'Sem fundo')}
        </div>
        ${obj.photoBg === 'imagem' ? `<div class="photo-buttons"><button type="button" class="btn" data-photo="bg-pick">${obj.photoBgImage ? 'Trocar imagem de fundo' : 'Escolher imagem de fundo'}</button></div>` : ''}
      </div>`;
    }
    case 'color': {
      const chips = ['#0071e3', '#1f3a5f', '#050506', '#fbfaf9', '#cce5ff', '#e9e4dc'];
      return `<div class="field"><span class="field-label">${f.label}</span>
        <div class="color-row">
          <input type="color" data-key="${f.key}" value="${esc(v)}" aria-label="${f.label}" />
          ${chips.map((c) => `<button type="button" class="chip${c === v ? ' is-on' : ''}" style="background:${c}" data-key="${f.key}" data-val="${c}" title="${c}"></button>`).join('')}
        </div></div>`;
    }
    case 'brandlink': {
      const src = logoSrc(project, 'black');
      return `<div class="brand-link">
        <span class="brand-ico">${src ? `<img src="${src}" alt="" />` : ''}</span>
        <span class="brand-link-text"><span class="brand-link-label">Marca no cabeçalho</span><span class="brand-name">${esc(project.brand || 'Sem nome')}</span></span>
        <button type="button" class="btn btn-sm" data-open-brand>Trocar logo e nome</button>
      </div>`;
    }
    case 'brands':
      return `<div class="field"><span class="field-label">Marcas salvas</span>
        <div class="brand-list">${allBrands()
          .map((b) => `<div class="brand-item">
            <button type="button" class="brand-btn" role="radio" aria-checked="${brandMatches(b)}" data-brand-apply="${b.id}">
              <span class="brand-ico">${b.brandLogoDark || b.brandLogoLight ? `<img src="${b.brandLogoDark || b.brandLogoLight}" alt="" />` : ''}</span>
              <span class="brand-name">${esc(b.name || 'Sem nome')}</span>
            </button>
            ${b.builtin ? '' : `<button type="button" class="brand-del" data-brand-delete="${b.id}" title="Apagar marca salva" aria-label="Apagar ${esc(b.name)}">${ICON.trash}</button>`}
          </div>`)
          .join('')}</div>
        <button type="button" class="btn" data-brand-save ${allBrands().some(brandMatches) ? 'hidden' : ''}>Salvar marca atual</button>
      </div>`;
    case 'logos': {
      const slot = (key, label, bg) => `<div class="logo-slot">
          <span class="logo-prev logo-prev-${bg}">${obj[key] ? `<img src="${obj[key]}" alt="" />` : '<span>Sem logo</span>'}</span>
          <span class="logo-meta"><span class="logo-label">${label}</span>
            <span class="logo-actions"><button type="button" class="btn btn-sm" data-logo-pick="${key}">${obj[key] ? 'Trocar' : 'Enviar PNG'}</button>
            ${obj[key] ? `<button type="button" class="btn btn-sm btn-ghost" data-logo-remove="${key}">Remover</button>` : ''}</span></span>
        </div>`;
      return `<div class="field"><span class="field-label">Ícone</span>
        ${slot('brandLogoDark', 'Para fundos claros', 'light')}
        ${slot('brandLogoLight', 'Para fundos escuros (opcional)', 'dark')}
        <small class="hint">Use PNG com fundo transparente. Sem a versão para fundos escuros, a mesma imagem é usada nos dois.</small>
      </div>`;
    }
    case 'toggle':
      return `<label class="field toggle"><input type="checkbox" data-key="${f.key}" ${v ? 'checked' : ''} /><span class="switch"></span><span>${f.label}</span></label>`;
    case 'text':
      return `<label class="field"><span class="field-label">${f.label}</span><input type="text" data-key="${f.key}" value="${esc(v)}" placeholder="${esc(f.placeholder)}" />${f.hint ? `<small class="hint">${f.hint}</small>` : ''}</label>`;
    case 'textarea':
      return `<label class="field"><span class="field-label">${f.label}</span><textarea rows="${f.rows}" data-key="${f.key}" placeholder="${esc(f.placeholder)}">${esc(v)}</textarea>${f.hint ? `<small class="hint">${f.hint}</small>` : ''}</label>`;
    case 'photo':
      return `<div class="field photo-field">
        ${obj.photo ? `<img class="photo-preview" src="${obj.photo}" alt="" />` : ''}
        <div class="photo-buttons">
          <button type="button" class="btn" data-photo="pick">${isPhone(obj) ? (obj.photo ? 'Trocar captura de tela' : 'Escolher captura de tela') : obj.photo ? 'Trocar foto' : 'Escolher foto'}</button>
          ${obj.photo ? '<button type="button" class="btn btn-ghost" data-photo="remove">Remover</button>' : ''}
        </div>
        ${isPhone(obj) ? '' : obj.photo && imageCache.get(obj.photo)?.ready ? (assets.hasAlpha(obj.photo)
          ? '<p class="photo-status is-ok">Fundo transparente reconhecido. Na capa diagonal a pessoa fica por cima dos grafismos.</p>'
          : '<p class="photo-status">Esta foto não tem transparência, então o fundo dela aparece. Se ela deveria estar sem fundo, envie de novo o arquivo PNG ou WebP original (fotos JPEG não guardam transparência).</p>') : ''}
        <small class="hint">${isPhone(obj)
          ? 'A imagem enviada vira a tela aberta do celular e sempre cobre a tela inteira, sem sobrar borda. Arraste no preview para posicionar e use a roda do mouse para dar zoom.'
          : 'Arraste a foto no preview para posicionar. Use a roda do mouse sobre ela para dar zoom. Você também pode soltar um arquivo em cima do preview.'}</small>
      </div>`;
    default:
      return '';
  }
}

function renderInspector() {
  els.inspector.innerHTML = SLIDE_FIELDS.map((f) => fieldHtml(f, slide())).join('');
  els.carousel.innerHTML = PROJECT_FIELDS.map((f) => fieldHtml(f, project)).join('');
}

function bindPanel(root, target, isProject) {
  root.addEventListener('input', (e) => {
    const el = e.target;
    const key = el.dataset.key;
    if (!key) return;
    const obj = target();
    if (el.type === 'checkbox') {
      obj[key] = el.checked;
      // ao ligar cores separadas, todas partem da cor atual
      if (key === 'shapeSeparate' && el.checked) {
        obj.shapeColorTop = obj.shapeColor;
        obj.shapeColorStrip = obj.shapeColor;
        obj.shapeColorCorner = obj.shapeColor;
      }
    } else if (el.type === 'range') {
      obj[key] = Number(el.value);
      // ajuste fino desmarca a inclinação pronta
      if (['phoneTiltY', 'phoneTiltX', 'phoneRotate'].includes(key)) {
        obj.phonePose = '';
        root.querySelectorAll('[data-key="phonePose"]').forEach((b) => b.setAttribute('aria-checked', 'false'));
      }
      const out = el.parentElement.querySelector('.range-val');
      if (out) out.textContent = `${el.value}${el.dataset.unit}`;
    } else obj[key] = el.value;
    changed({ structural: STRUCTURAL.has(key), all: isProject });
  });
  root.addEventListener('click', (e) => {
    const segBtn = e.target.closest('[data-val]');
    if (segBtn) {
      target()[segBtn.dataset.key] = segBtn.dataset.val;
      if (!isProject && segBtn.dataset.key === 'layout') applyLayoutDefaults(slide());
      if (!isProject && segBtn.dataset.key === 'phonePose') {
        const [ty, tx, rz] = PHONE_POSES[segBtn.dataset.val];
        Object.assign(slide(), { phoneTiltY: ty, phoneTiltX: tx, phoneRotate: rz });
      }
      // "Enviar imagem" sem imagem ainda: abre o seletor de arquivo direto
      if (segBtn.dataset.key === 'photoBg' && segBtn.dataset.val === 'imagem' && !slide().photoBgImage) els.bgInput.click();
      changed({ structural: true, all: isProject });
      return;
    }
    const reset = e.target.closest('[data-reset]');
    if (reset) {
      const fields = isProject ? PROJECT_FIELDS : SLIDE_FIELDS;
      const f = fields.find((x) => x.key === reset.dataset.reset);
      target()[f.key] = f.reset;
      if (['phoneTiltY', 'phoneTiltX', 'phoneRotate'].includes(f.key)) target().phonePose = '';
      changed({ structural: true, all: isProject });
      return;
    }
    const photo = e.target.closest('[data-photo]');
    if (photo?.dataset.photo === 'pick') els.photoInput.click();
    if (photo?.dataset.photo === 'bg-pick') els.bgInput.click();
    if (photo?.dataset.photo === 'remove') {
      Object.assign(slide(), { photo: null, photoZoom: 100, photoX: 0, photoY: 0 });
      changed({ structural: true });
    }
  });
}

bindPanel(els.inspector, slide, false);
bindPanel(els.carousel, () => project, true);

// Marca destacada e botão "Salvar" acompanham a digitação sem redesenhar o painel
function refreshBrandState() {
  els.carousel.querySelectorAll('[data-brand-apply]').forEach((btn) => {
    const b = allBrands().find((x) => x.id === btn.dataset.brandApply);
    btn.setAttribute('aria-checked', String(!!b && brandMatches(b)));
  });
  const save = els.carousel.querySelector('[data-brand-save]');
  if (save) save.hidden = allBrands().some(brandMatches);
}
els.carousel.addEventListener('input', refreshBrandState);

let logoSlot = null;
els.carousel.addEventListener('click', async (e) => {
  const apply = e.target.closest('[data-brand-apply]');
  if (apply) {
    const b = allBrands().find((x) => x.id === apply.dataset.brandApply);
    if (!b) return;
    project.brand = b.name;
    for (const k of BRAND_KEYS) project[k] = b[k] ?? null;
    changed({ structural: true, all: true });
    return;
  }
  const del = e.target.closest('[data-brand-delete]');
  if (del) {
    const b = savedBrands.find((x) => x.id === del.dataset.brandDelete);
    if (!b || !confirm(`Apagar a marca salva "${b.name}"?`)) return;
    savedBrands = savedBrands.filter((x) => x !== b);
    await saveBrands(savedBrands);
    changed({ structural: true });
    return;
  }
  if (e.target.closest('[data-brand-save]')) {
    const name = (prompt('Nome para esta marca salva:', project.brand || 'Minha marca') || '').trim();
    if (!name) return;
    // o nome salvo também é o nome que aparece no cabeçalho
    project.brand = name;
    const b = { id: uid(), name };
    for (const k of BRAND_KEYS) b[k] = project[k] ?? null;
    savedBrands = [...savedBrands, b];
    await saveBrands(savedBrands);
    changed({ structural: true, all: true });
    return;
  }
  const pick = e.target.closest('[data-logo-pick]');
  if (pick) {
    logoSlot = pick.dataset.logoPick;
    els.logoInput.click();
    return;
  }
  const remove = e.target.closest('[data-logo-remove]');
  if (remove) {
    project[remove.dataset.logoRemove] = null;
    changed({ structural: true, all: true });
  }
});

els.logoInput.addEventListener('change', async () => {
  const file = els.logoInput.files[0];
  els.logoInput.value = '';
  if (!file || !file.type.startsWith('image/') || !logoSlot) return;
  const data = await fileToDataUrl(file, 1200);
  await loadImage(data);
  project[logoSlot] = data;
  // ao trocar por um logo próprio, a outra versão não pode continuar sendo o lobo da Vunno
  const other = logoSlot === 'brandLogoDark' ? 'brandLogoLight' : 'brandLogoDark';
  if (Object.values(VUNNO_LOGO).includes(project[other])) project[other] = null;
  changed({ structural: true, all: true });
});

// Ao trocar de modelo, ajusta o que faz sentido para ele (o resto continua como estava)
function applyLayoutDefaults(s) {
  if (s.layout === 'foto-topo') Object.assign(s, { align: 'left', vpos: 'top' });
  if (s.layout === 'celular') Object.assign(s, { vpos: 'center', titleSize: Math.min(s.titleSize, 76) });
  if (s.layout === 'celular-lado') Object.assign(s, { vpos: 'center', titleSize: Math.min(s.titleSize, 64), bodySize: Math.min(s.bodySize, 28) });
}

// Celular sempre no slide e imagem sempre cobrindo a tela inteira
const PHONE_KEYS = ['photoZoom', 'photoX', 'photoY', 'phoneX', 'phoneY'];
function keepPhoneSafe() {
  const s = slide();
  if (!s || !isPhone(s)) return;
  const img = s.photo ? assets.getImage(s.photo) : null;
  if (s.photo && !img) return; // espera a imagem carregar para não zerar o enquadramento salvo
  if (clampPhone(s, img)) PHONE_KEYS.forEach(syncRange);
}

function syncRange(key) {
  const input = els.inspector.querySelector(`input[data-key="${key}"]`);
  if (!input) return;
  input.value = slide()[key];
  input.parentElement.querySelector('.range-val').textContent = `${slide()[key]}${input.dataset.unit}`;
}

// ---------------------------------------------------------------------------
// Fotos
// ---------------------------------------------------------------------------

// Reduz fotos muito grandes (até 2400px no maior lado) para manter o projeto leve.
async function fileToDataUrl(file, max = 2400) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(img, 0, 0, c.width, c.height);
    // fotos recortadas (com transparência) continuam PNG; as demais viram JPEG leve
    const keepAlpha = file.type !== 'image/jpeg' && detectAlpha(c);
    return c.toDataURL(keepAlpha ? 'image/png' : 'image/jpeg', 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function setPhoto(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const data = await fileToDataUrl(file);
  await loadImage(data);
  const s = slide();
  Object.assign(s, { photo: data, photoZoom: 100, photoX: 0, photoY: 0 });
  if (s.layout === 'texto') s.layout = 'foto-fundo';
  changed({ structural: true });
}

els.bgInput.addEventListener('change', async () => {
  const file = els.bgInput.files[0];
  els.bgInput.value = '';
  if (!file || !file.type.startsWith('image/')) return;
  const data = await fileToDataUrl(file);
  await loadImage(data);
  Object.assign(slide(), { photoBg: 'imagem', photoBgImage: data, photoBgBlur: 0 });
  changed({ structural: true });
});

els.photoInput.addEventListener('change', () => {
  setPhoto(els.photoInput.files[0]);
  els.photoInput.value = '';
});

const stage = $('#stage');
stage.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('is-drop'); });
stage.addEventListener('dragleave', () => stage.classList.remove('is-drop'));
stage.addEventListener('drop', (e) => {
  e.preventDefault();
  stage.classList.remove('is-drop');
  setPhoto(e.dataTransfer.files[0]);
});

// Arrastar a foto no preview
let drag = null;
const canvasScale = () => W / canvas.getBoundingClientRect().width;

// No modelo com celular o arraste move a imagem da tela ou o aparelho inteiro
const dragKeys = (s) => (isPhone(s) && (s.dragTarget === 'celular' || !s.photo) ? ['phoneX', 'phoneY'] : ['photoX', 'photoY']);

canvas.addEventListener('pointerdown', (e) => {
  const s = slide();
  if (!usesPhoto(s) || (!s.photo && !isPhone(s))) return;
  const [kx, ky] = dragKeys(s);
  drag = { x: e.clientX, y: e.clientY, ox: s[kx], oy: s[ky], kx, ky };
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('is-dragging');
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = canvasScale();
  const s = slide();
  s[drag.kx] = Math.round(drag.ox + (e.clientX - drag.x) * k);
  s[drag.ky] = Math.round(drag.oy + (e.clientY - drag.y) * k);
  changed({});
  syncRange(drag.kx);
  syncRange(drag.ky);
});
function openBrandTab() {
  document.querySelector('[data-tab="tab-carousel"]').click();
  const panel = document.getElementById('tab-carousel');
  panel.scrollTop = 0;
  const list = panel.querySelector('.brand-list');
  if (list) {
    list.classList.remove('is-flash');
    void list.offsetWidth;
    list.classList.add('is-flash');
  }
}
els.inspector.addEventListener('click', (e) => {
  if (e.target.closest('[data-open-brand]')) openBrandTab();
});

// clique (sem arrastar) na área do logo, no canto superior esquerdo do preview
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('click', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4) return;
  const r = canvas.getBoundingClientRect();
  const k = W / r.width;
  const x = (e.clientX - r.left) * k;
  const y = (e.clientY - r.top) * k;
  if (project.showHeader && y < 170 && x < 620) openBrandTab();
});
canvas.addEventListener('pointermove', (e) => {
  if (drag) return;
  const r = canvas.getBoundingClientRect();
  const k = W / r.width;
  const overLogo = project.showHeader && (e.clientY - r.top) * k < 170 && (e.clientX - r.left) * k < 620;
  canvas.classList.toggle('over-logo', overLogo);
  canvas.title = overLogo ? 'Clique para trocar o logo e o nome' : '';
});

const endDrag = () => { drag = null; canvas.classList.remove('is-dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

canvas.addEventListener('wheel', (e) => {
  const s = slide();
  if (!usesPhoto(s) || (!s.photo && !isPhone(s))) return;
  e.preventDefault();
  const f = e.deltaY < 0 ? 1.04 : 1 / 1.04;
  if (dragKeys(s)[0] === 'phoneX') {
    s.phoneSize = Math.max(60, Math.min(140, Math.round(s.phoneSize * f)));
    syncRange('phoneSize');
  } else {
    s.photoZoom = Math.max(isPhone(s) ? 100 : 50, Math.min(400, Math.round(s.photoZoom * f)));
    syncRange('photoZoom');
  }
  changed({});
}, { passive: false });

// ---------------------------------------------------------------------------
// Legenda do Instagram
// ---------------------------------------------------------------------------

function updateCaptionMeta() {
  const text = project.caption;
  els.captionCount.textContent = `${text.length} / 2200`;
  els.captionCount.classList.toggle('is-over', text.length > 2200);
  const tags = (text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  els.captionTags.textContent = `${tags} / 30 hashtags`;
  els.captionTags.classList.toggle('is-over', tags > 30);
}

els.caption.addEventListener('input', () => {
  project.caption = els.caption.value;
  updateCaptionMeta();
  queueSave();
});

$('#copy-caption').addEventListener('click', async (e) => {
  await navigator.clipboard.writeText(project.caption);
  const b = e.currentTarget;
  b.textContent = 'Copiada';
  setTimeout(() => (b.textContent = 'Copiar legenda'), 1400);
});

// ---------------------------------------------------------------------------
// Abas do painel
// ---------------------------------------------------------------------------

document.querySelectorAll('[data-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    document.querySelectorAll('.tab-panel').forEach((p) => (p.hidden = p.id !== tab.dataset.tab));
    renderInspector();
  });
});

// ---------------------------------------------------------------------------
// Exportação
// ---------------------------------------------------------------------------

const slugify = (s) =>
  String(s || 'post').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'post';

async function exportSlide(i) {
  // garante que a foto está decodificada antes de desenhar
  const s = project.slides[i];
  if (s.photo) await loadImage(s.photo);
  await Promise.all(['black', 'white'].map((tone) => logoSrc(project, tone)).filter(Boolean).map((src) => loadImage(src).catch(() => {})));
  const bg = backdropSrc(s);
  if (bg) await loadImage(bg).catch(() => {});
  await Promise.all(slideFamilies(s).map(ensureFamily));
  drawSlide(offCtx, { slide: s, project, index: i, total: project.slides.length, assets, preview: false });
  const blob = await new Promise((res) => offscreen.toBlob(res, 'image/png'));
  const name = project.slides.length > 1
    ? `${slugify(project.name)}-slide-${String(i + 1).padStart(2, '0')}.png`
    : `${slugify(project.name)}.png`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  scheduleRender(true);
}

$('#download-one').addEventListener('click', () => exportSlide(current));
$('#download-all').addEventListener('click', async () => {
  for (let i = 0; i < project.slides.length; i++) {
    await exportSlide(i);
    await new Promise((r) => setTimeout(r, 350));
  }
});

// Projeto em arquivo (.json com as fotos embutidas)
$('#export-project').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(project)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slugify(project.name)}.doit.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

$('#import-project').addEventListener('click', () => els.importInput.click());
els.importInput.addEventListener('change', async () => {
  const file = els.importInput.files[0];
  els.importInput.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.slides) || !data.slides.length) throw new Error('sem slides');
    setProject(data);
  } catch {
    alert('Não foi possível abrir este arquivo. Ele precisa ser um projeto exportado pelo do-it.');
  }
});

$('#new-project').addEventListener('click', () => {
  if (!confirm('Começar um projeto novo? O atual será substituído. Exporte antes se quiser guardar.')) return;
  const p = defaultProject();
  p.slides = [newSlide({ title: 'Seu título aqui' })];
  setProject(p);
});

els.projectName.addEventListener('input', () => {
  project.name = els.projectName.value;
  queueSave();
});

// ---------------------------------------------------------------------------
// Ciclo de mudanças e salvamento
// ---------------------------------------------------------------------------

function changed({ structural = false, list = false, all = false } = {}) {
  keepPhoneSafe();
  if (list) {
    renderSlideList();
    renderInspector();
  } else if (structural) renderInspector();
  scheduleRender(all || list);
  queueSave();
}

let saveTimer = null;
function queueSave() {
  els.saveState.textContent = 'Salvando…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await saveProject(project);
      els.saveState.textContent = 'Salvo neste navegador';
    } catch {
      els.saveState.textContent = 'Não foi possível salvar';
    }
  }, 500);
}

const BOOL_SLIDE = ['showText', 'graphics', 'shapeSeparate', 'phoneIsland', 'urlPill'];
const BOOL_PROJECT = ['showHeader', 'showCounter', 'showFooter', 'showDots', 'showSwipe'];
const fixBool = (obj, keys) => keys.forEach((k) => { if (typeof obj[k] === 'string') obj[k] = true; });

function migrateSlide(s) {
  const out = newSlide({ ...s });
  fixBool(out, BOOL_SLIDE);
  if (s.font === 'leve' && !s.titleFont) Object.assign(out, { titleFont: 'Ubuntu', bodyFont: 'Ubuntu' });
  delete out.font;
  const presets = BACKDROPS.map(([id]) => id);
  if (!['cor', 'imagem', 'nenhum', ...presets].includes(out.photoBg)) out.photoBg = 'escritorio';
  return out;
}

function setProject(p) {
  const base = defaultProject();
  project = { ...base, ...p, slides: p.slides.map(migrateSlide) };
  fixBool(project, BOOL_PROJECT);
  current = 0;
  els.projectName.value = project.name;
  els.caption.value = project.caption || '';
  updateCaptionMeta();
  changed({ list: true });
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight' && current < project.slides.length - 1) { current++; changed({ list: true }); }
  if (e.key === 'ArrowLeft' && current > 0) { current--; changed({ list: true }); }
});

// ---------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------

(async function init() {
  try {
    await loadResources();
  } catch (err) {
    console.error(err);
    els.warning.hidden = false;
    els.warning.textContent = 'Não foi possível carregar fontes ou logos. Abra o site por um servidor (não direto do arquivo).';
  }
  savedBrands = (await loadBrands().catch(() => null)) || [];
  const saved = await loadProject().catch(() => null);
  setProject(saved && saved.slides?.length ? saved : defaultProject());
  els.saveState.textContent = saved ? 'Projeto recuperado' : 'Salvo neste navegador';
  document.body.classList.add('is-ready');
})();
