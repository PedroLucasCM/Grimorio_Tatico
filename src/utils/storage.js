const STORAGE_KEY = 'grimorio_tatico_ecos_de_gaia_data';
const STORAGE_FEED_KEY = 'grimorio_tatico_feed_events';
let appSaveTimer = null;
let feedSaveTimer = null;

export function loadStoredData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error('Erro ao ler LocalStorage:', err);
  }
  return null;
}

export function saveStoredData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Erro ao salvar no LocalStorage:', err);
  }
}

export function loadStoredFeed() {
  try {
    const raw = localStorage.getItem(STORAGE_FEED_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error('Erro ao ler feed do LocalStorage:', err);
  }
  return [];
}

export function saveStoredFeed(events) {
  try {
    const capped = events.slice(0, 80);
    localStorage.setItem(STORAGE_FEED_KEY, JSON.stringify(capped));
  } catch (err) {
    console.error('Erro ao salvar feed no LocalStorage:', err);
  }
}

export function saveStoredDataDebounced(data, delay = 250) {
  if (appSaveTimer) window.clearTimeout(appSaveTimer);
  appSaveTimer = window.setTimeout(() => saveStoredData(data), delay);
}

export function saveStoredFeedDebounced(events, delay = 250) {
  if (feedSaveTimer) window.clearTimeout(feedSaveTimer);
  feedSaveTimer = window.setTimeout(() => saveStoredFeed(events), delay);
}
