// Aplica el tema antes de pintar para evitar el destello blanco de noche.
// Va en archivo aparte (no en línea) para que la política CSP no necesite 'unsafe-inline' en scripts.
try {
  var p = localStorage.getItem('ob-theme');
  var d = p === 'dark' || (p !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
} catch (e) {}
