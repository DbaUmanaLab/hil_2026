// --- src/ui/MatchIntro.js ---
// Presentazione della partita (amichevole, partita rapida, rivincita) e scelta del livello di difficoltà.
// Script classico caricato dopo lo script principale di index.html: usa i suoi globali
// (matchConfig, CLUB_ROSTERS, CLUB_RATINGS, ARENA_CATALOG, ROSTER_THEMES, TEAM_DATA, DIFFICULTY_LEVELS,
//  DIFFICULTY_IDS, normDifficulty, getClubLogoSVG, getUserTeam) e _t() di src/i18n/i18n.js.
//
//  - MatchIntro.open({ kind, label, onBack, onPlay(levelId) }): schermata con i fari nei colori della squadra
//    mostrata (casa o ospiti), il suo giocatore 3D (src/ui/PlayerStage.js), valori, schemi e formazione; in basso "Scendi in pista" (con il livello proposto, l'ultimo usato in qualsiasi
//    partita) e il pulsante che apre la scelta del livello. kind: 'friendly' | 'quick' | 'rematch' |
//    'competition' (modalità torneo e Hockey Manager, con label = competizione e turno).
//  - window.pickDifficulty({ title, sub, current, currentTag, onPick(id), onCancel() }): la stessa scelta del
//    livello in una finestra a sé.
// Entrambe sono livelli .cp-overlay di src/ui/uikit.js: frecce, Invio ed Esc funzionano da tastiera,
// controller e telecomando.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);

    // indicatori del livello (su 5): solo grafici, le tarature vere sono in DIFFICULTY_LEVELS (index.html)
    const METERS = [
        { key: 'speed', label: 'Velocità' },
        { key: 'press', label: 'Aggressività' },
        { key: 'aim', label: 'Precisione al tiro' },
        { key: 'goalie', label: 'Portiere' }
    ];
    const LEVEL_UI = {
        easy: { speed: 2, press: 1, aim: 2, goalie: 2, tag: 'Per iniziare' },
        normal: { speed: 3, press: 3, aim: 3, goalie: 3, tag: 'Equilibrata' },
        hard: { speed: 5, press: 5, aim: 4, goalie: 5, tag: 'Per esperti' }
    };

    function levelCards(current, currentTag) {
        return DIFFICULTY_IDS.map(id => {
            const L = DIFFICULTY_LEVELS[id], U = LEVEL_UI[id];
            const isCur = id === current;
            return `<button type="button" class="mi-lv mi-lv-${id}${isCur ? ' is-current' : ''}" data-lv="${id}"${isCur ? ' data-focus' : ''}>
                <span class="mi-lv-top"><em>${esc(tr(U.tag))}</em>${isCur ? `<i>${esc(currentTag || tr('Ultima scelta'))}</i>` : ''}</span>
                <b>${esc(tr(L.label))}</b>
                <span class="mi-lv-meters">${METERS.map(m => `<span class="mi-meter"><small>${esc(tr(m.label))}</small><span>${[1, 2, 3, 4, 5].map(n => `<i class="${n <= U[m.key] ? 'on' : ''}"></i>`).join('')}</span></span>`).join('')}</span>
                <small class="mi-lv-desc">${esc(tr(L.desc))}</small>
            </button>`;
        }).join('');
    }

    // ------------------------------------------------------------------ scelta del livello
    // sheet: pannello che sale dal basso sopra la presentazione; altrimenti finestra al centro
    function openLevels(opts, sheet) {
        const old = document.querySelector('.mi-levels');
        if (old) old.remove();
        const cur = normDifficulty(opts.current || matchConfig.difficulty);
        const o = document.createElement('div');
        o.className = 'cp-overlay mi-levels' + (sheet ? ' is-sheet' : '');
        o.innerHTML = `<div class="mi-lv-panel" role="dialog" aria-modal="true" aria-label="${esc(tr('Livello di difficoltà'))}" data-fit="12">
            <div class="mi-lv-head">
                <span class="mi-kicker">${esc(opts.sub || tr('Squadra avversaria'))}</span>
                <h2>${esc(opts.title || tr('Scegli la difficoltà'))}</h2>
            </div>
            <div class="mi-lv-list">${levelCards(cur, opts.currentTag)}</div>
            <div class="mi-actions"><button type="button" class="mi-btn" data-lv-cancel data-keyback>◀ ${esc(tr('Indietro'))}</button></div>
        </div>`;
        document.body.appendChild(o);
        requestAnimationFrame(() => o.classList.add('is-in'));
        let done = false;
        const close = () => { done = true; o.classList.remove('is-in'); setTimeout(() => o.remove(), 180); };
        const cancel = () => { if (done) return; close(); if (opts.onCancel) opts.onCancel(); };
        o.addEventListener('click', e => { if (e.target === o) cancel(); });
        o.querySelector('[data-lv-cancel]').onclick = cancel;
        o.querySelectorAll('[data-lv]').forEach(b => {
            b.onclick = () => {
                if (done) return;
                close();
                if (opts.onPick) opts.onPick(b.dataset.lv);
            };
        });
        focusFirst(o);
        return o;
    }
    function focusFirst(root) {
        const f = root.querySelector('[data-focus]');
        if (!f) return;
        if (window.UIKit && window.UIKit.focus) window.UIKit.focus(f);
        else f.focus({ preventScroll: true });
    }
    window.pickDifficulty = opts => openLevels(opts || {}, false);

    // ------------------------------------------------------------------ presentazione della partita
    const KIND = {
        friendly: 'Amichevole',
        quick: 'Partita rapida',
        rematch: 'Rivincita'
    };
    const POS = { C: 'C', LW: 'AS', RW: 'AD', D: 'D' };     // centro, ala sinistra, ala destra, difensore

    const ROLE = { C: 'Centro', LW: 'Ala sinistra', RW: 'Ala destra', D: 'Difensore' };
    const CAT = { off: 'Attacco', def: 'Difesa', pp: 'Power play', pk: 'Penalty killing' };
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>',
        diff: '<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14" r="1.4"/>',
        tac: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 12h16M8 7.5l3 2M16 16.5l-4-1"/><circle cx="8" cy="16.5" r="1.3"/><circle cx="15.5" cy="7" r="1.3"/>',
        team: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.4"/><path d="M2.5 19c0-3.4 2.4-5.4 5.5-5.4s5.5 2 5.5 5.4M15 14c3.4-.4 6 1.4 6 4.6"/>',
        go: '<path d="M7 4l13 8-13 8z"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

    const clubOf = side => CLUB_ROSTERS[side === 'home' ? matchConfig.homeClub : matchConfig.guestClub];
    const logoOf = id => getClubLogoSVG(id, 'mx-crest');
    const colorsOf = side => {
        const th = (typeof ROSTER_THEMES !== 'undefined' && ROSTER_THEMES[clubOf(side).id]) || { primary: '#1e293b', secondary: '#0b1020' };
        return window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary);
    };
    const starOf = side => { const c = clubOf(side); return c.lines && c.lines[0] && c.lines[0][0] || c.goalie; };      // il centro della prima linea

    function ratingsHtml(id) {
        const r = (typeof CLUB_RATINGS !== 'undefined' && CLUB_RATINGS[id]) || { off: 70, def: 70, goa: 70 };
        // le valutazioni vanno più o meno da 60 a 90: barra piena a 90
        const pct = v => Math.max(6, Math.min(100, (v - 55) / 35 * 100)).toFixed(0);
        return [['Attacco', r.off], ['Difesa', r.def], ['Portiere', r.goa]].map(([l, v]) =>
            `<div class="mx-kpi"><b>${v}</b><span>${esc(tr(l))}</span><i><u style="width:${pct(v)}%"></u></i></div>`).join('');
    }
    // schemi in uso (src/game/Tactics.js), uno per situazione: aprono la scelta sulla scheda giusta
    function tacticsHtml(side) {
        const T = window.HIL_TACTICS; if (!T) return '';
        const cur = T.get(side);
        return Object.keys(CAT).map(k => { const t = T.byId[cur[k]]; return `<button type="button" class="mx-tac" data-mx-tac="${k}" title="${esc(tr('Cambia gli schemi di gioco'))}">
            ${T.svgDiagram(t)}<span><small>${esc(tr(CAT[k]))}</small><b>${esc(tr(t.short))}</b></span></button>`; }).join('');
    }
    function playerRow(p, role) {
        if (!p) return '';
        const first = p.first ? esc(p.first.charAt(0)) + '. ' : '';
        return `<li><b>${esc(p.num || '–')}</b><small>${esc(tr(role))}</small><span translate="no">${first}${esc(p.name || '')}</span></li>`;
    }
    function rosterHtml(club) {
        const coach = (window.TEAM_DATA && TEAM_DATA.coaches[club.id]) || null;
        return `${(club.lines || []).slice(0, 3).map((ln, i) => `<div><h4>${esc(tr('Linea {0}', i + 1))}</h4><ul>${ln.map(p => playerRow(p, POS[p.role] || p.role)).join('')}</ul></div>`).join('')}
            <div><h4>${esc(tr('Portiere'))}</h4><ul>${playerRow(club.goalie, 'P')}</ul>
            ${coach ? `<h4>${esc(tr(TEAM_DATA.coachLabel(club.id)))}</h4><p translate="no">${esc(coach.first || '')} ${esc(coach.last || '')}</p>` : ''}</div>`;
    }
    const whoOf = side => `${tr(side === 'home' ? 'Casa' : 'Ospiti')} • ${getUserTeam() === side ? tr('Tu') : 'CPU'}`;

    // lo stesso giocatore della partita, con la divisa scelta
    const gamePlayer = (side, club, p) => createSkater(club.id, matchConfig[side + 'Kit'], side, p.role || 'C', 0, p === club.goalie, p.num, p.name);

    let current = null;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${value || ''}</span>${icon(ic)}</button>`;
    const diffValue = () => `<i class="mx-dot is-${current.level}"></i>${esc(tr(DIFFICULTY_LEVELS[current.level].label))}`;

    // parti che cambiano con la squadra mostrata
    function panelHtml(side) {
        const club = clubOf(side), league = window.TEAM_DATA ? TEAM_DATA.leagueOf(club.league) : { name: club.league };
        return `<div class="mx-mark" aria-hidden="true">${logoOf(club.id)}</div>
            <div class="mx-title"><h2 translate="no">${esc(club.name)}</h2><p>${esc(league.name || club.league)}</p></div>
            ${current.view === 'team' ? `<div class="mx-roster">${rosterHtml(club)}</div>`
                : `<div class="mx-kpis">${ratingsHtml(club.id)}</div><div class="mx-tacs"><h3>${esc(tr('Schemi di gioco'))}</h3>${tacticsHtml(side)}</div>`}`;
    }
    function starHtml(side) {
        const p = starOf(side); if (!p) return '';
        return `<b>${esc(p.num || '')}</b><span translate="no"><small>${esc(p.first || '')}</small>${esc(p.name || '')}</span><em>${esc(tr(ROLE[p.role] || ''))}</em>`;
    }
    function fillPanel() {
        const { el, side } = current;
        el.querySelector('.mx-panel').innerHTML = panelHtml(side);
        el.querySelectorAll('[data-mx-tac]').forEach(b => { b.onclick = () => openTactics(b.dataset.mxTac, `[data-mx-tac="${b.dataset.mxTac}"]`); });
        const t = el.querySelector('[data-mx-team]');
        t.classList.toggle('is-on', current.view === 'team');
        t.querySelector('span').textContent = tr(current.view === 'team' ? 'Torna ai valori' : 'Linee e allenatore');
    }
    function openTactics(cat, back) {
        window.HIL_TACTICS.openPicker({ side: current.side, cat,
            onClose: () => { if (!current) return; fillPanel(); const f = current.el.querySelector(back); if (f && window.UIKit) window.UIKit.focus(f); } });
    }
    // il giocatore compare appena è pronto: la schermata non lo aspetta
    function showPlayer() {
        const { el, stage, side } = current; if (!stage) return;
        el.classList.add('is-wait');
        stage.show(side, colorsOf(side)).then(ok => { if (ok) el.classList.remove('is-wait'); }).catch(e => console.warn('giocatore 3D non disponibile:', e));
    }
    // squadra mostrata: pannello, giocatore e sfondo
    function showSide(side, first) {
        const { el } = current; if (!first && current.side === side) return;
        current.side = side;
        const P = colorsOf(side), bg = el.querySelectorAll('.mx-bg'), next = bg[current.bg = 1 - (current.bg || 0)];
        window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(b => b.classList.toggle('is-on', b === next));
        el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
        el.querySelectorAll('[data-mx-side]').forEach(b => { const on = b.dataset.mxSide === side; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
        const swap = () => { if (!current) return; fillPanel(); el.querySelector('.mx-star').innerHTML = starHtml(side); showPlayer(); el.classList.remove('is-swap'); };
        if (first) swap(); else { el.classList.add('is-swap'); setTimeout(swap, 170); }
    }
    function render() {
        if (!current) return;
        const { el, opts } = current, arena = (typeof ARENA_CATALOG !== 'undefined' && ARENA_CATALOG[matchConfig.arena]) || {}, day = matchConfig.timeOfDay === 'day';
        const tab = side => { const c = clubOf(side); return `<button type="button" class="mx-tab" data-mx-side="${side}">${logoOf(c.id)}<span><b translate="no">${esc(c.shortName || c.name)}</b><small>${esc(whoOf(side))}</small></span></button>`; };
        if (current.stage) { current.stage.dispose(); current.stage = null; }
        el.innerHTML = `<canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="mx-grain"></div>
            <header class="mx-top">
                <p>${esc(opts.label || tr(KIND[opts.kind] || KIND.friendly))}</p>
                <h1 translate="no">${esc(arena.shortTitle || arena.name || '')}</h1>
                <span>${esc(arena.location || '')} • ${esc(tr(day ? 'Di giorno' : 'In notturna'))}</span>
            </header>
            <nav class="mx-tabs" aria-label="${esc(tr('Squadra mostrata'))}">${tab('home')}${tab('guest')}</nav>
            <section class="mx-panel"></section>
            <div class="mx-stand"></div>
            <canvas class="mx-3d"></canvas>
            <div class="mx-star"></div>
            <footer class="mx-tiles">
                ${tile('is-back', 'data-mx-back data-keyback', 'back', tr('Indietro'))}
                ${tile('', 'data-mx-diff', 'diff', tr('Difficoltà'), diffValue())}
                ${window.HIL_TACTICS ? tile('', 'data-mx-tactics', 'tac', tr('Schemi di gioco'), esc(tr('Cambia'))) : ''}
                ${tile('', 'data-mx-team', 'team', tr('Formazione'), ' ')}
                ${tile('is-go', 'data-mx-play data-focus', 'go', tr('Scendi in pista'))}
            </footer>`;
        const $ = s => el.querySelector(s), stand = $('.mx-stand');
        const me = current;
        if (me.makePlayer) setTimeout(() => {
            if (current !== me || me.stage || !el.contains(stand)) return;
            try {
                me.stage = window.HIL_PLAYER_STAGE.create(Object.assign({ canvas: $('.mx-3d'), anchor: stand, preset: typeof getActiveQualityPreset === 'function' ? getActiveQualityPreset() : null, makePlayer: side => me.makePlayer(side, clubOf(side), starOf(side)) }, window.HIL_STAGE_OPTS));
                showPlayer();
            } catch (e) { console.warn('giocatore 3D non disponibile:', e); }
        }, 80);
        // si gira il giocatore trascinandolo
        const st = stand; let x0 = null;
        st.onpointerdown = e => { x0 = e.clientX; st.setPointerCapture(e.pointerId); };
        st.onpointermove = e => { if (x0 == null || !current || !current.stage) return; current.stage.turn(e.clientX - x0); x0 = e.clientX; };
        st.onpointerup = st.onpointercancel = () => { x0 = null; };
        el.querySelectorAll('[data-mx-side]').forEach(b => { b.onclick = () => showSide(b.dataset.mxSide); });
        $('[data-mx-back]').onclick = () => close(true);
        // si gioca subito con il livello proposto (l'ultimo usato); cambiarlo è facoltativo
        $('[data-mx-play]').onclick = () => { const o = current && current.opts, lv = current && current.level; close(false); if (o && o.onPlay) o.onPlay(lv); };
        if ($('[data-mx-tactics]')) $('[data-mx-tactics]').onclick = () => openTactics('off', '[data-mx-tactics]');
        $('[data-mx-team]').onclick = () => { current.view = current.view === 'team' ? 'main' : 'team'; fillPanel(); };
        $('[data-mx-diff]').onclick = () => openLevels({
            title: tr('Scegli la difficoltà'), sub: tr('Livello della squadra avversaria'), current: current.level, currentTag: tr('Attuale'),
            // scelto il livello si torna alla presentazione, con il fuoco su "Scendi in pista"
            onPick: id => { if (!current) return; current.level = normDifficulty(id); $('[data-mx-diff] span').innerHTML = diffValue(); focusFirst(el); },
            onCancel: () => { if (window.UIKit) window.UIKit.focus($('[data-mx-diff]')); }
        }, true);
        showSide(current.side, true);
        focusFirst(el);
    }
    const onResize = () => { if (current && current.stage) current.stage.resize(); };
    function close(back) {
        if (!current) return;
        const { el, opts, stage } = current;
        current = null;
        window.removeEventListener('resize', onResize);
        const lv = document.querySelector('.mi-levels');
        if (lv) lv.remove();
        el.classList.remove('is-in');
        setTimeout(() => { if (stage) stage.dispose(); el.remove(); }, 240);
        if (back && opts.onBack) opts.onBack();
    }
    function open(opts) {
        if (current) close(false);
        const el = document.createElement('div');
        el.className = 'cp-overlay mi-screen mx-screen';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        document.body.appendChild(el);
        // si parte dalla squadra di casa
        current = { el, opts: opts || {}, level: normDifficulty(matchConfig.difficulty), side: 'home', view: 'main', makePlayer: window.HIL_STAGE_PLAYER || gamePlayer };
        if (window.HIL_TACTICS) window.HIL_TACTICS.prepare(matchConfig.homeClub, matchConfig.guestClub);
        render();
        window.addEventListener('resize', onResize);
        requestAnimationFrame(() => el.classList.add('is-in'));
    }
    // cambio lingua con la schermata aperta: ridisegna (nomi dei livelli, ruoli, etichette)
    window.addEventListener('hil:lang', () => { if (current) render(); });

    window.MatchIntro = { open, close: () => close(false), isOpen: () => !!current, get stage() { return current && current.stage; } };
})();
