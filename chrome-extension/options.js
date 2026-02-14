const CONFIG_KEY = 'jobbridge_config';
const DEFAULT_API_BASE = 'http://localhost:8080';

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.sync.get([CONFIG_KEY], (data) => {
    const config = data[CONFIG_KEY] || {};
    document.getElementById('api-base').value = config.apiBase || DEFAULT_API_BASE;
    document.getElementById('location').value = config.location || '';
  });

  document.getElementById('save').addEventListener('click', () => {
    const apiBase = document.getElementById('api-base').value.trim() || DEFAULT_API_BASE;
    const location = document.getElementById('location').value.trim();
    chrome.storage.sync.set({
      [CONFIG_KEY]: { apiBase, location }
    }, () => {
      document.getElementById('status').textContent = 'Saved.';
      setTimeout(() => { document.getElementById('status').textContent = ''; }, 2000);
    });
  });
});
