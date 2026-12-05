// Apply the saved appearance before the workspace renders.
(() => {
  let saved;
  try { saved = localStorage.getItem('idpest-appearance'); } catch {}
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark'
    ? saved
    : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
})();
