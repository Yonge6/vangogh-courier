(() => {
  window.swirlstarNativeApp = true;

  const sides = ['top', 'right', 'bottom', 'left'];
  let safeInsets = [0, 0, 0, 0];
  let layoutWidth = innerWidth;
  let layoutHeight = innerHeight;
  let viewportFrame = 0;

  function fitHUD() {
    const safeWidth = layoutWidth - safeInsets[1] - safeInsets[3];
    document.documentElement?.toggleAttribute('data-game-compact-hud', safeWidth < 860);
  }

  // Release held controls when a display transition moves their hit regions.
  // The game's existing blur handler also recenters the joystick.
  function readViewport() {
    if (layoutWidth === innerWidth && layoutHeight === innerHeight) return;
    layoutWidth = innerWidth;
    layoutHeight = innerHeight;
    fitHUD();
    window.dispatchEvent(new Event('blur'));
  }

  function checkViewport() {
    if (viewportFrame) return;
    viewportFrame = requestAnimationFrame(() => {
      viewportFrame = 0;
      if (layoutWidth !== innerWidth || layoutHeight !== innerHeight) {
        window.dispatchEvent(new Event('resize'));
      }
    });
  }

  function applySafeInsets() {
    const root = document.documentElement;
    if (!root) return;
    sides.forEach((side, index) => {
      root.style.setProperty('--safe-' + side[0], `max(env(safe-area-inset-${side}, 0px), ${safeInsets[index]}px)`);
    });
    fitHUD();
  }

  window.addEventListener('resize', readViewport);
  window.visualViewport?.addEventListener('resize', checkViewport);
  window.setGameViewportInsets = insets => {
    if (safeInsets.some((value, index) => value !== insets[index])) {
      safeInsets = insets;
      applySafeInsets();
      window.dispatchEvent(new Event('blur'));
    }
    checkViewport();
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('joyZone')) return;
    const controls = document.createElement('style');
    controls.textContent = `
      #joyZone { left: var(--safe-l); bottom: var(--safe-b); }
      #pay .pay-card { max-width: 100%; }
      [data-game-compact-hud] #hud {
        padding-left: calc(14px + var(--safe-l));
        padding-right: calc(14px + var(--safe-r));
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-areas: "summary stats" "summary guide";
        gap: 8px;
      }
      [data-game-compact-hud] .hud-left { grid-area: summary; max-width: min(22vw, 140px); }
      [data-game-compact-hud] .hud-right { grid-area: stats; flex-wrap: wrap; gap: 8px 12px; }
      [data-game-compact-hud] .hud-mid { grid-area: guide; min-width: 0; align-items: flex-end; }
      [data-game-compact-hud] .goal-line { max-width: 100%; white-space: normal; text-align: right; }
    `;
    document.head.append(controls);
    applySafeInsets();
  }, { once: true });

  const readHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
  const readState = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState').get;
  let sceneHidden = false;
  let reportedHidden = readHidden.call(document);
  const hidden = () => sceneHidden || readHidden.call(document);

  Object.defineProperties(document, {
    hidden: { get: hidden },
    visibilityState: { get: () => sceneHidden ? 'hidden' : readState.call(document) }
  });

  // Scene events arrive early enough to pause gameplay before WebKit is suspended.
  // Ignore the duplicate if WebKit reports the same effective visibility afterward.
  document.addEventListener('visibilitychange', event => {
    const value = hidden();
    if (event.isTrusted && value === reportedHidden) {
      event.stopImmediatePropagation();
    }
    reportedHidden = value;
  }, true);

  window.setGameSceneHidden = value => {
    sceneHidden = value;
    if (hidden() !== reportedHidden) document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  };

  const ready = window.webkit?.messageHandlers?.gameReady;
  if (ready) document.addEventListener('DOMContentLoaded', () => {
    const loading = document.getElementById('loading');
    const fatal = document.getElementById('fatal');
    const check = () => {
      if (!loading || loading.classList.contains('hidden') || (fatal && !fatal.classList.contains('hidden'))) {
        observer.disconnect();
        requestAnimationFrame(() => ready.postMessage(true));
      }
    };
    const observer = new MutationObserver(check);
    if (loading) observer.observe(loading, { attributes: true, subtree: true, attributeFilter: ['class'] });
    check();
  }, { once: true });

  if (window.top !== window || !window.webkit?.messageHandlers?.shareChallenge) return;
  const bridge = window.webkit.messageHandlers.shareChallenge;
  const isShareImage = file => file.type === 'image/jpeg' || file.type === 'image/png';
  Object.defineProperty(navigator, 'canShare', {
    value: ({ files } = {}) => !files?.length || files.every(isShareImage)
  });
  Object.defineProperty(navigator, 'share', {
    value: async ({ text, url, files } = {}) => {
      const challenge = new URL(url);
      const code = challenge.searchParams.get('c');
      if (!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(code || '')) throw new TypeError('Invalid challenge');
      let image;
      if (files?.[0] && isShareImage(files[0])) {
        image = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => resolve(undefined);
          reader.readAsDataURL(files[0]);
        });
      }
      const payload = { text, code };
      if (image) payload.image = image;
      bridge.postMessage(payload);
    }
  });
})();
