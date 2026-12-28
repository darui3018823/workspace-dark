(() => {
  const CACHE_KEY = 'workspace-dark:settings';
  const root = document.documentElement;
  // Also matches /a/<domain>/spreadsheets/... and /spreadsheets/u/1/...
  const app = location.pathname.match(
    /^\/(?:a\/[^/]+\/)?(spreadsheets|document|presentation|forms|drawings)(?:\/|$)/
  )?.[1];
  if (!app) return;

  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  let settings = wsdNormalize(readCache());

  // chrome.storage is async, so a copy in localStorage avoids a flash on load.
  function readCache() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY));
    } catch {
      return null;
    }
  }

  function update(next) {
    settings = wsdNormalize(next);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
    } catch {
      // Storage may be blocked; only the flash prevention is lost.
    }
    apply();
  }

  function apply() {
    const wanted = settings.mode === 'on' || (settings.mode === 'system' && systemDark.matches);
    // Slideshows and other fullscreen content keep their original colors.
    const on = wanted && settings.apps[app] && !document.fullscreenElement;
    root.classList.toggle('wsd-on', on);
    root.classList.toggle('wsd-keep-slides', on && app === 'presentation' && settings.keepSlides);
  }

  // Filters are built node by node because Docs enforces Trusted Types.
  function el(name, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  }

  const arithmetic = (in1, in2, k2, k3, k4, result) =>
    el('feComposite', { in: in1, in2, operator: 'arithmetic', k1: 0, k2, k3, k4, result });

  // Flips HSL lightness: x' = x + 1 - max(r,g,b) - min(r,g,b).
  // Unlike invert() + hue-rotate(), this never clips, so applying it twice
  // gives back the original color. Split so every step stays within 0..1:
  //   hi = 1 - min, lo = 1 - max, x' = (x + hi - 1) + lo
  function flipLightness() {
    const channel = (index, result) => {
      const row = [0, 0, 0, 0, 1];
      row[index] = -1;
      return el('feColorMatrix', {
        in: 'SourceGraphic',
        values: [...row, ...row, ...row, 0, 0, 0, 1, 0].join(' '),
        result,
      });
    };
    const blend = (a, b, mode, result) => el('feBlend', { in: a, in2: b, mode, result });
    return [
      channel(0, 'r'),
      channel(1, 'g'),
      channel(2, 'b'),
      blend('r', 'g', 'darken', 'rgLo'),
      blend('rgLo', 'b', 'darken', 'lo'),
      blend('r', 'g', 'lighten', 'rgHi'),
      blend('rgHi', 'b', 'lighten', 'hi'),
      arithmetic('SourceGraphic', 'hi', 1, 1, -1, 'offset'),
      arithmetic('offset', 'lo', 1, 1, 0, 'flipped'),
    ];
  }

  function installFilters() {
    if (document.getElementById('wsd-filters')) return;
    const box = { x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' };
    root.append(
      el(
        'svg',
        { id: 'wsd-filters', width: 0, height: 0, 'aria-hidden': 'true' },
        el(
          'filter',
          { id: 'wsd-page', ...box },
          ...flipLightness(),
          // Pure blue is unreadable on dark, so lift bluish colors a little.
          el('feColorMatrix', {
            in: 'flipped',
            values: '-.15 -.15 .3 0 0  -.15 -.15 .3 0 0  0 0 0 0 0  0 0 0 1 0',
            result: 'lift',
          }),
          // Compress to #1a1a1a..#ebebeb rather than pure black and white.
          arithmetic('flipped', 'lift', 0.82, 1, 0.1, 'out')
        ),
        el(
          'filter',
          { id: 'wsd-image', ...box },
          ...flipLightness(),
          el('feComposite', { in: 'flipped', in2: 'SourceGraphic', operator: 'in' })
        )
      )
    );
  }

  installFilters();
  apply();

  chrome.storage.local.get('settings').then(({ settings: stored }) => update(stored));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) update(changes.settings.newValue);
  });
  systemDark.addEventListener('change', apply);
  document.addEventListener('fullscreenchange', apply);
})();
