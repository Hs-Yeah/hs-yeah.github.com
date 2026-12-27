/* ============================================================
   全站交互：主题/强调色、上滑面板、Tilt、磁贴翻面、Pivot、
   代码块复制、搜索（Pagefind）、giscus 主题同步
   由 navigation.ts 在首次加载与每次换页后派发 wp:page-enter 触发
   ============================================================ */

const root = document.documentElement;
const body = document.body;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let pageCleanups: Array<() => void> = [];
let flipTimer: number | null = null;
let toastTimer: number | null = null;

function onPageEnter() {
  pageCleanups.forEach((fn) => {
    try {
      fn();
    } catch {
      /* ignore */
    }
  });
  pageCleanups = [];
  if (flipTimer) {
    window.clearInterval(flipTimer);
    flipTimer = null;
  }

  syncSettingsUI();
  updateToday();
  initTilesEntrance();
  initFlipTile();
  initPivot();
  initCodeBlocks();
  initSearch();
  initGiscus();
}

/* ------------------------------ 主题与强调色 ------------------------------ */

const THEME_KEY = 'wp-theme';
const ACCENT_KEY = 'wp-accent';

function currentTheme(): 'dark' | 'light' {
  return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyTheme(theme: 'dark' | 'light') {
  root.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
  syncSettingsUI();
  syncGiscusTheme(theme);
  showToast(theme === 'dark' ? '已切换到深色主题' : '已切换到浅色主题');
}

function applyAccent(name: string) {
  root.setAttribute('data-accent', name);
  try {
    localStorage.setItem(ACCENT_KEY, name);
  } catch {
    /* ignore */
  }
  syncSettingsUI();
  const dot = document.querySelector<HTMLElement>(`[data-set-accent="${name}"]`);
  showToast(`强调色：${dot?.getAttribute('aria-label') ?? name}`);
}

function syncSettingsUI() {
  const theme = currentTheme();
  const accent = root.getAttribute('data-accent') ?? 'cyan';
  document.querySelectorAll<HTMLElement>('[data-set-theme]').forEach((btn) => {
    const active = btn.dataset.setTheme === theme;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll<HTMLElement>('[data-set-accent]').forEach((btn) => {
    const active = btn.dataset.setAccent === accent;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#ffffff' : '#000000');
}

/* ------------------------------ Toast ------------------------------ */

function showToast(message: string) {
  const toast = document.querySelector<HTMLElement>('[data-toast]');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-show'), 1800);
}

/* ------------------------------ 上滑面板 ------------------------------ */

let lastFocused: HTMLElement | null = null;
let sheetCloseTimer: number | null = null;

function sheetEls() {
  const sheet = document.querySelector<HTMLElement>('[data-sheet]');
  const panel = document.querySelector<HTMLElement>('[data-sheet-panel]');
  const trigger = document.querySelector<HTMLElement>('[data-sheet-open]');
  return { sheet, panel, trigger };
}

function openSheet() {
  const { sheet, panel, trigger } = sheetEls();
  if (!sheet || !panel) return;
  if (sheetCloseTimer) window.clearTimeout(sheetCloseTimer);
  lastFocused = document.activeElement as HTMLElement | null;
  sheet.hidden = false;
  syncSettingsUI();
  requestAnimationFrame(() => sheet.classList.add('is-open'));
  trigger?.setAttribute('aria-expanded', 'true');
  window.setTimeout(() => panel.focus({ preventScroll: true }), 60);
}

function closeSheet(restoreFocus = true) {
  const { sheet, trigger } = sheetEls();
  if (!sheet || sheet.hidden) return;
  sheet.classList.remove('is-open');
  trigger?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) lastFocused?.focus?.({ preventScroll: true });
  if (reducedMotion.matches) {
    sheet.hidden = true;
    return;
  }
  sheetCloseTimer = window.setTimeout(() => {
    sheet.hidden = true;
  }, 320);
}

function trapSheetFocus(e: KeyboardEvent) {
  const { sheet, panel } = sheetEls();
  if (!sheet || sheet.hidden || !panel || !sheet.classList.contains('is-open')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeSheet();
    return;
  }
  if (e.key !== 'Tab') return;
  const focusables = Array.from(
    panel.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => !el.hasAttribute('hidden'));
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/* ------------------------------ 分享 / 回到顶部 ------------------------------ */

async function sharePage() {
  const data = { title: document.title, url: location.href };
  try {
    if (navigator.share) {
      await navigator.share(data);
      return;
    }
  } catch (err) {
    // 用户主动取消系统分享：什么都不做，不要退回复制
    if ((err as { name?: string } | null)?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(location.href);
    showToast('链接已复制');
  } catch {
    showToast('复制失败，请手动复制地址栏链接');
  }
}

/* ------------------------------ Tilt 按压反馈 ------------------------------ */

function initTilt() {
  if (reducedMotion.matches) return;
  let active: HTMLElement | null = null;
  let rect: DOMRect | null = null;
  let pointerId = -1;

  const reset = () => {
    if (!active) return;
    active.classList.remove('is-tilting');
    active.style.transform = '';
    active = null;
    rect = null;
    pointerId = -1;
  };

  const onMove = (e: PointerEvent) => {
    if (!active || !rect || e.pointerId !== pointerId) return;
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const rx = clamp(dy) * 4;
    const ry = clamp(dx) * -4;
    active.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(0.985)`;
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-tilt]');
    if (!el) return;
    reset();
    active = el;
    rect = el.getBoundingClientRect();
    pointerId = e.pointerId;
    el.classList.add('is-tilting');
    if (e.pointerType === 'mouse') {
      const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      el.style.transform = `perspective(700px) rotateX(${(clamp(dy) * 4).toFixed(2)}deg) rotateY(${(
        clamp(dx) * -4
      ).toFixed(2)}deg) scale(0.985)`;
    } else {
      el.style.transform = 'perspective(700px) scale(0.97)';
    }
  };

  document.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', reset, { passive: true });
  window.addEventListener('pointercancel', reset, { passive: true });
  window.addEventListener('blur', reset);
}

/* ------------------------------ 首页：日期与磁贴入场 ------------------------------ */

function updateToday() {
  const el = document.querySelector<HTMLElement>('[data-today]');
  if (!el) return;
  const d = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  el.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${weekdays[d.getDay()]}`;
}

function initTilesEntrance() {
  const tiles = document.querySelector<HTMLElement>('[data-tiles]');
  if (!tiles || reducedMotion.matches) return;
  let seen = false;
  try {
    seen = sessionStorage.getItem('wp-entered') === '1';
  } catch {
    /* ignore */
  }
  if (seen) return;
  try {
    sessionStorage.setItem('wp-entered', '1');
  } catch {
    /* ignore */
  }
  tiles.classList.add('is-entering');
  const cleanup = window.setTimeout(() => tiles.classList.remove('is-entering'), 900);
  pageCleanups.push(() => window.clearTimeout(cleanup));
}

/* ------------------------------ 首页：Live Tile 翻面 ------------------------------ */

function initFlipTile() {
  const tile = document.querySelector<HTMLElement>('[data-flip-tile]');
  if (!tile || reducedMotion.matches) return;
  let titles: string[] = [];
  try {
    titles = JSON.parse(tile.dataset.titles ?? '[]');
  } catch {
    titles = [];
  }
  if (!Array.isArray(titles) || titles.length < 2) return;

  const inner = tile.querySelector<HTMLElement>('[data-flip-inner]');
  const front = tile.querySelector<HTMLElement>('.tile__face--front [data-flip-text]');
  const back = tile.querySelector<HTMLElement>('.tile__face--back [data-flip-text]');
  if (!inner || !front || !back) return;

  let index = 0;
  let paused = false;
  let busy = false;

  const tick = () => {
    if (paused || busy || document.hidden) return;
    busy = true;
    index = (index + 1) % titles.length;
    back.textContent = titles[index];
    tile.classList.add('is-flipped');
    window.setTimeout(() => {
      front.textContent = titles[index];
      inner.style.transition = 'none';
      tile.classList.remove('is-flipped');
      // 强制回流，确保无过渡地复位
      void inner.offsetWidth;
      inner.style.transition = '';
      busy = false;
    }, 620);
  };

  flipTimer = window.setInterval(tick, 7000);

  const pause = () => {
    paused = true;
  };
  const resume = () => {
    paused = false;
  };
  tile.addEventListener('pointerenter', pause);
  tile.addEventListener('pointerleave', resume);
  tile.addEventListener('focusin', pause);
  tile.addEventListener('focusout', resume);
}

/* ------------------------------ Pivot（文章列表页） ------------------------------ */

function initPivot() {
  const pivot = document.querySelector<HTMLElement>('[data-pivot]');
  if (!pivot) return;
  const tabs = Array.from(pivot.querySelectorAll<HTMLElement>('[data-pivot-tab]'));
  const panels = Array.from(pivot.querySelectorAll<HTMLElement>('[data-pivot-panel]'));
  const viewport = pivot.querySelector<HTMLElement>('[data-pivot-viewport]');
  const indicator = pivot.querySelector<HTMLElement>('[data-pivot-indicator]');
  if (!tabs.length || !panels.length || !viewport) return;

  let active = 0;
  let raf = 0;

  const moveIndicator = () => {
    const tab = tabs[active];
    if (!tab || !indicator) return;
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
  };

  const setActive = (index: number, scroll: boolean) => {
    active = Math.max(0, Math.min(tabs.length - 1, index));
    tabs.forEach((tab, i) => {
      const on = i === active;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach((panel, i) => panel.setAttribute('tabindex', i === active ? '0' : '-1'));
    moveIndicator();
    if (scroll) {
      const key = tabs[active]?.dataset.pivotTab;
      if (key) {
        try {
          sessionStorage.setItem('wp-pivot', key);
        } catch {
          /* ignore */
        }
      }
      viewport.scrollTo({
        left: active * viewport.clientWidth,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    }
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => setActive(i, true));
  });

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    let next = active;
    if (e.key === 'ArrowLeft') next = active - 1;
    if (e.key === 'ArrowRight') next = active + 1;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    setActive(next, true);
    tabs[active]?.focus();
  };
  pivot.querySelector('[data-pivot-tabs]')?.addEventListener('keydown', onKey as EventListener);

  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const w = viewport.clientWidth || 1;
      const index = Math.round(viewport.scrollLeft / w);
      if (index !== active) setActive(index, false);
    });
  };
  viewport.addEventListener('scroll', onScroll, { passive: true });

  const onResize = () => moveIndicator();
  window.addEventListener('resize', onResize);

  // 恢复上次浏览的年份面板（返回 /posts/ 时保留上下文），首屏无过渡地定位
  let initial = 0;
  try {
    const saved = sessionStorage.getItem('wp-pivot');
    const idx = tabs.findIndex((t) => t.dataset.pivotTab === saved);
    if (idx > 0) initial = idx;
  } catch {
    /* ignore */
  }
  setActive(initial, false);
  requestAnimationFrame(() => {
    moveIndicator();
    if (initial > 0) viewport.scrollLeft = initial * viewport.clientWidth;
  });

  pageCleanups.push(() => {
    window.removeEventListener('resize', onResize);
    if (raf) cancelAnimationFrame(raf);
  });
}

/* ------------------------------ 代码块：语言标签 + 复制 ------------------------------ */

function initCodeBlocks() {
  document.querySelectorAll<HTMLPreElement>('pre.astro-code').forEach((pre) => {
    if (pre.parentElement?.classList.contains('code-block')) return;
    // 缩进代码块（plaintext）保持原样，不加语言标签与复制按钮
    if (!pre.dataset.language || pre.dataset.language === 'plaintext') return;
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    pre.parentNode?.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    const lang = document.createElement('span');
    lang.className = 'code-lang';
    lang.textContent = pre.dataset.language || 'code';
    wrap.appendChild(lang);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy';
    btn.dataset.copy = '';
    btn.setAttribute('aria-label', '复制代码');
    btn.textContent = '复制';
    wrap.appendChild(btn);
  });
}

async function copyCode(btn: HTMLElement) {
  const wrap = btn.closest('.code-block');
  const code = wrap?.querySelector('pre code');
  if (!code) return;
  const text = code.textContent ?? '';
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignore */
    }
    ta.remove();
  }
  btn.textContent = '已复制';
  btn.classList.add('is-done');
  window.setTimeout(() => {
    btn.textContent = '复制';
    btn.classList.remove('is-done');
  }, 1600);
}

/* ------------------------------ 搜索（Pagefind） ------------------------------ */

let pagefindPromise: Promise<any> | null = null;
let searchSeq = 0;
let searchTimer: number | null = null;

function loadPagefind(): Promise<any> {
  if (!pagefindPromise) {
    // @ts-expect-error 运行期由构建产物提供的模块
    pagefindPromise = import(/* @vite-ignore */ '/pagefind/pagefind.js')
      .then(async (pf: any) => {
        if (typeof pf.options === 'function') await pf.options({ baseUrl: '/' });
        if (typeof pf.init === 'function') await pf.init();
        return pf;
      })
      .catch((err) => {
        pagefindPromise = null;
        throw err;
      });
  }
  return pagefindPromise;
}

function prettyPath(raw: string): string {
  try {
    return decodeURI(raw);
  } catch {
    return raw;
  }
}

function initSearch() {
  const input = document.querySelector<HTMLInputElement>('[data-search-input]');
  const hint = document.querySelector<HTMLElement>('[data-search-hint]');
  const results = document.querySelector<HTMLElement>('[data-search-results]');
  if (!input || !hint || !results) return;

  const params = new URLSearchParams(location.search);
  const initialQ = params.get('q') ?? '';
  if (initialQ && input.value !== initialQ) input.value = initialQ;

  const run = async (raw: string) => {
    const q = raw.trim();
    const seq = ++searchSeq;
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    try {
      history.replaceState({ ...(history.state || {}) }, '', url.pathname + url.search + url.hash);
    } catch {
      /* ignore */
    }
    if (!q) {
      results.replaceChildren();
      hint.textContent = '输入关键词开始搜索';
      return;
    }
    hint.textContent = '正在搜索…';
    let pf: any;
    try {
      pf = await loadPagefind();
    } catch {
      if (seq !== searchSeq) return;
      results.replaceChildren();
      hint.textContent = '搜索索引尚未生成：请先运行 npm run build，再用 npm run preview 预览（开发模式不包含搜索索引）。';
      return;
    }
    if (seq !== searchSeq) return;
    let search;
    try {
      search = await pf.search(q);
    } catch {
      if (seq !== searchSeq) return;
      hint.textContent = '搜索出错了，请稍后再试。';
      return;
    }
    if (seq !== searchSeq) return;
    const top = (search.results as any[]).slice(0, 12);
    const items = await Promise.all(top.map((r) => r.data()));
    if (seq !== searchSeq) return;
    results.replaceChildren();
    if (!items.length) {
      hint.textContent = `没有找到与「${q}」相关的文章`;
      return;
    }
    hint.textContent = `找到 ${search.results.length} 条结果${search.results.length > 12 ? '（显示前 12 条）' : ''}`;
    for (const item of items) {
      const a = document.createElement('a');
      a.className = 'search-result';
      a.href = item.url;
      const title = document.createElement('span');
      title.className = 'search-result__title';
      title.textContent = item.meta?.title ?? item.url;
      const excerpt = document.createElement('span');
      excerpt.className = 'search-result__excerpt';
      excerpt.innerHTML = item.excerpt ?? '';
      const link = document.createElement('span');
      link.className = 'search-result__url';
      link.textContent = prettyPath(item.url);
      a.append(title, excerpt, link);
      results.appendChild(a);
    }
  };

  input.addEventListener('input', () => {
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => run(input.value), 160);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchTimer) window.clearTimeout(searchTimer);
      run(input.value);
    }
  });

  pageCleanups.push(() => {
    if (searchTimer) window.clearTimeout(searchTimer);
  });

  if (initialQ) run(initialQ);
}

/* ------------------------------ giscus ------------------------------ */

let giscusTheme = '';

function syncGiscusTheme(theme: 'dark' | 'light') {
  const frame = document.querySelector<HTMLIFrameElement>('iframe.giscus-frame');
  if (!frame || !frame.contentWindow) return;
  giscusTheme = theme;
  frame.contentWindow.postMessage({ giscus: { setConfig: { theme } } }, 'https://giscus.app');
}

function initGiscus() {
  const host = document.querySelector<HTMLElement>('[data-giscus]');
  if (!host || host.dataset.loaded === '1') return;
  host.dataset.loaded = '1';
  giscusTheme = currentTheme();
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.repo = host.dataset.repo ?? '';
  script.dataset.repoId = host.dataset.repoId ?? '';
  script.dataset.category = host.dataset.category ?? '';
  script.dataset.categoryId = host.dataset.categoryId ?? '';
  script.dataset.mapping = host.dataset.mapping ?? 'pathname';
  script.dataset.strict = '0';
  script.dataset.reactionsEnabled = host.dataset.reactions ?? '1';
  script.dataset.emitMetadata = '0';
  script.dataset.inputPosition = host.dataset.inputPosition ?? 'top';
  script.dataset.theme = giscusTheme;
  script.dataset.lang = host.dataset.lang ?? 'zh-CN';
  script.dataset.loading = 'lazy';
  host.appendChild(script);
}

/* ------------------------------ 全局事件委托 ------------------------------ */

document.addEventListener('click', (e) => {
  const target = e.target as Element | null;
  if (!target) return;

  const themeBtn = target.closest<HTMLElement>('[data-set-theme]');
  if (themeBtn) {
    applyTheme(themeBtn.dataset.setTheme === 'light' ? 'light' : 'dark');
    return;
  }
  const accentBtn = target.closest<HTMLElement>('[data-set-accent]');
  if (accentBtn?.dataset.setAccent) {
    applyAccent(accentBtn.dataset.setAccent);
    return;
  }
  if (target.closest('[data-sheet-open]')) {
    openSheet();
    return;
  }
  if (target.closest('[data-sheet-close]')) {
    closeSheet();
    return;
  }
  if (target.closest('[data-share]')) {
    void sharePage();
    return;
  }
  if (target.closest('[data-top]')) {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    return;
  }
  const copyBtn = target.closest<HTMLElement>('[data-copy]');
  if (copyBtn) {
    void copyCode(copyBtn);
    return;
  }
});

document.addEventListener('keydown', trapSheetFocus);

/* 转场结束/换页时关闭可能开着的面板 */
document.addEventListener('wp:page-leave', () => {
  closeSheet(false);
});

initTilt();

document.addEventListener('wp:page-enter', () => {
  onPageEnter();
});
