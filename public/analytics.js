/* Statistiche facoltative: invia soltanto tool e formato, mai parametri o nomi dei file. */
(() => {
  const current = document.currentScript;
  if (!current || location.hostname !== 'betta-design-lab.github.io') return;

  const tools = new Set(['bubble','image-svg','coaster','christmas','keychain','keycap','box','vase','desk-organizer','lamp','thermoform','stamp','city-map']);
  const tool = location.pathname.split('/').filter(Boolean).reverse().find(part => tools.has(part));

  const pending = [];
  const flush = () => {
    if (typeof window.umami?.track !== 'function') return;
    while (pending.length) {
      const [name, data] = pending.shift();
      window.umami.track(name, data);
    }
  };
  const track = (name, data = {}) => {
    if (typeof window.umami?.track === 'function') window.umami.track(name, {tool, ...data});
    else if (pending.length < 50) pending.push([name, {tool, ...data}]);
  };

  if (tool) {
    // Il helper condiviso avvia il download con un click su un link temporaneo.
    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target.closest('a[download]') : null;
      if (!target) return;
      const filename = target.getAttribute('download') || '';
      const extension = filename.split('.').pop()?.toLowerCase() || 'other';
      const formats = new Set(['stl','3mf','zip','json','svg','pdf']);
      track('download_started', {format: formats.has(extension) ? extension : 'other'});
    }, true);

    // Segna l’avvio di un progetto alla prima modifica di un controllo del generatore.
    let designSent = false;
    const markDesign = event => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest('.bdl-panel')) return;
      if (event.type === 'click') {
        const button = target.closest('button');
        if (!button) return;
        const label = (button.getAttribute('aria-label') || button.title || button.textContent || '').trim();
        if (/^(salva|scarica|download|copia|usa in un generatore|apri|importa|tema|la tua stampante|continua senza scegliere|usa questa stampante)/i.test(label)) return;
      } else {
        const control = target.closest('input,select,textarea,[contenteditable="true"]');
        if (!control) return;
        if (event.type === 'input' && control instanceof HTMLInputElement && control.type === 'file') return;
      }
      if (designSent) return;
      designSent = true;
      track('design_started');
    };
    document.addEventListener('input', markDesign, true);
    document.addEventListener('change', markDesign, true);
    document.addEventListener('click', markDesign, true);
  }

  (async () => {
    try {
      const response = await fetch(new URL('analytics-config.json', current.src), {cache: 'no-store'});
      if (!response.ok) return;
      const config = await response.json();
      if (config.enabled !== true || config.hostname !== location.hostname ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(config.websiteId)) return;
      const existing = document.querySelector('script[data-website-id]');
      if (existing) {
        if (typeof window.umami?.track === 'function') flush();
        else existing.addEventListener('load', flush, {once: true});
        return;
      }
      const tracker = document.createElement('script');
      tracker.src = 'https://cloud.umami.is/script.js';
      tracker.async = true;
      tracker.setAttribute('data-website-id', config.websiteId);
      tracker.addEventListener('load', flush, {once: true});
      tracker.addEventListener('error', () => { pending.length = 0; }, {once: true});
      document.head.appendChild(tracker);
    } catch {
      // Se il contatore non è disponibile, i generatori continuano a funzionare.
    }
  })();
})();
