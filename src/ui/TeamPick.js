// --- src/ui/TeamPick.js ---
// Scelta delle squadre (passo 1 dell'amichevole), nello stile della presentazione della partita (src/ui/MatchIntro.js).
//
//   TeamPick.open({ side, onTeam(side, clubId), onLeague(side, lega | 'TUTTE'), onUser(side), onSwap, onBack, onNext });  TeamPick.close();
// Usa matchConfig, CLUB_ROSTERS, CLUB_RATINGS, ROSTER_THEMES, TEAM_DATA, ARENA_CATALOG, HOME_CLUB_ARENAS, getUserTeam, getClubLogoSVG, HIL_FLAGS.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>', swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
        pad: '<path d="M7.5 7h9a5 5 0 0 1 4.9 6l-.8 3.6a2.4 2.4 0 0 1-4.3.9L14.8 15H9.2l-1.5 2.5a2.4 2.4 0 0 1-4.3-.9L2.6 13a5 5 0 0 1 4.9-6zM8 9.5v3M6.5 11h3"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    const flag = c => (window.HIL_FLAGS ? window.HIL_FLAGS.html(c) : '');

    const idOf = side => matchConfig[side + 'Club'], clubOf = side => CLUB_ROSTERS[idOf(side)], other = side => (side === 'home' ? 'guest' : 'home');
    const nameOf = c => c.shortName || c.name;
    const leagueOf = side => matchConfig[side + 'LeagueFilter'] || 'TUTTE';
    const clubsIn = l => (l === 'TUTTE' ? TEAM_DATA.ids : TEAM_DATA.ids.filter(id => CLUB_ROSTERS[id].league === l));
    const paletteOf = id => { const th = ROSTER_THEMES[id] || { primary: '#1e293b', secondary: '#0b1020' }; return window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary); };

    let current = null;
    const $ = s => current.el.querySelector(s);
    // elenco delle leghe e, sotto, gli stemmi di quella scelta. La lega filtra soltanto: la squadra cambia quando se ne tocca una
    function fillGrid() {
        const { side } = current, on = leagueOf(side), list = clubsIn(on);
        $('.tp-leagues').innerHTML = ['TUTTE'].concat(TEAM_DATA.leagues.map(l => l.id)).map(id => {
            const L = TEAM_DATA.leagueOf(id), all = id === 'TUTTE';
            return `<button type="button" class="tp-lg${id === on ? ' is-on' : ''}" data-tp-league="${esc(id)}" aria-pressed="${id === on}">${all || id === 'NAZIONALI' ? '' : flag(L.country)}${esc(all ? tr('Tutte') : tr(L.badge).split(' • ')[0])}</button>`;
        }).join('');
        const g = $('.tp-grid'); g.classList.toggle('is-big', list.length <= 12);
        g.innerHTML = list.map(id => `<button type="button" class="tp-club" data-tp-club="${id}"><i>${getClubLogoSVG(id, 'mx-crest')}</i><b translate="no">${esc(nameOf(CLUB_ROSTERS[id]))}</b></button>`).join('');
        g.scrollTop = 0;
        current.el.querySelectorAll('[data-tp-league]').forEach(b => { b.onclick = () => { if (b.dataset.tpLeague === leagueOf(side)) return; current.opts.onLeague(side, b.dataset.tpLeague); fillGrid(); focus($('.tp-lg.is-on')); }; });
        g.querySelectorAll('[data-tp-club]').forEach(b => { b.onclick = () => pick(b.dataset.tpClub); });
        const l = $('.tp-lg.is-on'), box = $('.tp-leagues'); if (l) box.scrollLeft = l.offsetLeft - (box.clientWidth - l.offsetWidth) / 2;
        mark(true);
    }
    // quello che cambia con la squadra scelta
    function mark(show) {
        const { side, el } = current, id = idOf(side), rival = idOf(other(side)), list = clubsIn(leagueOf(side)), n = list.indexOf(id), user = getUserTeam();
        el.querySelectorAll('[data-tp-club]').forEach(b => {
            const s = b.dataset.tpClub === id; b.classList.toggle('is-on', s); b.setAttribute('aria-pressed', s);
            if (b.dataset.tpClub === rival) b.dataset.tag = tr(side === 'home' ? 'Ospiti' : 'Casa'); else delete b.dataset.tag;
            if (s && show) { const g = b.parentElement, t = b.offsetTop, h = b.offsetHeight; if (t < g.scrollTop || t + h > g.scrollTop + g.clientHeight) g.scrollTop = t - (g.clientHeight - h) / 2; }
        });
        ['home', 'guest'].forEach(s => { const c = clubOf(s), t = $(`[data-mx-side="${s}"]`); t.innerHTML = `${getClubLogoSVG(c.id, 'mx-crest')}<span><b translate="no">${esc(nameOf(c))}</b><small>${esc(`${tr(s === 'home' ? 'Casa' : 'Ospiti')} • ${user === s ? tr('Tu') : 'CPU'}`)}</small></span>`; });
        $('[data-tp-name]').textContent = nameOf(clubOf(side)); $('[data-tp-n]').textContent = n < 0 ? tr('{0} squadre', list.length) : tr('{0} di {1}', n + 1, list.length);
        $('[data-tp-user] span').textContent = nameOf(clubOf(user));
        $('[data-tp-next] span').textContent = tr(current.seen.guest ? 'Maglie' : 'Squadra ospite');
    }
    function heroHtml() {
        const { side } = current, c = clubOf(side), L = TEAM_DATA.leagueOf(c.league), R = CLUB_RATINGS[c.id] || { off: 75, def: 75, goa: 75 }, A = ARENA_CATALOG[HOME_CLUB_ARENAS[c.id] || c.id];
        const kpi = (v, l) => `<div class="mx-kpi"><b>${v}</b><span>${esc(tr(l))}</span><i><u style="width:${v}%"></u></i></div>`;
        return `<div class="tp-crest">${getClubLogoSVG(c.id, 'mx-crest')}</div>
            <div class="tp-id"><h2 translate="no">${esc(c.name)}</h2><p>${flag(c.country)} ${esc(tr(L.name))}${side === 'home' && A ? ` • <span translate="no">${esc(A.shortTitle)}</span>` : ''}</p></div>
            <div class="tp-kpis">${kpi(R.off, 'Attacco')}${kpi(R.def, 'Difesa')}${kpi(R.goa, 'Portiere')}</div>`;
    }
    // fari nei colori della squadra, stemma e valori. Lo sfondo costa: sfogliando in fretta si disegna solo quello dell'ultima
    function showTeam(first) {
        const me = current, { el } = me;
        const fill = () => {
            if (current !== me) return;
            const P = paletteOf(idOf(me.side)), bg = el.querySelectorAll('.mx-bg'), next = bg[me.bg = 1 - (me.bg || 0)];
            window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(b => b.classList.toggle('is-on', b === next));
            el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
            $('.tp-hero').innerHTML = heroHtml(); el.classList.remove('is-turn');
        };
        clearTimeout(me.turn); if (first) fill(); else { el.classList.add('is-turn'); me.turn = setTimeout(fill, 150); }
    }
    function pick(id) { const { side, opts } = current; if (id === idOf(side)) return; opts.onTeam(side, id); mark(true); showTeam(); }
    function step(d) { const L = clubsIn(leagueOf(current.side)), i = L.indexOf(idOf(current.side)); pick(L[i < 0 ? 0 : (i + d + L.length) % L.length]); }
    function showSide(side, first) {
        const { el } = current; if (!first && current.side === side) return;
        current.side = side; current.seen[side] = true;
        el.querySelectorAll('[data-mx-side]').forEach(b => { const on = b.dataset.mxSide === side; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
        $('.mx-top h1').textContent = tr(side === 'home' ? 'Scegli la squadra di casa' : 'Scegli la squadra ospite');
        fillGrid(); showTeam(first);
    }
    function render() {
        const { el, opts, side } = current, arr = (d, p, l) => `<button type="button" class="kp-arr" data-tp-step="${d}" aria-label="${esc(tr(l))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg></button>`;
        el.innerHTML = `<canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="mx-grain"></div>
            <header class="mx-top"><p>${esc(tr('Amichevole'))}</p><h1></h1></header>
            <nav class="mx-tabs" aria-label="${esc(tr('Squadra mostrata'))}"><button type="button" class="mx-tab" data-mx-side="home"></button><button type="button" class="mx-tab" data-mx-side="guest"></button></nav>
            <section class="mx-panel tp-panel"><div class="tp-leagues" role="group" aria-label="${esc(tr('Lega'))}"></div><div class="tp-grid"></div></section>
            <section class="tp-hero" aria-live="polite"></section>
            <footer class="mx-tiles tp-tiles">
                ${tile('is-back', 'data-tp-back data-keyback', 'back', tr('Indietro'))}
                <div class="kp-turn">${arr(-1, 'M15 5l-7 7 7 7', 'Squadra precedente')}<div><b data-tp-name translate="no"></b><small data-tp-n></small></div>${arr(1, 'M9 5l7 7-7 7', 'Squadra successiva')}</div>
                ${tile('', 'data-tp-swap', 'swap', tr('Inverti'), tr('Casa e ospiti'))}
                ${tile('', 'data-tp-user', 'pad', tr('Giochi con'), ' ')}
                ${tile('is-go', 'data-tp-next data-focus', 'go', tr('Avanti'), ' ')}
            </footer>`;
        el.querySelectorAll('[data-mx-side]').forEach(b => { b.onclick = () => showSide(b.dataset.mxSide); });
        el.querySelectorAll('[data-tp-step]').forEach(b => { b.onclick = () => step(+b.dataset.tpStep); });
        $('[data-tp-back]').onclick = () => { close(); opts.onBack(); };
        $('[data-tp-swap]').onclick = () => { opts.onSwap(); fillGrid(); showTeam(); };
        $('[data-tp-user]').onclick = () => { opts.onUser(other(getUserTeam())); mark(); };
        // la prima volta si passa dagli ospiti
        $('[data-tp-next]').onclick = () => { if (!current.seen.guest) { showSide('guest'); return; } opts.onNext(); close(); };
        // con la tastiera la selezione può andare su uno stemma fuori vista
        $('.tp-panel').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
        // dito sullo stemma grande: squadra precedente o successiva
        const h = $('.tp-hero'); let x0 = null; h.onpointerdown = e => { x0 = e.clientX; }; h.onpointerup = e => { const d = x0 == null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); }; h.onpointercancel = () => { x0 = null; };
        showSide(side, true); focus($('[data-focus]'));
    }
    function close() {
        if (!current) return; const { el } = current; current = null;
        el.classList.remove('is-in'); setTimeout(() => el.remove(), 240);
    }
    function open(opts) {
        close(); const el = document.createElement('div');
        el.className = 'cp-overlay mi-screen mx-screen tp-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el);
        current = { el, opts, side: opts.side || 'home', seen: {} };
        render(); requestAnimationFrame(() => el.classList.add('is-in'));
    }
    window.addEventListener('hil:lang', () => { if (current) render(); });
    window.TeamPick = { open, close, isOpen: () => !!current };
})();
