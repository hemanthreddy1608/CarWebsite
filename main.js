/**
 * NOCTIS — Main Application
 * Pure vanilla JS scrollytelling, canvas sequence renderer,
 * headlight cursor, film grain, and interactive lineup/reserve controls.
 */
(function () {
  'use strict';

  const CFG = window.NOCTIS_CONFIG;
  if (!CFG) return;

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
  const padNum = (n, width) => String(n).padStart(width, '0');

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(pointer: fine)');

  let isReducedMotion = reducedMotionQuery.matches;
  let currentVariant = window.innerWidth <= CFG.breakpoints.mobileMaxWidth ? 'mobile' : 'desktop';

  /* --------------------------------------------------------------------------
     Apply Config CSS Custom Properties
  -------------------------------------------------------------------------- */
  function applyConfigCssVars() {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--hero-height', CFG.sections.heroHeight);
    rootStyle.setProperty('--statement-height', CFG.sections.statementHeight);
    rootStyle.setProperty('--dismantle-height', CFG.sections.dismantleHeight);
    rootStyle.setProperty('--lineup-height', CFG.sections.lineupHeight);
    rootStyle.setProperty('--reserve-height', CFG.sections.reserveHeight);
    rootStyle.setProperty('--grain-opacity', String(CFG.motion.grainOpacity));
  }

  /* --------------------------------------------------------------------------
     Sequence Frame Loader (Progressive Queue + Nearest Ready Fallback)
  -------------------------------------------------------------------------- */
  function createSequenceStore(seqCfg) {
    const store = {
      count: seqCfg.count,
      slots: new Array(seqCfg.count).fill(null),
      variant: currentVariant,
    };

    function getUrl(index, variant) {
      const base = variant === 'mobile' ? seqCfg.mobilePath : seqCfg.desktopPath;
      return `${base}${padNum(index + 1, seqCfg.pad)}${seqCfg.ext}`;
    }

    function ensureSlot(index, variant) {
      const existing = store.slots[index];
      if (existing && existing.variant === variant) {
        return existing;
      }
      const slot = {
        variant,
        img: null,
        ready: false,
        loading: false,
        promise: null,
      };
      store.slots[index] = slot;
      return slot;
    }

    function loadFrame(index, variant = currentVariant) {
      if (index < 0 || index >= store.count) return Promise.resolve(null);
      const slot = ensureSlot(index, variant);
      if (slot.ready && slot.img) return Promise.resolve(slot.img);
      if (slot.promise) return slot.promise;

      slot.loading = true;
      slot.promise = new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          const finish = () => {
            slot.img = img;
            slot.ready = true;
            slot.loading = false;
            resolve(img);
          };
          if (typeof img.decode === 'function') {
            img.decode().then(finish).catch(finish);
          } else {
            finish();
          }
        };
        img.onerror = () => {
          slot.loading = false;
          resolve(null);
        };
        img.src = getUrl(index, variant);
      });
      return slot.promise;
    }

    function getNearestReady(index) {
      const direct = store.slots[index];
      if (direct && direct.ready && direct.img) return { img: direct.img, index };
      for (let offset = 1; offset < store.count; offset++) {
        const left = index - offset;
        if (left >= 0) {
          const s = store.slots[left];
          if (s && s.ready && s.img) return { img: s.img, index: left };
        }
        const right = index + offset;
        if (right < store.count) {
          const s = store.slots[right];
          if (s && s.ready && s.img) return { img: s.img, index: right };
        }
      }
      return null;
    }

    return { store, getUrl, loadFrame, getNearestReady };
  }

  const heroSeq = createSequenceStore(CFG.frames.hero);
  const dismantleSeq = createSequenceStore(CFG.frames.dismantle);

  /* --------------------------------------------------------------------------
     Background Sequential Queue
  -------------------------------------------------------------------------- */
  let backgroundQueueToken = 0;

  async function runQueue(tasks, concurrency, token) {
    let cursor = 0;
    async function worker() {
      while (cursor < tasks.length && token === backgroundQueueToken) {
        const task = tasks[cursor++];
        await task();
      }
    }
    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
  }

  function startBackgroundPreload(variant) {
    backgroundQueueToken += 1;
    const token = backgroundQueueToken;
    const tasks = [];

    const initialHero = Math.min(CFG.frames.preloadInitialCount, heroSeq.store.count);
    for (let i = initialHero; i < heroSeq.store.count; i++) {
      tasks.push(() => heroSeq.loadFrame(i, variant));
    }
    for (let i = 0; i < dismantleSeq.store.count; i++) {
      tasks.push(() => dismantleSeq.loadFrame(i, variant));
    }

    runQueue(tasks, CFG.frames.preloadConcurrency, token);
  }

  /* --------------------------------------------------------------------------
     Preloader
  -------------------------------------------------------------------------- */
  function initPreloader(onReadyToReveal) {
    const preloader = document.getElementById('preloader');
    const line = document.getElementById('preloader-line');
    const countEl = document.getElementById('preloader-count');

    const totalInitial = isReducedMotion
      ? CFG.motion.reducedMotionHeroIndices.length
      : Math.min(CFG.frames.preloadInitialCount, heroSeq.store.count);

    let loaded = 0;
    const indices = isReducedMotion
      ? CFG.motion.reducedMotionHeroIndices
      : Array.from({ length: totalInitial }, (_, i) => i);

    const updateProgress = () => {
      const ratio = totalInitial > 0 ? loaded / totalInitial : 1;
      const pct = Math.round(ratio * 100);
      if (line) line.style.transform = `scaleX(${ratio})`;
      if (countEl) countEl.textContent = padNum(pct, 3);
    };

    const tasks = indices.map((idx) => () =>
      heroSeq.loadFrame(idx, currentVariant).then(() => {
        loaded += 1;
        updateProgress();
      })
    );

    runQueue(tasks, CFG.frames.preloadConcurrency, backgroundQueueToken).then(() => {
      if (typeof onReadyToReveal === 'function') onReadyToReveal();

      if (!preloader) return;
      preloader.classList.add('is-exiting', 'is-bright');
      setTimeout(() => {
        preloader.classList.add('is-done');
        document.body.classList.remove('is-preloading');
        setTimeout(() => {
          preloader.hidden = true;
        }, 650);
      }, 180);

      if (!isReducedMotion) {
        startBackgroundPreload(currentVariant);
      }
    });
  }

  /* --------------------------------------------------------------------------
     Film Grain Overlay (drawn once to offscreen canvas, shifted ~8fps)
  -------------------------------------------------------------------------- */
  const grainEl = document.getElementById('film-grain');
  let lastGrainTick = 0;

  function initFilmGrain() {
    if (!grainEl || isReducedMotion) return;
    const size = 128;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 256);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    grainEl.style.backgroundImage = `url(${offscreen.toDataURL('image/png')})`;
  }

  function tickFilmGrain(now) {
    if (!grainEl || isReducedMotion) return;
    const interval = 1000 / CFG.motion.grainFps;
    if (now - lastGrainTick >= interval) {
      lastGrainTick = now;
      const ox = Math.floor(Math.random() * 128);
      const oy = Math.floor(Math.random() * 128);
      grainEl.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
  }

  /* --------------------------------------------------------------------------
     Custom Headlight Cursor (Desktop Pointer: Fine)
  -------------------------------------------------------------------------- */
  const cursorEl = document.getElementById('cursor');
  const cursorLabelEl = document.getElementById('cursor-label');
  const cursorState = {
    enabled: false,
    visible: false,
    targetX: -100,
    targetY: -100,
    x: -100,
    y: -100,
    pressTimer: null,
  };

  function updateCursorMode() {
    const canEnable = finePointerQuery.matches && !isReducedMotion;
    cursorState.enabled = canEnable;
    document.body.classList.toggle('has-custom-cursor', canEnable);
    if (!canEnable && cursorEl) {
      cursorEl.classList.remove('is-visible', 'is-bar', 'is-pressed');
    }
  }

  function resolveCursorIntent(target) {
    if (!target || !(target instanceof Element)) return null;

    const explicit = target.closest('[data-cursor]');
    if (explicit) {
      return explicit.getAttribute('data-cursor') || 'VIEW';
    }

    const slide = target.closest('.lineup-slide');
    if (slide) {
      return slide.classList.contains('is-open') ? 'CONFIGURE' : 'OPEN';
    }

    const interactive = target.closest('a, button, select, input');
    if (interactive) {
      return 'VIEW';
    }
    return null;
  }

  function initCursor() {
    updateCursorMode();
    if (!cursorEl) return;

    window.addEventListener(
      'mousemove',
      (e) => {
        if (!cursorState.enabled) return;
        cursorState.targetX = e.clientX;
        cursorState.targetY = e.clientY;
        if (!cursorState.visible) {
          cursorState.x = e.clientX;
          cursorState.y = e.clientY;
          cursorState.visible = true;
          cursorEl.classList.add('is-visible');
        }
        const label = resolveCursorIntent(e.target);
        if (label) {
          cursorEl.classList.add('is-bar');
          if (cursorLabelEl) cursorLabelEl.textContent = label;
        } else {
          cursorEl.classList.remove('is-bar');
        }
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', () => {
      cursorState.visible = false;
      cursorEl.classList.remove('is-visible');
    });

    window.addEventListener('mousedown', () => {
      if (!cursorState.enabled) return;
      cursorEl.classList.add('is-pressed');
      if (cursorState.pressTimer) clearTimeout(cursorState.pressTimer);
      cursorState.pressTimer = setTimeout(() => {
        cursorEl.classList.remove('is-pressed');
      }, 120);
    });
  }

  function tickCursor() {
    if (!cursorState.enabled || !cursorState.visible || !cursorEl) return;
    cursorState.x += (cursorState.targetX - cursorState.x) * CFG.motion.cursorLerp;
    cursorState.y += (cursorState.targetY - cursorState.y) * CFG.motion.cursorLerp;
    cursorEl.style.transform = `translate3d(${cursorState.x.toFixed(2)}px, ${cursorState.y.toFixed(2)}px, 0)`;
  }

  /* --------------------------------------------------------------------------
     Navigation Show / Hide on Scroll
  -------------------------------------------------------------------------- */
  function initNav() {
    const nav = document.getElementById('site-nav');
    if (!nav) return;
    let lastY = window.scrollY;

    window.addEventListener(
      'scroll',
      () => {
        const y = window.scrollY;
        if (y < 40) {
          nav.classList.remove('is-hidden');
        } else if (y - lastY > 8) {
          nav.classList.add('is-hidden');
        } else if (lastY - y > 8) {
          nav.classList.remove('is-hidden');
        }
        lastY = y;
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
     Build DOM Content from Config (Hero Chapters, Statement, Dismantle, Lineup)
  -------------------------------------------------------------------------- */
  const heroChapterEls = [];
  const statementWordEls = [];
  const dismantleCalloutEls = [];
  const calloutConnectors = [];

  function buildRevealLines(lines, className = '') {
    return lines
      .map(
        (line) =>
          `<span class="reveal-mask ${className}"><span class="reveal-line">${line}</span></span>`
      )
      .join('');
  }

  function buildHeroChapters() {
    const container = document.getElementById('hero-chapters');
    if (!container) return;

    CFG.hero.chapters.forEach((ch, idx) => {
      const el = document.createElement('div');
      el.className = 'hero-chapter';
      el.dataset.chapter = ch.id;

      const HeadingTag = ch.isPrimaryHeading ? 'h1' : 'h2';
      const titleClass = ch.isPrimaryHeading ? 'hero-chapter-title display' : 'hero-chapter-title hero-chapter-title--sm display';

      let html = `<${HeadingTag} class="${titleClass}">${buildRevealLines(ch.title)}</${HeadingTag}>`;
      if (ch.subtitle) {
        html += `<p class="hero-chapter-subtitle">${ch.subtitle}</p>`;
      }
      if (ch.hint) {
        html += `<div class="hero-scroll-hint mono" aria-hidden="true"><span class="hero-scroll-line"></span><span>${ch.hint}</span></div>`;
      }
      if (ch.specs && ch.specs.length) {
        html += `<div class="hero-specs mono">${ch.specs.map((s) => `<span class="hero-spec-item">${s}</span>`).join('')}</div>`;
      }
      if (ch.cta) {
        html += `<a href="${ch.ctaTarget || '#dismantle'}" class="hero-cta mono" data-cursor="VIEW">${ch.cta}</a>`;
      }

      el.innerHTML = html;
      container.appendChild(el);
      heroChapterEls.push({ el, cfg: ch, index: idx });
    });
  }

  function buildStatement() {
    const eyebrowEl = document.getElementById('statement-eyebrow');
    const textEl = document.getElementById('statement-text');
    if (eyebrowEl) eyebrowEl.textContent = CFG.statement.eyebrow;
    if (!textEl) return;

    textEl.setAttribute('aria-label', CFG.statement.text);
    const words = CFG.statement.text.split(/\s+/);
    textEl.innerHTML = '';
    words.forEach((word, idx) => {
      const span = document.createElement('span');
      span.className = 'statement-word';
      span.textContent = word;
      span.setAttribute('aria-hidden', 'true');
      textEl.appendChild(span);
      if (idx < words.length - 1) {
        textEl.appendChild(document.createTextNode(' '));
      }
      statementWordEls.push(span);
    });
  }

  function buildDismantleCallouts() {
    const titleEl = document.getElementById('dismantle-title');
    if (titleEl && CFG.dismantle.title) {
      titleEl.innerHTML = buildRevealLines([CFG.dismantle.title]);
    }

    const container = document.getElementById('dismantle-callouts');
    if (!container) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'callout-svg');
    svg.setAttribute('aria-hidden', 'true');
    container.appendChild(svg);

    CFG.dismantle.callouts.forEach((item) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'callout-item';
      wrapper.dataset.callout = item.id;

      const dot = document.createElement('span');
      dot.className = 'callout-dot';
      dot.style.left = `${item.dot.x}%`;
      dot.style.top = `${item.dot.y}%`;

      const copy = document.createElement('div');
      copy.className = `callout-copy ${item.align === 'right' ? 'callout-copy--right' : ''}`;
      copy.style.left = `${item.anchor.x}%`;
      copy.style.top = `${item.anchor.y}%`;
      copy.innerHTML = `
        <div class="callout-label mono">${item.label}</div>
        <p class="callout-text">${item.text}</p>
      `;

      const line = document.createElementNS(svgNS, 'polyline');
      line.setAttribute('class', 'callout-line');
      svg.appendChild(line);

      wrapper.appendChild(dot);
      wrapper.appendChild(copy);
      container.appendChild(wrapper);

      dismantleCalloutEls.push(wrapper);
      calloutConnectors.push({ item, dot, copy, line });
    });
  }

  function layoutDismantleCallouts(drawRect) {
    const container = document.getElementById('dismantle-callouts');
    const stage = document.querySelector('.dismantle-stage');
    if (!container || !stage || !drawRect) return;

    if (window.innerWidth <= CFG.breakpoints.mobileMaxWidth) {
      container.style.left = '';
      container.style.top = '';
      container.style.width = '';
      container.style.height = '';
      return;
    }

    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    container.style.left = `${drawRect.x}px`;
    container.style.top = `${drawRect.y}px`;
    container.style.width = `${drawRect.width}px`;
    container.style.height = `${drawRect.height}px`;

    calloutConnectors.forEach(({ item, dot, copy, line }) => {
      const dotPxX = (item.dot.x / 100) * drawRect.width;
      const dotPxY = (item.dot.y / 100) * drawRect.height;

      // Clamp label anchor inside visible stage safe margins so ultrawide crops never clip labels
      const desiredAbsX = drawRect.x + (item.anchor.x / 100) * drawRect.width;
      const desiredAbsY = drawRect.y + (item.anchor.y / 100) * drawRect.height;
      const clampedAbsX = clamp(desiredAbsX, 24, stageW - 24);
      const clampedAbsY = clamp(desiredAbsY, 96, stageH - 52);

      const anchorPxX = clampedAbsX - drawRect.x;
      const anchorPxY = clampedAbsY - drawRect.y;

      dot.style.left = `${dotPxX}px`;
      dot.style.top = `${dotPxY}px`;
      copy.style.left = `${anchorPxX}px`;
      copy.style.top = `${anchorPxY}px`;

      const isRight = item.align === 'right';
      const anchorEdgeX = isRight ? anchorPxX + 12 : anchorPxX - 12;
      if ((isRight && dotPxX >= anchorPxX) || (!isRight && dotPxX <= anchorPxX)) {
        const midX = (dotPxX + anchorEdgeX) * 0.5;
        line.setAttribute(
          'points',
          `${dotPxX.toFixed(1)},${dotPxY.toFixed(1)} ${midX.toFixed(1)},${anchorPxY.toFixed(1)} ${anchorEdgeX.toFixed(1)},${anchorPxY.toFixed(1)}`
        );
      } else {
        // Dot sits on the far side of a left-aligned block: route cleanly around left margin
        const marginX = anchorPxX - 12;
        line.setAttribute(
          'points',
          `${dotPxX.toFixed(1)},${dotPxY.toFixed(1)} ${marginX.toFixed(1)},${dotPxY.toFixed(1)} ${marginX.toFixed(1)},${anchorPxY.toFixed(1)} ${(anchorPxX - 4).toFixed(1)},${anchorPxY.toFixed(1)}`
        );
      }
    });
  }

  /* --------------------------------------------------------------------------
     Lineup Accordion
  -------------------------------------------------------------------------- */
  const lineupState = {
    openIndex: CFG.lineup.defaultOpenIndex || 0,
    selectedSwatches: CFG.lineup.models.map((m) => m.swatches[0].name),
    hoverTimer: null,
    slides: [],
    triggers: [],
  };

  function openLineupSlide(index) {
    if (index < 0 || index >= lineupState.slides.length) return;
    lineupState.openIndex = index;
    lineupState.slides.forEach((slide, i) => {
      const open = i === index;
      slide.classList.toggle('is-open', open);
      if (lineupState.triggers[i]) {
        lineupState.triggers[i].setAttribute('aria-expanded', open ? 'true' : 'false');
      }
    });
  }

  function buildLineup() {
    const eyebrowEl = document.getElementById('lineup-eyebrow');
    const titleEl = document.getElementById('lineup-heading');
    const accordion = document.getElementById('lineup-accordion');
    if (eyebrowEl) eyebrowEl.textContent = CFG.lineup.eyebrow;
    if (titleEl) titleEl.innerHTML = buildRevealLines([CFG.lineup.title]);
    if (!accordion) return;

    CFG.lineup.models.forEach((model, idx) => {
      const slide = document.createElement('article');
      slide.className = 'lineup-slide';
      slide.dataset.modelId = model.id;
      slide.dataset.index = String(idx);
      if (idx === lineupState.openIndex) slide.classList.add('is-open');

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'lineup-trigger';
      trigger.setAttribute('aria-expanded', idx === lineupState.openIndex ? 'true' : 'false');
      trigger.setAttribute('aria-label', `${model.num} NOCTIS ${model.name} — ${model.tagline}`);

      const closedImg = document.createElement('img');
      closedImg.className = 'lineup-img-closed';
      closedImg.src = model.image;
      closedImg.alt = '';
      closedImg.loading = 'lazy';
      closedImg.decoding = 'async';

      const openWrap = document.createElement('div');
      openWrap.className = 'lineup-img-open-wrap';
      const openImg = document.createElement('img');
      openImg.className = 'lineup-img-open';
      openImg.src = model.image;
      openImg.alt = model.alt;
      openImg.loading = 'lazy';
      openImg.decoding = 'async';
      openWrap.appendChild(openImg);

      const closedMeta = document.createElement('div');
      closedMeta.className = 'lineup-closed-meta';
      closedMeta.innerHTML = `
        <span class="lineup-num mono">${model.num}</span>
        <span class="lineup-vertical-name mono">${model.name}</span>
      `;

      const openHeader = document.createElement('div');
      openHeader.className = 'lineup-open-header';
      openHeader.innerHTML = `
        <div class="lineup-open-index mono">${model.num}</div>
        <h3 class="lineup-open-name display">${buildRevealLines([model.name])}</h3>
      `;

      trigger.appendChild(closedImg);
      trigger.appendChild(openWrap);
      trigger.appendChild(closedMeta);
      trigger.appendChild(openHeader);

      const details = document.createElement('div');
      details.className = 'lineup-details';

      const tagline = document.createElement('p');
      tagline.className = 'lineup-tagline lineup-detail-line';
      tagline.textContent = model.tagline;

      const specs = document.createElement('div');
      specs.className = 'lineup-specs lineup-detail-line';
      specs.innerHTML = model.specs
        .map(
          (sp) => `
          <div class="lineup-spec">
            <span class="lineup-spec-label mono">${sp.label}</span>
            <span class="lineup-spec-value mono">${sp.value}</span>
          </div>`
        )
        .join('');

      const actions = document.createElement('div');
      actions.className = 'lineup-actions lineup-detail-line';

      const swatchRow = document.createElement('div');
      swatchRow.className = 'lineup-swatches';
      swatchRow.setAttribute('role', 'group');
      swatchRow.setAttribute('aria-label', `${model.name} exterior finish`);

      const swatchNameEl = document.createElement('span');
      swatchNameEl.className = 'swatch-name mono';
      swatchNameEl.textContent = model.swatches[0].name;

      model.swatches.forEach((sw, sIdx) => {
        const swBtn = document.createElement('button');
        swBtn.type = 'button';
        swBtn.className = `swatch-btn ${sIdx === 0 ? 'is-active' : ''}`;
        swBtn.style.backgroundColor = sw.hex;
        swBtn.setAttribute('aria-label', `${sw.name} finish`);
        swBtn.setAttribute('aria-pressed', sIdx === 0 ? 'true' : 'false');
        swBtn.dataset.cursor = 'VIEW';
        swBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          lineupState.selectedSwatches[idx] = sw.name;
          swatchNameEl.textContent = sw.name;
          swatchRow.querySelectorAll('.swatch-btn').forEach((b, bIdx) => {
            const active = bIdx === sIdx;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          syncReserveSelection(model.id, sw.name);
        });
        swatchRow.appendChild(swBtn);
      });
      swatchRow.appendChild(swatchNameEl);

      const configureLink = document.createElement('a');
      configureLink.href = '#reserve';
      configureLink.className = 'lineup-configure mono';
      configureLink.dataset.cursor = 'CONFIGURE';
      configureLink.textContent = 'Configure →';
      configureLink.addEventListener('click', (e) => {
        e.preventDefault();
        openReserveForModel(model.id, lineupState.selectedSwatches[idx]);
      });

      actions.appendChild(swatchRow);
      actions.appendChild(configureLink);

      details.appendChild(tagline);
      details.appendChild(specs);
      details.appendChild(actions);

      slide.appendChild(trigger);
      slide.appendChild(details);
      accordion.appendChild(slide);

      // Hover debounce on desktop (80ms)
      slide.addEventListener('mouseenter', () => {
        if (window.innerWidth <= CFG.breakpoints.mobileMaxWidth) return;
        if (lineupState.hoverTimer) clearTimeout(lineupState.hoverTimer);
        lineupState.hoverTimer = setTimeout(() => {
          openLineupSlide(idx);
        }, CFG.motion.hoverDebounceMs);
      });

      slide.addEventListener('mouseleave', () => {
        if (lineupState.hoverTimer) {
          clearTimeout(lineupState.hoverTimer);
          lineupState.hoverTimer = null;
        }
      });

      trigger.addEventListener('click', () => {
        const isDesktop = window.innerWidth > CFG.breakpoints.mobileMaxWidth;
        if (isDesktop && slide.classList.contains('is-open')) {
          openReserveForModel(model.id, lineupState.selectedSwatches[idx]);
          return;
        }
        openLineupSlide(idx);
      });

      trigger.addEventListener('focus', () => {
        openLineupSlide(idx);
      });

      trigger.addEventListener('keydown', (e) => {
        const total = lineupState.triggers.length;
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % total;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + total) % total;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = total - 1;
        if (next !== null) {
          e.preventDefault();
          openLineupSlide(next);
          lineupState.triggers[next].focus();
        }
      });

      lineupState.slides.push(slide);
      lineupState.triggers.push(trigger);
    });
  }

  /* --------------------------------------------------------------------------
     Reserve Section & Model Selector Sync
  -------------------------------------------------------------------------- */
  const reserveTrigger = document.getElementById('reserve-trigger');
  const reservePanel = document.getElementById('reserve-panel');
  const reserveForm = document.getElementById('reserve-form');
  const reserveModelSelect = document.getElementById('reserve-model');
  const reserveFinishInput = document.getElementById('reserve-finish');
  const reserveEmailInput = document.getElementById('reserve-email');
  const reserveCancelBtn = document.getElementById('reserve-cancel');
  const reserveStatusEl = document.getElementById('reserve-status');

  function syncReserveSelection(modelId, finishName) {
    if (!reserveModelSelect || !reserveFinishInput) return;
    const idx = CFG.lineup.models.findIndex((m) => m.id === modelId);
    if (idx >= 0) {
      reserveModelSelect.value = modelId;
      reserveFinishInput.value = finishName || lineupState.selectedSwatches[idx];
    }
  }

  function setReserveOpen(open) {
    if (!reserveTrigger || !reservePanel) return;
    reservePanel.hidden = !open;
    reserveTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function openReserveForModel(modelId, finishName) {
    syncReserveSelection(modelId, finishName);
    setReserveOpen(true);
    const reserveSection = document.getElementById('reserve');
    if (reserveSection) {
      reserveSection.scrollIntoView({ behavior: isReducedMotion ? 'auto' : 'smooth' });
    }
    if (reserveEmailInput) {
      setTimeout(() => reserveEmailInput.focus({ preventScroll: true }), 450);
    }
  }

  function initReserve() {
    if (!reserveModelSelect || !reserveFinishInput) return;
    CFG.lineup.models.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.num} — NOCTIS ${m.name}`;
      reserveModelSelect.appendChild(opt);
    });
    syncReserveSelection(CFG.lineup.models[0].id, lineupState.selectedSwatches[0]);

    reserveModelSelect.addEventListener('change', () => {
      const idx = CFG.lineup.models.findIndex((m) => m.id === reserveModelSelect.value);
      if (idx >= 0) {
        reserveFinishInput.value = lineupState.selectedSwatches[idx];
      }
    });

    if (reserveTrigger) {
      reserveTrigger.addEventListener('click', () => {
        const nextOpen = reservePanel ? reservePanel.hidden : true;
        setReserveOpen(nextOpen);
        if (nextOpen && reserveEmailInput) {
          reserveEmailInput.focus();
        }
      });
    }

    if (reserveCancelBtn) {
      reserveCancelBtn.addEventListener('click', () => {
        setReserveOpen(false);
        if (reserveTrigger) reserveTrigger.focus();
      });
    }

    if (reserveForm) {
      reserveForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = reserveEmailInput ? reserveEmailInput.value.trim() : '';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          if (reserveStatusEl) {
            reserveStatusEl.textContent = 'ENTER A VALID EMAIL ADDRESS TO CONTINUE.';
          }
          if (reserveEmailInput) reserveEmailInput.focus();
          return;
        }
        const selectedModel = CFG.lineup.models.find((m) => m.id === reserveModelSelect.value);
        const refCode = `NOC-${String(Math.floor(1000 + Math.random() * 9000))}`;
        if (reserveStatusEl) {
          reserveStatusEl.textContent = `ALLOCATION REGISTERED · NOCTIS ${selectedModel ? selectedModel.name : ''} · ${reserveFinishInput.value} · REF ${refCode}`;
        }
        reserveForm.reset();
        syncReserveSelection(selectedModel ? selectedModel.id : CFG.lineup.models[0].id);
      });
    }

    // Footer model shortcuts open that lineup slide
    document.querySelectorAll('.footer-list a[data-model]').forEach((link) => {
      link.addEventListener('click', () => {
        const modelId = link.getAttribute('data-model');
        const idx = CFG.lineup.models.findIndex((m) => m.id === modelId);
        if (idx >= 0) openLineupSlide(idx);
      });
    });
  }

  /* --------------------------------------------------------------------------
     IntersectionObservers (Line Reveals & Lineup Entrance Stagger)
  -------------------------------------------------------------------------- */
  function initObservers() {
    const revealEls = document.querySelectorAll('.line-reveal');
    if (isReducedMotion) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
      lineupState.slides.forEach((s) => s.classList.add('is-inview'));
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const lines = el.querySelectorAll('.reveal-line');
          lines.forEach((line, idx) => {
            line.style.transitionDelay = `${idx * 0.08}s`;
          });
          el.classList.add('is-revealed');
          revealObserver.unobserve(el);
        });
      },
      { threshold: 0.2 }
    );
    revealEls.forEach((el) => revealObserver.observe(el));

    const lineupSection = document.getElementById('lineup');
    if (lineupSection) {
      const lineupObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            lineupState.slides.forEach((slide, idx) => {
              slide.style.transitionDelay = `${idx * 0.08}s`;
              slide.classList.add('is-inview');
              // Clear entrance stagger delay once finished so flex-grow hover remains immediate
              setTimeout(() => {
                slide.style.transitionDelay = '0s';
              }, 900 + idx * 80);
            });
            lineupObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.15 }
      );
      lineupObserver.observe(lineupSection);
    }
  }

  /* --------------------------------------------------------------------------
     Canvas Renderer & Scrollytelling Loop
  -------------------------------------------------------------------------- */
  const heroWrapper = document.getElementById('hero');
  const heroCanvas = document.getElementById('hero-canvas');
  const heroCtx = heroCanvas ? heroCanvas.getContext('2d', { alpha: false }) : null;
  const heroProgressBar = document.getElementById('hero-progress');

  const dismantleWrapper = document.getElementById('dismantle');
  const dismantleCanvas = document.getElementById('dismantle-canvas');
  const dismantleCtx = dismantleCanvas ? dismantleCanvas.getContext('2d', { alpha: false }) : null;
  const dismantleProgressBar = document.getElementById('dismantle-progress');

  const hudChapterEl = document.getElementById('hud-chapter-index');
  const hudSpeedEl = document.getElementById('hud-speed');
  const hudDistanceEl = document.getElementById('hud-distance');

  const animState = {
    hero: { current: 0, target: 0, lastDrawn: -1, forceRedraw: true },
    dismantle: { current: 0, target: 0, lastDrawn: -1, forceRedraw: true },
    lastDismantleRect: null,
  };

  function resizeCanvases() {
    [
      [heroCanvas, heroCtx],
      [dismantleCanvas, dismantleCtx],
    ].forEach(([canvas, ctx]) => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, CFG.motion.maxDpr);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    });
    animState.hero.forceRedraw = true;
    animState.dismantle.forceRedraw = true;
  }

  function drawCanvasFrame(canvas, ctx, img) {
    if (!canvas || !ctx || !img) return null;
    const cw = canvas.width;
    const ch = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, CFG.motion.maxDpr);

    ctx.fillStyle = '#07080A';
    ctx.fillRect(0, 0, cw, ch);

    const iw = img.naturalWidth || 1600;
    const ih = img.naturalHeight || 900;
    const isPortrait = window.innerHeight > window.innerWidth;
    const scale = isPortrait ? Math.min(cw / iw, ch / ih) : Math.max(cw / iw, ch / ih);

    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(img, dx, dy, dw, dh);

    return {
      x: dx / dpr,
      y: dy / dpr,
      width: dw / dpr,
      height: dh / dpr,
    };
  }

  function getPinnedProgress(wrapper) {
    if (!wrapper) return 0;
    const scrollable = wrapper.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp(-wrapper.getBoundingClientRect().top / scrollable, 0, 1);
  }

  function updateHeroUI(progress) {
    if (heroProgressBar) {
      heroProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    // Fade canvas to black over last 5% of hero scroll
    if (heroCanvas) {
      const fadeStart = CFG.hero.fadeToBlackStart;
      if (progress <= fadeStart) {
        heroCanvas.style.opacity = '1';
      } else {
        const t = clamp((progress - fadeStart) / (1 - fadeStart), 0, 1);
        heroCanvas.style.opacity = String((1 - t).toFixed(4));
      }
    }

    // Chapters fade & line reveal driven by scroll progress
    let activeChapter = CFG.hero.chapters[0];
    heroChapterEls.forEach(({ el, cfg, index }) => {
      const [start, end] = cfg.range;
      const edge = 0.035;
      let opacity = 0;

      if (index === 0) {
        if (progress <= end) opacity = 1;
        else if (progress < end + edge) opacity = 1 - (progress - end) / edge;
      } else if (index === heroChapterEls.length - 1) {
        if (progress >= start) opacity = 1;
        else if (progress > start - edge) opacity = (progress - (start - edge)) / edge;
      } else {
        if (progress >= start && progress <= end) opacity = 1;
        else if (progress >= start - edge && progress < start) opacity = (progress - (start - edge)) / edge;
        else if (progress > end && progress <= end + edge) opacity = 1 - (progress - end) / edge;
      }

      opacity = clamp(opacity, 0, 1);
      el.style.opacity = opacity.toFixed(3);
      const isActive = opacity > 0.12;
      el.classList.toggle('is-active', isActive);

      if (isActive) {
        activeChapter = cfg;
        el.querySelectorAll('.reveal-line').forEach((line, lIdx) => {
          line.style.transitionDelay = `${lIdx * 0.08}s`;
        });
        el.classList.add('is-revealed');
      } else {
        el.classList.remove('is-revealed');
      }
    });

    // HUD updates
    if (hudChapterEl) {
      // Advance HUD counter smoothly even between chapter gaps
      let chapNum = '01';
      for (const ch of CFG.hero.chapters) {
        if (progress >= ch.range[0] - 0.05) chapNum = ch.id;
      }
      hudChapterEl.textContent = `${chapNum}/04`;
    }

    if (hudSpeedEl) {
      // Car rests during intro 0..10%, then builds speed smoothly up to 118 km/h
      const motionP = clamp((progress - 0.08) / 0.92, 0, 1);
      const easedSpeed = Math.round(CFG.hero.maxSpeedKmh * (motionP * (2 - motionP)));
      hudSpeedEl.textContent = padNum(easedSpeed, 3);
    }

    if (hudDistanceEl) {
      const dist = (progress * CFG.hero.maxDistanceKm).toFixed(1);
      hudDistanceEl.textContent = dist;
    }
  }

  function updateStatementUI() {
    const section = document.getElementById('statement');
    if (!section || statementWordEls.length === 0) return;
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const p = clamp((vh * 0.85 - rect.top) / (vh * 0.65), 0, 1);
    const total = statementWordEls.length;

    statementWordEls.forEach((wordEl, idx) => {
      const wordProgress = clamp((p * (total + 1.5) - idx) / 2.2, 0, 1);
      const opacity = 0.15 + 0.85 * wordProgress;
      wordEl.style.opacity = opacity.toFixed(3);
    });
  }

  function updateDismantleUI(progress) {
    if (dismantleProgressBar) {
      dismantleProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }
    const start = CFG.dismantle.calloutRevealStart;
    const stagger = CFG.dismantle.calloutStagger;
    dismantleCalloutEls.forEach((el, idx) => {
      const visible = progress >= start + idx * stagger;
      el.classList.toggle('is-visible', visible);
      if (calloutConnectors[idx] && calloutConnectors[idx].line) {
        calloutConnectors[idx].line.classList.toggle('is-visible', visible);
      }
    });
  }

  function renderReducedMotionFallbacks() {
    const heroReduced = document.getElementById('hero-reduced');
    const dismantleReduced = document.getElementById('dismantle-reduced');
    if (heroReduced) {
      heroReduced.hidden = false;
      heroReduced.innerHTML = '';
      CFG.hero.chapters.forEach((ch, idx) => {
        const frameIdx = CFG.motion.reducedMotionHeroIndices[idx] ?? 0;
        const card = document.createElement('div');
        card.className = 'reduced-frame-card';
        const HeadingTag = ch.isPrimaryHeading ? 'h1' : 'h2';
        card.innerHTML = `
          <img src="${heroSeq.getUrl(frameIdx, currentVariant)}" alt="NOCTIS GT-E chapter ${ch.id}" loading="${idx === 0 ? 'eager' : 'lazy'}">
          <div class="reduced-frame-caption">
            <span class="mono" style="color: var(--fog)">${ch.id}/04</span>
            <${HeadingTag} class="display" style="font-size: clamp(32px, 5vw, 64px)">${ch.title.join(' ')}</${HeadingTag}>
            ${ch.subtitle ? `<p style="color: var(--fog)">${ch.subtitle}</p>` : ''}
            ${ch.specs ? `<p class="mono" style="color: var(--fog)">${ch.specs.join(' · ')}</p>` : ''}
            ${ch.cta ? `<a href="${ch.ctaTarget}" class="hero-cta mono">${ch.cta}</a>` : ''}
          </div>
        `;
        heroReduced.appendChild(card);
      });
    }

    if (dismantleReduced) {
      dismantleReduced.hidden = false;
      const [firstIdx, lastIdx] = CFG.motion.reducedMotionDismantleIndices;
      dismantleReduced.innerHTML = `
        <div class="reduced-dismantle-grid">
          <div class="reduced-frame-card">
            <img src="${dismantleSeq.getUrl(firstIdx, currentVariant)}" alt="NOCTIS GT-E fully assembled studio view" loading="lazy">
          </div>
          <div class="reduced-frame-card">
            <img src="${dismantleSeq.getUrl(lastIdx, currentVariant)}" alt="NOCTIS GT-E exploded architecture view" loading="lazy">
          </div>
        </div>
        <div class="reduced-callout-list">
          ${CFG.dismantle.callouts
            .map(
              (c) => `
            <div>
              <div class="callout-label mono">${c.label}</div>
              <p class="callout-text">${c.text}</p>
            </div>`
            )
            .join('')}
        </div>
      `;
    }
  }

  function renderFrameStep(state, seq, canvas, ctx, onDrawn) {
    const rounded = clamp(Math.round(state.current), 0, seq.store.count - 1);
    const nearest = seq.getNearestReady(rounded);

    // If desired frame isn't ready yet, trigger immediate prioritized load
    if (!seq.store.slots[rounded] || (!seq.store.slots[rounded].ready && !seq.store.slots[rounded].loading)) {
      seq.loadFrame(rounded, currentVariant).then(() => {
        state.forceRedraw = true;
      });
    }

    if (!nearest) return;
    if (rounded !== state.lastDrawn || state.forceRedraw || nearest.index !== state.lastDrawnSource) {
      const rect = drawCanvasFrame(canvas, ctx, nearest.img);
      state.lastDrawn = rounded;
      state.lastDrawnSource = nearest.index;
      state.forceRedraw = false;
      if (typeof onDrawn === 'function' && rect) {
        onDrawn(rect);
      }
    }
  }

  let rafRunning = false;

  function tick(now) {
    if (isReducedMotion) {
      rafRunning = false;
      return;
    }

    // 1. Pinned scroll progress -> canvas lerp
    const heroP = getPinnedProgress(heroWrapper);
    animState.hero.target = Math.round(heroP * (heroSeq.store.count - 1));
    animState.hero.current += (animState.hero.target - animState.hero.current) * CFG.motion.canvasLerp;
    if (Math.abs(animState.hero.target - animState.hero.current) < 0.005) {
      animState.hero.current = animState.hero.target;
    }
    renderFrameStep(animState.hero, heroSeq, heroCanvas, heroCtx);
    updateHeroUI(heroP);

    const dismantleP = getPinnedProgress(dismantleWrapper);
    animState.dismantle.target = Math.round(dismantleP * (dismantleSeq.store.count - 1));
    animState.dismantle.current +=
      (animState.dismantle.target - animState.dismantle.current) * CFG.motion.canvasLerp;
    if (Math.abs(animState.dismantle.target - animState.dismantle.current) < 0.005) {
      animState.dismantle.current = animState.dismantle.target;
    }
    renderFrameStep(animState.dismantle, dismantleSeq, dismantleCanvas, dismantleCtx, (rect) => {
      animState.lastDismantleRect = rect;
      layoutDismantleCallouts(rect);
    });
    updateDismantleUI(dismantleP);

    // 2. Statement word-by-word opacity
    updateStatementUI();

    // 3. Headlight cursor lerp
    tickCursor();

    // 4. Film grain 8fps shift
    tickFilmGrain(now);

    requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafRunning || isReducedMotion) return;
    rafRunning = true;
    requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     Resize & Media Query Listeners
  -------------------------------------------------------------------------- */
  function handleResize() {
    const nextVariant = window.innerWidth <= CFG.breakpoints.mobileMaxWidth ? 'mobile' : 'desktop';
    const variantChanged = nextVariant !== currentVariant;
    currentVariant = nextVariant;

    resizeCanvases();
    if (animState.lastDismantleRect) {
      layoutDismantleCallouts(animState.lastDismantleRect);
    }

    if (isReducedMotion) {
      renderReducedMotionFallbacks();
    } else if (variantChanged) {
      // Load initial frames of new variant cleanly and resume background preload
      const curHeroIdx = clamp(Math.round(animState.hero.current), 0, heroSeq.store.count - 1);
      const curDismantleIdx = clamp(Math.round(animState.dismantle.current), 0, dismantleSeq.store.count - 1);
      Promise.all([
        heroSeq.loadFrame(curHeroIdx, currentVariant),
        dismantleSeq.loadFrame(curDismantleIdx, currentVariant),
      ]).then(() => {
        animState.hero.forceRedraw = true;
        animState.dismantle.forceRedraw = true;
      });
      startBackgroundPreload(currentVariant);
    }
  }

  /* --------------------------------------------------------------------------
     Boot
  -------------------------------------------------------------------------- */
  function init() {
    applyConfigCssVars();
    buildHeroChapters();
    buildStatement();
    buildDismantleCallouts();
    buildLineup();
    initReserve();
    initNav();
    initFilmGrain();
    initCursor();
    initObservers();
    resizeCanvases();

    window.addEventListener('resize', handleResize, { passive: true });
    finePointerQuery.addEventListener('change', updateCursorMode);
    reducedMotionQuery.addEventListener('change', () => {
      isReducedMotion = reducedMotionQuery.matches;
      updateCursorMode();
      if (isReducedMotion) {
        renderReducedMotionFallbacks();
      } else {
        resizeCanvases();
        startLoop();
      }
    });

    if (isReducedMotion) {
      renderReducedMotionFallbacks();
      initPreloader();
    } else {
      initPreloader(() => {
        // Draw frame 0 immediately when preloader reveals hero
        const img = heroSeq.getNearestReady(0);
        if (img) drawCanvasFrame(heroCanvas, heroCtx, img.img);
        dismantleSeq.loadFrame(0, currentVariant).then((dImg) => {
          if (dImg) {
            const rect = drawCanvasFrame(dismantleCanvas, dismantleCtx, dImg);
            if (rect) {
              animState.lastDismantleRect = rect;
              layoutDismantleCallouts(rect);
            }
          }
        });
        startLoop();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
