importScripts('settings.js');

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-dark') return;
  const settings = wsdNormalize((await chrome.storage.local.get('settings')).settings);
  settings.mode = settings.mode === 'off' ? 'on' : 'off';
  await chrome.storage.local.set({ settings });
});
