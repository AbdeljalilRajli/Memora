// Applies the saved theme before React loads, so the page does not flash the wrong colours.
(function () {
  try {
    var mode = localStorage.getItem('memora.theme') || 'system';
    var dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.add(dark ? 'theme-dark' : 'theme-light');
  } catch (e) {
    /* ignore */
  }
})();
