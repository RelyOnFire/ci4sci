// Run synchronously before paint, including on the static error page.
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  try {
    if (localStorage.getItem('ci4sci.theme') === 'dark') root.dataset.theme = 'dark';
  } catch { /* Storage is optional. */ }

  document.addEventListener('DOMContentLoaded', () => {
    const theme = document.querySelector('#theme');
    const sync = () => theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
    sync();
    theme.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      sync();
      try { localStorage.setItem('ci4sci.theme', root.dataset.theme); } catch {}
    });

    const menu = document.querySelector('#menu');
    const nav = document.querySelector('#navigation');
    const setMenu = open => {
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    };
    menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menu.focus();
      }
    });
    for (const event of ['click', 'focusin']) {
      document.addEventListener(event, e => {
        if (!menu.contains(e.target) && !nav.contains(e.target)) setMenu(false);
      });
    }
    nav.addEventListener('click', () => setMenu(false));

    document.querySelectorAll('[data-copy]').forEach(button => {
      const code = button.closest('figure')?.querySelector('pre code');
      const url = button.parentElement.querySelector('input[readonly]');
      const status = button.querySelector('[role="status"]');
      const initial = status.textContent;
      let reset;
      button.addEventListener('click', async () => {
        clearTimeout(reset);
        if (url) url.hidden = true;
        try {
          await navigator.clipboard.writeText(url ? url.value : code.textContent.trimEnd());
          status.textContent = 'Copied';
        } catch {
          if (url) {
            url.hidden = false;
            url.focus();
            url.select();
          } else {
            const range = document.createRange();
            range.selectNodeContents(code);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
          status.textContent = 'Selected · Ctrl/Cmd+C';
        }
        reset = setTimeout(() => { status.textContent = initial; }, 3000);
      });
    });
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  const expand = document.querySelector('#expand');
  if (!expand) return;
  const layers = [...document.querySelectorAll('#layers details')];
  const full = () => layers.every(layer => layer.open);
  const update = () => {
    expand.querySelector('span').textContent = full() ? 'Collapse all' : 'Expand all';
    expand.toggleAttribute('data-full', full());
  };
  layers.forEach(layer => layer.addEventListener('toggle', update));
  expand.addEventListener('click', () => {
    const next = !full();
    layers.forEach(layer => { layer.open = next; });
    update();
  });
  update();
});
