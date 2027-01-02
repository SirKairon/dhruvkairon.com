(function () {
  'use strict';

  const VALID_VIEWS = ['home', 'about', 'experiences', 'projects', 'contact'];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Live Edmonton Clock ---------- */
  const clockEl = document.getElementById('local-clock');
  const timeFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Edmonton',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short'
  });

  function updateClock() {
    if (!clockEl) return;
    clockEl.textContent = timeFmt.format(new Date()).replace(',', '');
  }
  updateClock();
  setInterval(updateClock, 15000);

  /* ---------- 2. Light / Dark Theme Toggle (Light default) ---------- */
  const themeBtn = document.getElementById('theme-toggle');
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0A0A0B' : '#F9F8F5');
    }
    if (persist) {
      try { localStorage.setItem('dk-theme', theme); } catch (e) {}
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', toggleTheme);
  }

  /* ---------- 3. Spatial View Routing ---------- */
  const views = {};
  VALID_VIEWS.forEach(function (name) {
    const el = document.querySelector('[data-view="' + name + '"]');
    if (el) views[name] = el;
  });

  const dockItems = document.querySelectorAll('.dock-item[data-target]');
  const brandBtn = document.getElementById('brand-btn');
  let activeView = 'home';

  function navigate(target, pushHash) {
    if (!views[target]) target = 'home';
    if (target === activeView && !views[target].hidden) return;

    const prev = views[activeView];
    const next = views[target];

    if (prev && prev !== next) {
      prev.classList.remove('is-active');
      prev.hidden = true;
    }

    next.hidden = false;
    // Trigger reflow so entrance transition & stagger animations replay cleanly
    void next.offsetWidth;
    next.classList.add('is-active');

    activeView = target;
    document.body.classList.toggle('is-inner', target !== 'home');
    window.scrollTo({ top: 0, behavior: 'instant' });

    dockItems.forEach(function (item) {
      item.classList.toggle('is-active', item.getAttribute('data-target') === target);
    });

    if (pushHash) {
      const nextHash = target === 'home' ? '' : '#' + target;
      if (window.location.hash !== nextHash) {
        history.pushState({ view: target }, '', nextHash || window.location.pathname);
      }
    }
  }

  // Click handlers for desk artifacts & dock items
  document.querySelectorAll('[data-target]').forEach(function (el) {
    el.addEventListener('click', function () {
      navigate(el.getAttribute('data-target'), true);
    });
  });

  if (brandBtn) {
    brandBtn.addEventListener('click', function () {
      navigate('home', true);
    });
  }

  // Sync with browser hash / Back & Forward
  function syncFromHash() {
    const raw = (window.location.hash || '').replace('#', '').toLowerCase();
    const target = VALID_VIEWS.includes(raw) ? raw : 'home';
    navigate(target, false);
  }
  window.addEventListener('hashchange', syncFromHash);
  window.addEventListener('popstate', syncFromHash);
  syncFromHash();

  // Keyboard shortcuts: 1-4 jump to artifacts, Esc returns home, T toggles theme
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea') return;

    if (e.key === 'Escape' && activeView !== 'home') {
      navigate('home', true);
    } else if (e.key === '1') {
      navigate('about', true);
    } else if (e.key === '2') {
      navigate('experiences', true);
    } else if (e.key === '3') {
      navigate('projects', true);
    } else if (e.key === '4') {
      navigate('contact', true);
    } else if (e.key === 't' || e.key === 'T') {
      toggleTheme();
    }
  });

  /* ---------- 4. Tactile 3D Micro-Tilt on Desk Artifacts ---------- */
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (hasFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('.artifact-slot').forEach(function (slot) {
      const obj = slot.querySelector('[data-tilt]');
      if (!obj) return;
      const baseRotate = obj.classList.contains('obj-polaroid') ? -3 : 0;

      slot.addEventListener('pointermove', function (e) {
        const rect = obj.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 9;
        const ry = (px - 0.5) * 9;

        obj.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        obj.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        obj.style.transform =
          'translateY(-7px) rotate(' + (baseRotate * 0.25) + 'deg) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      });

      slot.addEventListener('pointerleave', function () {
        obj.style.transform = baseRotate ? 'rotate(' + baseRotate + 'deg)' : '';
      });
    });
  }

  /* ---------- 5. Clickable Polaroid Stack in About ---------- */
  const PHOTOS = [
    { src: 'assets/img/photos/panama.jpg', caption: 'edmonton -> everywhere', pos: 'center 18%' },
    { src: 'assets/img/photos/google-sf.jpg', caption: "summer '26, sf", pos: 'center 28%' },
    { src: 'assets/img/photos/coast.jpg', caption: 'touching grass', pos: 'center 32%' },
    { src: 'assets/img/photos/basilica.jpg', caption: 'somewhere warmer', pos: 'center 24%' }
  ];

  const deckEl = document.getElementById('photo-deck');
  const deckHint = document.getElementById('deck-hint');
  let deckOrder = PHOTOS.map(function (_, i) { return i; });
  let isShuffling = false;

  const STACK_STYLES = [
    { transform: 'rotate(-2.2deg) translate(0px, 0px)', z: 4, opacity: 1 },
    { transform: 'rotate(2.8deg) translate(5px, 3px) scale(0.97)', z: 3, opacity: 0.94 },
    { transform: 'rotate(-4.5deg) translate(-4px, 6px) scale(0.94)', z: 2, opacity: 0.85 },
    { transform: 'rotate(5deg) translate(6px, 8px) scale(0.91)', z: 1, opacity: 0.72 }
  ];

  const deckCards = [];

  function mountDeck() {
    if (!deckEl) return;
    deckEl.innerHTML = '';
    PHOTOS.forEach(function (p, idx) {
      const card = document.createElement('div');
      card.className = 'deck-card';

      const frame = document.createElement('div');
      frame.className = 'deck-card-img';
      const img = document.createElement('img');
      img.src = p.src;
      img.alt = p.caption;
      img.style.objectPosition = p.pos;
      img.decoding = 'async';
      frame.appendChild(img);

      const cap = document.createElement('span');
      cap.className = 'deck-card-cap';
      cap.textContent = p.caption;

      card.appendChild(frame);
      card.appendChild(cap);
      deckEl.appendChild(card);
      deckCards[idx] = card;
    });
    updateDeckPositions();
  }

  function updateDeckPositions() {
    deckOrder.forEach(function (photoIdx, pos) {
      const card = deckCards[photoIdx];
      if (!card) return;
      const st = STACK_STYLES[pos] || STACK_STYLES[3];
      card.setAttribute('data-pos', String(pos));
      card.style.transform = st.transform;
      card.style.zIndex = String(st.z);
      card.style.opacity = String(st.opacity);
      card.classList.remove('is-shuffling');
    });

    if (deckHint) {
      deckHint.textContent = 'click photo \u00b7 ' + (deckOrder[0] + 1) + ' / ' + PHOTOS.length;
    }
  }

  if (deckEl) {
    mountDeck();
    deckEl.addEventListener('click', function () {
      if (isShuffling) return;
      isShuffling = true;
      const topCard = deckCards[deckOrder[0]];
      if (topCard && !prefersReducedMotion) {
        topCard.classList.add('is-shuffling');
        setTimeout(function () {
          deckOrder.push(deckOrder.shift());
          updateDeckPositions();
          isShuffling = false;
        }, 260);
      } else {
        deckOrder.push(deckOrder.shift());
        updateDeckPositions();
        isShuffling = false;
      }
    });
  }

  /* ---------- 6. Quiet Accordion for Experiences ---------- */
  document.querySelectorAll('[data-accordion-list]').forEach(function (list) {
    const items = list.querySelectorAll('.quiet-item');
    items.forEach(function (item) {
      const btn = item.querySelector('.quiet-row');
      if (!btn) return;
      btn.addEventListener('click', function () {
        const wasOpen = item.classList.contains('is-open');
        items.forEach(function (other) {
          other.classList.remove('is-open');
          const ob = other.querySelector('.quiet-row');
          if (ob) ob.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          item.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  });

  /* ---------- 7. One-Click Email Copy ---------- */
  const copyRow = document.getElementById('copy-email-row');
  const copyBadge = document.getElementById('copy-badge');
  let copyTimer = null;

  if (copyRow && copyBadge) {
    copyRow.addEventListener('click', function () {
      const email = copyRow.getAttribute('data-email') || 'dhruvkairon@gmail.com';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(function () {});
      }
      copyBadge.textContent = 'Copied \u2713';
      copyBadge.classList.add('is-copied');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () {
        copyBadge.textContent = 'Copy';
        copyBadge.classList.remove('is-copied');
      }, 1800);
    });
  }
})();