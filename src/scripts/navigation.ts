/* ============================================================
   Windows Phone 风格导航控制器（框架无关）
   - 拦截同源链接：fetch 新页面 → 旧页 Turnstile/Continuum 离场 →
     替换 <main> → 新页进场（严格「先出后进」）
   - 前进/后退方向：点击为前进；popstate 通过 history.state.wpIdx 判断
   - 降级：无 JS / 减少动效 / fetch 失败 / 跨站 / 新标签 / 下载 / 锚点
   ============================================================ */

type Direction = 'forward' | 'backward';
type TransitionKind = 'turnstile' | 'continuum';

interface NavOptions {
  direction: Direction;
  mode: 'push' | 'replace' | 'none';
  kind?: TransitionKind;
  sourceEl?: Element | null;
  restoreScroll?: number | null;
  hash?: string;
}

const root = document.documentElement;
const body = document.body;
const main = document.getElementById('main') as HTMLElement | null;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (main) {
  boot();
}

function boot() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const state = history.state as { wpIdx?: number; wpScroll?: number } | null;
  if (!state || typeof state.wpIdx !== 'number') {
    history.replaceState({ ...(state || {}), wpIdx: 0, wpScroll: 0 }, '', location.href);
  }

  // 首屏：通知页面初始化（app.ts 监听）
  dispatchPageEnter(true);

  document.addEventListener('click', onClick);
  window.addEventListener('popstate', onPopState);
  document.addEventListener('pointerover', onPointerOver, { passive: true });
}

/* ------------------------------ 状态 ------------------------------ */

let navSeq = 0;
let controller: AbortController | null = null;
let activeAnims: Animation[] = [];
let flyClone: HTMLElement | null = null;
let transitioning = false;
const cache = new Map<string, Document>();
const prefetched = new Set<string>();
const MAX_CACHE = 24;

function currentIdx(): number {
  const st = history.state as { wpIdx?: number } | null;
  return typeof st?.wpIdx === 'number' ? st.wpIdx : 0;
}

function cacheKey(u: URL): string {
  return u.origin + u.pathname + u.search;
}

function cacheSet(key: string, doc: Document) {
  if (cache.size >= MAX_CACHE) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  cache.set(key, doc);
}

/* ------------------------------ 动画 ------------------------------ */

function remember(anim: Animation) {
  activeAnims.push(anim);
  return anim;
}

function cancelAnims() {
  for (const a of activeAnims) {
    try {
      a.cancel();
    } catch {
      /* ignore */
    }
  }
  activeAnims = [];
}

function resetMainInline() {
  if (!main) return;
  main.style.transform = '';
  main.style.opacity = '';
  main.style.willChange = '';
}

function removeFlyClone() {
  if (flyClone) {
    flyClone.remove();
    flyClone = null;
  }
}

function waitAll(anims: Animation[]): Promise<void> {
  return Promise.all(
    anims.map((a) =>
      a.finished
        .then(() => undefined)
        .catch(() => undefined),
    ),
  ).then(() => undefined);
}

/** Turnstile 离场：WinJS 数值（128ms） */
function playTurnstileOut(dir: Direction): Promise<void> {
  if (!main) return Promise.resolve();
  const fwd = dir === 'forward';
  const from = fwd ? 'perspective(600px) rotateY(0deg)' : 'perspective(800px) rotateY(0deg)';
  const to = fwd ? 'perspective(600px) rotateY(-50deg)' : 'perspective(800px) rotateY(80deg)';
  const rotate = remember(
    main.animate([{ transform: from }, { transform: to }], {
      duration: 128,
      easing: 'cubic-bezier(0.4925, 0.01, 0.7675, -0.01)',
      fill: 'forwards',
    }),
  );
  const fade = remember(
    main.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 128,
      easing: 'cubic-bezier(1, -0.42, 0.995, -0.425)',
      fill: 'forwards',
    }),
  );
  return waitAll([rotate, fade]);
}

/** Turnstile 进场：WinJS 数值（300ms） */
function playTurnstileIn(dir: Direction): Promise<void> {
  if (!main) return Promise.resolve();
  const fwd = dir === 'forward';
  const from = fwd ? 'perspective(600px) rotateY(80deg)' : 'perspective(600px) rotateY(-50deg)';
  const to = 'perspective(600px) rotateY(0deg)';
  const rotate = remember(
    main.animate([{ transform: from }, { transform: to }], {
      duration: 300,
      easing: 'cubic-bezier(0.01, 0.975, 0.4775, 0.9775)',
      fill: 'both',
    }),
  );
  const fade = remember(
    main.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 300,
      easing: 'cubic-bezier(0, 2, 0, 2)',
      fill: 'both',
    }),
  );
  return waitAll([rotate, fade]);
}

/** Continuum 离场：旧页缩小淡出，被点元素变成飞行块 */
function playContinuumOut(sourceEl: Element): Promise<void> {
  if (!main) return Promise.resolve();
  const rect = sourceEl.getBoundingClientRect();
  const titleEl = sourceEl.querySelector<HTMLElement>('.post-item__title');
  const title = titleEl?.textContent?.trim() || sourceEl.textContent?.trim() || '';

  const fly = document.createElement('div');
  fly.className = 'continuum-fly';
  fly.style.left = `${rect.left}px`;
  fly.style.top = `${rect.top}px`;
  fly.style.width = `${rect.width}px`;
  fly.style.height = `${rect.height}px`;
  const label = document.createElement('span');
  label.className = 'continuum-fly__title';
  label.textContent = title;
  fly.appendChild(label);
  document.body.appendChild(fly);
  flyClone = fly;

  const pageOut = remember(
    main.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(0.94)', opacity: 0 },
      ],
      { duration: 180, easing: 'cubic-bezier(0.1, 0.9, 0.2, 1)', fill: 'forwards' },
    ),
  );
  const itemOut = remember(
    fly.animate(
      [
        { transform: 'none' },
        { transform: 'rotate(-4deg) scale(1.04)' },
      ],
      { duration: 180, easing: 'cubic-bezier(0.1, 0.9, 0.2, 1)', fill: 'forwards' },
    ),
  );
  return waitAll([pageOut, itemOut]);
}

/** Continuum 进场：新页放大入场，飞行块落到文章头部 */
function playContinuumIn(fromRect: DOMRect): Promise<void> {
  if (!main) return Promise.resolve();
  const target =
    main.querySelector<HTMLElement>('[data-continuum-target]') ?? (main.firstElementChild as HTMLElement | null) ?? main;
  const toRect = target.getBoundingClientRect();
  const fly = flyClone;

  const pageIn = remember(
    main.animate(
      [
        { transform: 'scale(0.94)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 267, easing: 'cubic-bezier(0.01, 0.975, 0.4775, 0.9775)', fill: 'both' },
    ),
  );

  const anims: Animation[] = [pageIn];
  if (fly && fromRect.width > 0 && fromRect.height > 0) {
    const fromCx = fromRect.left + fromRect.width / 2;
    const fromCy = fromRect.top + fromRect.height / 2;
    const toCx = toRect.left + toRect.width / 2;
    const toCy = toRect.top + toRect.height / 2;
    const dx = toCx - fromCx;
    const dy = toCy - fromCy;
    const sx = Math.max(0.4, toRect.width / fromRect.width);
    const sy = Math.max(0.4, toRect.height / fromRect.height);
    const move = remember(
      fly.animate(
        [
          { transform: 'translate(0px, 0px) rotate(-4deg) scale(1)', opacity: 1, offset: 0 },
          { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${sx}, ${sy})`, opacity: 1, offset: 0.72 },
          { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${sx}, ${sy})`, opacity: 0, offset: 1 },
        ],
        { duration: 267, easing: 'cubic-bezier(0.01, 0.975, 0.4775, 0.9775)', fill: 'forwards' },
      ),
    );
    anims.push(move);
  }
  return waitAll(anims).then(() => {
    removeFlyClone();
  });
}

/* ------------------------------ 取页面 ------------------------------ */

async function fetchDoc(href: string, signal?: AbortSignal): Promise<Document> {
  const u = new URL(href, location.href);
  const key = cacheKey(u);
  const hit = cache.get(key);
  if (hit) return hit;
  const res = await fetch(u.href, {
    signal,
    headers: { Accept: 'text/html' },
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('text/html')) throw new Error('Not HTML');
  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!doc.querySelector('[data-page-root]')) throw new Error('Missing page root');
  cacheSet(key, doc);
  return doc;
}

function prefetch(href: string) {
  const u = new URL(href, location.href);
  const key = cacheKey(u);
  if (cache.has(key) || prefetched.has(key)) return;
  prefetched.add(key);
  fetchDoc(u.href).catch(() => {
    prefetched.delete(key);
  });
}

/* ------------------------------ 导航主流程 ------------------------------ */

function saveCurrentScroll() {
  const st = history.state as { wpIdx?: number; wpScroll?: number } | null;
  history.replaceState(
    { ...(st || {}), wpIdx: currentIdx(), wpScroll: Math.round(window.scrollY) },
    '',
    location.href,
  );
}

function canIntercept(a: HTMLAnchorElement, e: MouseEvent): URL | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const target = a.getAttribute('target');
  if (target && target !== '_self') return null;
  if (a.hasAttribute('download')) return null;
  if (a.closest('[data-no-transition]')) return null;
  const raw = a.getAttribute('href');
  if (!raw) return null;
  if (/^(#|mailto:|tel:|javascript:|data:)/i.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return null;
  }
  if (url.origin !== location.origin) return null;
  if (url.pathname === location.pathname && url.search === location.search) return null;
  if (/\.(xml|txt|json|png|jpe?g|gif|svg|webp|ico|pdf|zip|css|js)$/i.test(url.pathname)) return null;
  return url;
}

function onClick(e: MouseEvent) {
  const target = e.target as Element | null;
  if (!target) return;

  // 返回按钮：有站内历史则后退，否则回到所属父页面（后退转场 + 替换历史项）
  const backBtn = target.closest<HTMLElement>('[data-back]');
  if (backBtn) {
    e.preventDefault();
    const st = history.state as { wpIdx?: number } | null;
    if (st && typeof st.wpIdx === 'number' && st.wpIdx > 0) {
      history.back();
      return;
    }
    const fallback = body.dataset.backTo || '/';
    const cur = location.pathname + location.search;
    if (fallback === cur || fallback === location.pathname) {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      return;
    }
    void navigate(fallback, { direction: 'backward', mode: 'replace' });
    return;
  }

  const a = target.closest<HTMLAnchorElement>('a[href]');
  if (!a) return;
  const url = canIntercept(a, e);
  if (!url) return;
  e.preventDefault();

  const dirAttr = a.closest<HTMLElement>('[data-dir]')?.dataset.dir;
  const kindAttr = a.closest<HTMLElement>('[data-transition]')?.dataset.transition;
  const kind: TransitionKind = kindAttr === 'continuum' ? 'continuum' : 'turnstile';
  const sourceEl = kind === 'continuum' ? a.closest('[data-transition]') : null;

  void navigate(url.href, {
    direction: dirAttr === 'backward' ? 'backward' : 'forward',
    mode: 'push',
    kind,
    sourceEl,
    hash: url.hash || undefined,
  });
}

function onPopState(e: PopStateEvent) {
  const st = e.state as { wpIdx?: number; wpScroll?: number } | null;
  // 非站内历史条目（例如从外部站点后退进来）：交给浏览器默认行为
  if (!st || typeof st.wpIdx !== 'number') return;
  const target = st.wpIdx;
  const dir: Direction = target < currentIdx() ? 'backward' : 'forward';
  void navigate(location.pathname + location.search + location.hash, {
    direction: dir,
    mode: 'none',
    restoreScroll: typeof st.wpScroll === 'number' ? st.wpScroll : 0,
  });
}

function onPointerOver(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  if (!a) return;
  const url = canIntercept(a, { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false } as MouseEvent);
  if (url) prefetch(url.href);
}

async function navigate(href: string, opts: NavOptions) {
  if (!main) {
    location.href = href;
    return;
  }
  const url = new URL(href, location.href);
  if (url.origin !== location.origin) {
    location.href = url.href;
    return;
  }

  // 同一页面只改 hash：直接滚动，不换页
  if (opts.mode !== 'none' && url.pathname === location.pathname && url.search === location.search) {
    if (url.hash) {
      document.getElementById(url.hash.slice(1))?.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
    return;
  }

  const seq = ++navSeq;
  controller?.abort();
  const ctrl = new AbortController();
  controller = ctrl;

  cancelAnims();
  resetMainInline();
  removeFlyClone();

  const reduced = reducedMotion.matches;
  const kind: TransitionKind = opts.kind === 'continuum' && opts.sourceEl && !reduced ? 'continuum' : 'turnstile';
  const dir = opts.direction;
  const key = cacheKey(url);
  const cachedDoc = cache.get(key) ?? null;

  if (opts.mode === 'push') saveCurrentScroll();

  let outRect: DOMRect | null = null;
  let outPromise: Promise<void> | null = null;

  const startOut = () => {
    if (reduced) return null;
    transitioning = true;
    body.classList.add('is-transitioning');
    document.dispatchEvent(new CustomEvent('wp:page-leave'));
    if (kind === 'continuum' && opts.sourceEl) {
      outRect = opts.sourceEl.getBoundingClientRect();
      return playContinuumOut(opts.sourceEl);
    }
    return playTurnstileOut(dir);
  };

  let doc: Document;
  try {
    // 命中缓存：立即播离场动画，与后续步骤并行；未命中：先取回页面再播，避免网络慢时出现空白
    if (cachedDoc) outPromise = startOut();
    doc = cachedDoc ?? (await fetchDoc(url.href, ctrl.signal));
    if (seq !== navSeq) return;
    if (!outPromise) outPromise = startOut();
    if (outPromise) await outPromise;
    if (seq !== navSeq) return;
  } catch (err) {
    if (seq !== navSeq) return;
    cleanupAfterFailure();
    const name = (err as { name?: string } | null)?.name;
    if (name === 'AbortError') return;
    // 任何异常：退回浏览器原生整页跳转
    window.location.href = url.href;
    return;
  }

  // ---------- 替换页面内容 ----------
  const newMain = doc.querySelector<HTMLElement>('[data-page-root]');
  if (!newMain) {
    cleanupAfterFailure();
    window.location.href = url.href;
    return;
  }

  cancelAnims();
  resetMainInline();
  main.innerHTML = newMain.innerHTML;
  for (const attr of Array.from(newMain.attributes)) {
    if (attr.name === 'id') continue;
    main.setAttribute(attr.name, attr.value);
  }
  body.dataset.page = doc.body.dataset.page ?? '';
  body.dataset.backTo = doc.body.dataset.backTo ?? '/';

  document.title = doc.title;
  const copyMeta = (selector: string, attr: string) => {
    const from = doc.querySelector(selector);
    const to = document.querySelector(selector);
    if (from && to) to.setAttribute(attr, from.getAttribute(attr) ?? '');
  };
  copyMeta('meta[name="description"]', 'content');
  copyMeta('link[rel="canonical"]', 'href');
  copyMeta('meta[property="og:title"]', 'content');
  copyMeta('meta[property="og:description"]', 'content');
  copyMeta('meta[property="og:url"]', 'content');

  // 历史记录
  const target = url.pathname + url.search + (opts.hash || '');
  if (opts.mode === 'push') {
    history.pushState({ wpIdx: currentIdx() + 1, wpScroll: 0 }, '', target);
  } else if (opts.mode === 'replace') {
    history.replaceState({ wpIdx: currentIdx(), wpScroll: 0 }, '', target);
  }

  // 滚动位置
  if (typeof opts.restoreScroll === 'number') {
    window.scrollTo(0, opts.restoreScroll);
  } else if (opts.hash) {
    const el = document.getElementById(opts.hash.slice(1));
    if (el) el.scrollIntoView();
    else window.scrollTo(0, 0);
  } else {
    window.scrollTo(0, 0);
  }

  // ---------- 进场动画 ----------
  if (!reduced) {
    main.style.willChange = 'transform, opacity';
    if (kind === 'continuum' && outRect) {
      await playContinuumIn(outRect);
    } else {
      await playTurnstileIn(dir);
    }
    if (seq !== navSeq) return;
    cancelAnims();
    resetMainInline();
  }
  removeFlyClone();
  body.classList.remove('is-transitioning');
  transitioning = false;
  if (seq !== navSeq) return;

  dispatchPageEnter(false);
}

function cleanupAfterFailure() {
  cancelAnims();
  resetMainInline();
  removeFlyClone();
  body.classList.remove('is-transitioning');
  transitioning = false;
}

function dispatchPageEnter(initial: boolean) {
  document.dispatchEvent(
    new CustomEvent('wp:page-enter', {
      detail: { page: body.dataset.page ?? '', initial },
    }),
  );
  if (!initial) {
    main?.focus({ preventScroll: true });
    const live = document.getElementById('live');
    if (live) live.textContent = `已加载：${document.title}`;
  }
}

// 供调试/测试使用
declare global {
  interface Window {
    __wpNav?: { navigate: typeof navigate };
  }
}
window.__wpNav = { navigate };
