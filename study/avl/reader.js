import { getDocument, GlobalWorkerOptions, TextLayer } from './vendor/pdf.mjs';

GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.mjs', import.meta.url).href;
const element = id => document.getElementById(id);
const titles = ['二叉平衡树 AVL', '题目与操作', '平衡因子和四种情况', '插入和删除怎么做', '高度、平衡因子和旋转', '插入和删除的代码', '样例走一遍', '容易出错的地方'];
const state = { pdf: null, page: 1, zoom: 'fit', view: 'slides', rendering: false, pending: false, code: '', searchPages: null };
const readerStatus = element('reader-status');
const stage = element('stage');
const paper = element('paper');

addEventListener('unhandledrejection', event => {
  element('error-message').hidden = false;
  element('error-message').textContent = '资料读取失败，请刷新页面。也可以使用下方的下载按钮获取文件。';
  readerStatus.textContent = '课件读取失败';
  stage.setAttribute('aria-busy', 'false');
});

function saveLocation() {
  const hash = new URLSearchParams({ view: state.view, page: String(state.page) });
  history.replaceState(null, '', '#' + hash);
}

function updatePageControls() {
  element('page-number').value = state.page;
  element('previous').disabled = !state.pdf || state.page <= 1;
  element('next').disabled = !state.pdf || state.page >= state.pdf.numPages;
  for (const button of element('chapter-list').querySelectorAll('button')) {
    if (Number(button.dataset.page) === state.page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  saveLocation();
}

async function renderPage() {
  if (!state.pdf || state.view !== 'slides') return;
  state.pending = true;
  if (state.rendering) return;
  state.rendering = true;
  stage.setAttribute('aria-busy', 'true');
  while (state.pending) {
    state.pending = false;
    const pageNumber = state.page;
    const page = await state.pdf.getPage(pageNumber);
    const original = page.getViewport({ scale: 1 });
    const styles = getComputedStyle(stage);
    const width = stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight) - 18;
    const scale = state.zoom === 'fit' ? Math.max(0.1, width / original.width) : Number(state.zoom);
    const viewport = page.getViewport({ scale });
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width * ratio);
    canvas.height = Math.ceil(viewport.height * ratio);
    canvas.style.width = viewport.width + 'px';
    canvas.style.height = viewport.height + 'px';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `第 ${pageNumber} 页：${titles[pageNumber - 1]}`);
    const textContainer = document.createElement('div');
    textContainer.className = 'textLayer';
    textContainer.style.setProperty('--scale-factor', scale);
    const text = await page.getTextContent();
    const textLayer = new TextLayer({ textContentSource: text, container: textContainer, viewport });
    await page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: [ratio, 0, 0, ratio, 0, 0] }).promise;
    paper.style.width = viewport.width + 'px';
    paper.style.height = viewport.height + 'px';
    paper.replaceChildren(canvas, textContainer);
    await textLayer.render();
    paper.dataset.page = pageNumber;
    readerStatus.textContent = `第 ${pageNumber} / ${state.pdf.numPages} 页 · ${titles[pageNumber - 1]}`;
  }
  state.rendering = false;
  stage.setAttribute('aria-busy', 'false');
}

function goToPage(number) {
  if (!state.pdf || number < 1 || number > state.pdf.numPages) throw new RangeError('Invalid slide number');
  state.page = number;
  stage.scrollTo(0, 0);
  updatePageControls();
  return renderPage();
}

function selectView(view, focus = false) {
  state.view = view;
  for (const name of ['slides', 'code']) {
    const selected = view === name;
    const tab = element(name + '-tab');
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    element(name + '-panel').hidden = !selected;
    if (selected && focus) tab.focus();
  }
  saveLocation();
  if (view === 'slides') void renderPage();
}

for (const name of ['slides', 'code']) {
  element(name + '-tab').addEventListener('click', () => selectView(name));
  element(name + '-tab').addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      selectView(name === 'slides' ? 'code' : 'slides', true);
    }
  });
}

element('previous').addEventListener('click', () => void goToPage(state.page - 1));
element('next').addEventListener('click', () => void goToPage(state.page + 1));
element('page-form').addEventListener('submit', event => {
  event.preventDefault();
  if (event.currentTarget.reportValidity()) void goToPage(Number(element('page-number').value));
});
element('zoom').addEventListener('change', event => {
  state.zoom = event.target.value;
  void renderPage();
});

element('outline').hidden = innerWidth <= 800;
element('outline-toggle').setAttribute('aria-expanded', String(!element('outline').hidden));
element('outline-toggle').addEventListener('click', () => {
  element('outline').hidden = !element('outline').hidden;
  element('outline-toggle').setAttribute('aria-expanded', String(!element('outline').hidden));
  void renderPage();
});
titles.forEach((title, index) => {
  const item = document.createElement('li');
  const button = document.createElement('button');
  const number = document.createElement('span');
  number.textContent = String(index + 1).padStart(2, '0');
  button.type = 'button';
  button.dataset.page = index + 1;
  button.append(number, document.createTextNode(title));
  button.addEventListener('click', () => void goToPage(index + 1));
  item.append(button);
  element('chapter-list').append(item);
});

element('fullscreen').hidden = !document.fullscreenEnabled;
element('fullscreen').addEventListener('click', async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await element('reader-shell').requestFullscreen();
});
document.addEventListener('fullscreenchange', () => {
  element('fullscreen').textContent = document.fullscreenElement ? '退出全屏' : '全屏';
  void renderPage();
});
document.addEventListener('keydown', event => {
  if (state.view !== 'slides' || !state.pdf || event.target.closest('input,select,a,[role="tab"]') || !getSelection().isCollapsed || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' && state.page > 1) {
    event.preventDefault();
    void goToPage(state.page - 1);
  }
  if (event.key === 'ArrowRight' && state.page < state.pdf.numPages) {
    event.preventDefault();
    void goToPage(state.page + 1);
  }
});

element('search-toggle').addEventListener('click', () => {
  const panel = element('search-panel');
  panel.hidden = !panel.hidden;
  element('search-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) element('search-query').focus();
});
element('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!state.pdf) return;
  const query = element('search-query').value.trim();
  if (!query) return;
  element('search-status').textContent = '正在搜索…';
  if (!state.searchPages) {
    state.searchPages = await Promise.all(titles.map(async (_, index) => {
      const page = await state.pdf.getPage(index + 1);
      const content = await page.getTextContent();
      return content.items.map(item => item.str).join(' ');
    }));
  }
  const results = element('search-results');
  results.replaceChildren();
  state.searchPages.forEach((text, index) => {
    const position = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
    if (position === -1) return;
    const item = document.createElement('li');
    const button = document.createElement('button');
    const number = document.createElement('span');
    number.textContent = `第 ${index + 1} 页`;
    button.type = 'button';
    button.append(number, document.createTextNode(text.slice(Math.max(0, position - 16), position + query.length + 45)));
    button.addEventListener('click', () => void goToPage(index + 1));
    item.append(button);
    results.append(item);
  });
  element('search-status').textContent = `找到 ${results.children.length} 页包含“${query}”的内容`;
});

element('copy-code').addEventListener('click', async () => {
  await navigator.clipboard.writeText(state.code);
  element('code-status').textContent = '代码已复制';
});

let lastWidth = 0;
let resizeTimer;
new ResizeObserver(entries => {
  const width = entries[0].contentRect.width;
  if (width <= 0 || Math.abs(width - lastWidth) < 1) return;
  lastWidth = width;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (state.zoom === 'fit') void renderPage(); }, 120);
}).observe(stage);

async function initialize() {
  const locationState = new URLSearchParams(location.hash.slice(1));
  state.page = Math.min(titles.length, Math.max(1, Math.trunc(Number(locationState.get('page'))) || 1));
  selectView(locationState.get('view') === 'code' ? 'code' : 'slides');
  const loading = getDocument({ url: './assets/avl.pdf', cMapUrl: './vendor/cmaps/', cMapPacked: true, standardFontDataUrl: './vendor/standard_fonts/', wasmUrl: './vendor/wasm/', iccUrl: './vendor/iccs/', isEvalSupported: false, stopAtErrors: true });
  const codeResponse = await fetch('./assets/F.cpp');
  if (!codeResponse.ok) throw new Error(`Code HTTP ${codeResponse.status}`);
  state.code = await codeResponse.text();
  element('code-body').innerHTML = window.hljs.highlight(state.code, { language: 'cpp' }).value;
  const lineCount = state.code.trimEnd().split('\n').length;
  element('line-numbers').textContent = Array.from({ length: lineCount }, (_, index) => index + 1).join('\n');
  element('line-count').textContent = `${lineCount} 行 · C++`;
  element('code-status').textContent = '可复制或下载完整源代码';
  element('copy-code').disabled = false;
  state.pdf = await loading.promise;
  if (state.pdf.numPages !== titles.length) throw new Error('Slide count differs from the course outline');
  element('page-count').textContent = state.pdf.numPages;
  element('page-number').max = state.pdf.numPages;
  updatePageControls();
  await renderPage();
}

void initialize();
