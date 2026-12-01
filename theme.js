(() => {
  const key = 'blueicons-theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try {
    preference = localStorage.getItem(key);
  } catch {
    // The switch also works when browser storage is unavailable.
  }

  function applyTheme() {
    const theme = ['dark', 'light'].includes(preference) ? preference : system.matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#111923' : '#ffffff';
    const toggle = document.getElementById('dark-mode');
    if (toggle) toggle.checked = theme === 'dark';
  }

  applyTheme();
  system.addEventListener('change', applyTheme);
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('dark-mode');
    applyTheme();
    toggle.onchange = () => {
      preference = toggle.checked ? 'dark' : 'light';
      applyTheme();
      try {
        localStorage.setItem(key, preference);
      } catch {
        // Keep the selection for the current visit.
      }
    };
  });
})();
