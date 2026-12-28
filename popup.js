const form = document.querySelector('form');

chrome.storage.local.get('settings').then(({ settings: stored }) => {
  const settings = wsdNormalize(stored);
  form.elements.mode.value = settings.mode;
  form.elements.keepSlides.checked = settings.keepSlides;
  for (const box of form.querySelectorAll('[data-app]')) box.checked = settings.apps[box.dataset.app];
});

form.addEventListener('change', () => {
  const apps = {};
  for (const box of form.querySelectorAll('[data-app]')) apps[box.dataset.app] = box.checked;
  chrome.storage.local.set({
    settings: { mode: form.elements.mode.value, keepSlides: form.elements.keepSlides.checked, apps },
  });
});
