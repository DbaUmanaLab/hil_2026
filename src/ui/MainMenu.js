// Scelta della modalità di gioco (schermata iniziale, #title-splash-screen), nello stile delle schermate dell'amichevole.
//
//   MainMenu.open(elemento, { onMode(id), onMusic, onCredits, onOptions, musicOn(), saves(), settings() });
//       saves: { competition, manager } = { name, progress } | null;   settings: { level, pace }
//   MainMenu.refresh()   testi, salvataggi, impostazioni e icona della musica (ritorno al menu, cambio di lingua)
// Una sola pressione avvia la modalità: il passaggio del mouse o le frecce mostrano foto e dettagli.
// Usa TEAM_DATA, ARENA_CATALOG, HIL_PLAYER_STAGE.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const photo = f => (window.HIL_MENU_PHOTO ? window.HIL_MENU_PHOTO(f) : f);
    const GO = '<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
    const ICON = {
        music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>', mute: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M3 3l18 18"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'
    };
    const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    // pos: punto della foto da tenere in vista; colors: fari a sinistra
    const MODES = [
        { id: 'play', kind: 'Partita', title: 'Amichevole', sub: 'Scegli squadre, maglie e palazzetto', text: 'Componi la partita che vuoi: le due squadre, le maglie, il palazzetto, di giorno o di sera.', img: 'assets/tiles/tile_1.jpg', pos: '34% 40%', colors: ['#1450c8', '#0a1f5c'] },
        { id: 'quick', kind: 'Partita', title: 'Partita rapida', sub: 'Scendi in pista subito', text: 'Squadre, maglie e palazzetto li sceglie il gioco, ogni volta diversi. Tu pensi solo a giocare.', img: 'assets/backgrounds/roster_screen_2.jpg', pos: '30% 30%', colors: ['#c8202e', '#14235a'] },
        { id: 'competition', kind: 'Torneo', title: 'Competizione', sub: 'Campionato e coppe', text: 'Una stagione intera con la tua squadra: giornate, classifica, play‑off e finali.', img: 'assets/tiles/tile_4.png', pos: '46% 30%', colors: ['#12924a', '#c8a227'] },
        { id: 'manager', kind: 'Carriera', title: 'Hockey Manager', sub: 'Guida il tuo club dalla panchina', text: 'Il club è nelle tue mani: le decisioni sono tue, partita dopo partita.', img: 'assets/tiles/tile_6.jpg', pos: '50% 22%', colors: ['#2a4a86', '#c8a227'] }
    ];
    let me = null;
    function facts(m, saves) {
        const big = (n, l) => `<div class="hm-num"><b>${n}</b><span>${esc(tr(l))}</span></div>`;
        const chips = l => `<ul class="hm-list">${l.map(c => `<li>${esc(tr(c))}</li>`).join('')}</ul>`;
        const save = saves[m.id];
        if (save) return `<div class="hm-save"><small>${esc(tr('Ultimo salvataggio'))}</small><b translate="no">${esc(save.name)}</b><span>${esc(save.progress)}</span></div>`;
        if (m.id === 'play') return `<div class="hm-nums">${big(TEAM_DATA.ids.length, 'squadre')}${big(TEAM_DATA.leagues.length, 'leghe')}${big(Object.keys(ARENA_CATALOG).length, 'palazzetti')}</div>`;
        if (m.id === 'competition') return chips(['Serie A', 'Serie B', 'Ligue Élite', 'Liga Élite', 'Coppa Italia', 'European League']);
        if (m.id === 'manager') return chips(['Rosa', 'Mercato', 'Sponsor', 'Infermeria', 'Finanze']);
        const s = me.opts.settings();
        return `<dl class="hm-set"><div><dt>${esc(tr('Livello della squadra avversaria'))}</dt><dd>${esc(tr(s.level))}</dd></div><div><dt>${esc(tr('Ritmo di gioco'))}</dt><dd>${esc(tr(s.pace))}</dd></div></dl>`;
    }
    function fill() {
        if (!me) return;
        const m = MODES.find(q => q.id === me.id);
        me.el.querySelector('.hm-panel').innerHTML = `<div class="mx-title"><span class="ap-use">${esc(tr(m.kind))}</span><h2>${esc(tr(m.title))}</h2><p>${esc(tr(m.text))}</p></div><div class="hm-facts">${facts(m, me.saves)}</div>`;
        me.el.classList.remove('is-swap');
    }
    function select(id, first) {
        if (!me || (me.id === id && !first)) return;
        me.id = id;
        const { el } = me, P = me.pal[id];
        el.querySelectorAll('[data-splash-action]').forEach(b => b.classList.toggle('is-go', b.dataset.splashAction === id));
        el.querySelectorAll('[data-hm-photo], [data-hm-bg]').forEach(b => b.classList.toggle('is-on', (b.dataset.hmPhoto || b.dataset.hmBg) === id));
        el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
        clearTimeout(me.t);
        if (first) fill(); else { el.classList.add('is-swap'); me.t = setTimeout(fill, 140); }
    }
    function refresh() {
        if (!me) return;
        const { el, opts } = me;
        me.saves = opts.saves ? opts.saves() : {};
        el.querySelectorAll('.hm-btn').forEach(b => { const t = tr(b.dataset.label); b.setAttribute('aria-label', t); b.querySelector('span').textContent = t; });
        el.querySelector('[data-hm-music] svg').outerHTML = svg(opts.musicOn() ? 'music' : 'mute');
        MODES.forEach(m => {
            const b = el.querySelector(`[data-splash-action="${m.id}"]`), save = me.saves[m.id];
            b.querySelector('small').textContent = tr(m.kind);
            b.querySelector('b').textContent = tr(m.title);
            b.querySelector('span').textContent = save ? save.progress : tr(m.sub);
        });
        clearTimeout(me.t); fill();
    }
    function open(el, opts) {
        me = { el, opts, saves: {}, pal: {}, id: MODES[0].id };
        el.classList.add('mx-screen', 'hm-screen');
        const head = (name, ic, label) => `<button type="button" class="hm-btn" id="splash-${name}-btn" data-hm-${name} data-label="${label}">${svg(ic)}<span></span></button>`;
        el.innerHTML = `<div class="ap-live">${MODES.map(m => `<div data-hm-photo="${m.id}" style="background-image:url('${photo(m.img)}');background-position:${m.pos}"></div>`).join('')}</div>
            ${MODES.map(m => `<canvas class="mx-bg" data-hm-bg="${m.id}"></canvas>`).join('')}<div class="ap-shade"></div><div class="mx-grain"></div>
            <header class="hm-head"><span class="hm-logo"><img src="${photo('assets/logos/game extended.png')}" alt="HIL 2026 - Hockey in line"></span>
                <nav class="hm-nav">${head('music', 'music', 'Musica')}${head('credits', 'info', 'Crediti')}${head('options', 'gear', 'Opzioni')}</nav></header>
            <section class="mx-panel hm-panel" aria-live="polite"></section>
            <footer class="mx-tiles hm-tiles">${MODES.map(m => `<button type="button" class="mx-tile" data-splash-action="${m.id}"><i class="hm-ph" style="background-image:url('${photo(m.img)}');background-position:${m.pos}"></i><small></small><b></b><span></span>${GO}</button>`).join('')}</footer>
            <p class="hm-foot">The unofficial hockey in line game</p>`;
        MODES.forEach(m => { me.pal[m.id] = window.HIL_PLAYER_STAGE.palette(...m.colors); });
        el.querySelectorAll('[data-splash-action]').forEach(b => {
            const id = b.dataset.splashAction;
            b.onpointerenter = e => {
                if (e.pointerType !== 'mouse') return;
                select(id);
                // il fuoco segue il mouse: Invio avvia sempre la modalità evidenziata
                const a = document.activeElement;
                if (a && a !== b && a.matches('[data-splash-action]')) b.focus({ preventScroll: true });
            };
            b.onfocus = () => select(id);
            b.onclick = () => opts.onMode(id);
        });
        const $ = s => el.querySelector(s), mine = me;
        $('[data-hm-music]').onclick = () => { opts.onMusic(); refresh(); };
        $('[data-hm-credits]').onclick = () => opts.onCredits();
        $('[data-hm-options]').onclick = () => opts.onOptions();
        select(me.id, true); refresh();
        // i fari si disegnano una volta sola, uno alla volta: prima quello in vista
        MODES.forEach((m, i) => setTimeout(() => { if (me === mine) window.HIL_PLAYER_STAGE.paint($(`[data-hm-bg="${m.id}"]`), me.pal[m.id]); }, i * 200));
    }
    window.MainMenu = { open, refresh, select: id => select(id), MODES };
})();
