// Shared by the content script, popup and service worker.
globalThis.WSD_DEFAULTS = {
  mode: 'on', // 'on' | 'off' | 'system'
  keepSlides: true, // show slide contents in their original colors
  apps: { spreadsheets: true, document: true, presentation: true, forms: true, drawings: true },
};

globalThis.wsdNormalize = (stored) => ({
  ...WSD_DEFAULTS,
  ...stored,
  apps: { ...WSD_DEFAULTS.apps, ...stored?.apps },
});
