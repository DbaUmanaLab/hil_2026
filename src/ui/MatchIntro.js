// --- src/ui/MatchIntro.js ---
// Presentazione della partita (amichevole, partita rapida, rivincita) e scelta del livello di difficoltà.
// Script classico caricato dopo lo script principale di index.html: usa i suoi globali
// (matchConfig, CLUB_ROSTERS, CLUB_RATINGS, ARENA_CATALOG, ROSTER_THEMES, TEAM_DATA, DIFFICULTY_LEVELS,
//  DIFFICULTY_IDS, normDifficulty, getClubLogoSVG, getUserTeam) e _t() di src/i18n/i18n.js.
//
//  - MatchIntro.open({ kind, label, onBack, onPlay(levelId) }): schermata con i fari nei colori delle due squadre
//    e un giocatore 3D per parte (src/ui/PlayerStage.js), così si vede se le maglie si somigliano; al centro il confronto fra valori
//    e schemi, oppure le due formazioni; in basso "Scendi in pista" (con il livello proposto, l'ultimo usato in qualsiasi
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
    const SIDES = ['home', 'guest'];
    // stemmi stretti: in filigrana il giocatore li coprirebbe quasi del tutto, quindi vanno più grandi e verso il bordo
    const SLIM_CRESTS = ['milano', 'anglet', 'caen', 'kemarin', 'metropolitano', 'rubi', 'zlin'];
    const colorsOf = side => {
        const th = (typeof ROSTER_THEMES !== 'undefined' && ROSTER_THEMES[clubOf(side).id]) || { primary: '#1e293b', secondary: '#0b1020' };
        return window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary);
    };
    const starOf = side => { const c = clubOf(side); return c.lines && c.lines[0] && c.lines[0][0] || c.goalie; };      // il centro della prima linea

    // valori a specchio: la casa verso sinistra, gli ospiti verso destra
    function ratingsHtml() {
        const R = id => (typeof CLUB_RATINGS !== 'undefined' && CLUB_RATINGS[id]) || { off: 70, def: 70, goa: 70 }, h = R(clubOf('home').id), g = R(clubOf('guest').id);
        // le valutazioni vanno più o meno da 60 a 90: barra piena a 90
        const bar = v => `<i><u style="width:${Math.max(6, Math.min(100, (v - 55) / 35 * 100)).toFixed(0)}%"></u></i>`;
        return [['Attacco', 'off'], ['Difesa', 'def'], ['Portiere', 'goa']].map(([l, k]) => `<div><b>${h[k]}</b>${bar(h[k])}<span>${esc(tr(l))}</span>${bar(g[k])}<b>${g[k]}</b></div>`).join('');
    }
    // schemi in uso (src/game/Tactics.js), uno per situazione: ogni metà riga apre la scelta della sua squadra, sulla scheda giusta
    function tacticsHtml() {
        const T = window.HIL_TACTICS; if (!T) return '';
        const cur = { home: T.get('home'), guest: T.get('guest') };
        const half = (side, k) => { const t = T.byId[cur[side][k]]; return `<button type="button" class="dx-tac" data-mx-tac="${side}|${k}" title="${esc(tr('Cambia gli schemi di gioco'))}" aria-label="${esc(`${nameOf(side)}, ${tr(CAT[k])}: ${tr(t.short)}`)}">${T.svgDiagram(t)}<b>${esc(tr(t.short))}</b></button>`; };
        return `<h3>${esc(tr('Schemi di gioco'))}</h3><div class="dx-tacs">${Object.keys(CAT).map(k => `<div>${half('home', k)}<small>${esc(tr(CAT[k]))}</small>${half('guest', k)}</div>`).join('')}</div>`;
    }
    function playerRow(p, role) {
        if (!p) return '';
        const first = p.first ? esc(p.first.charAt(0)) + '. ' : '';
        return `<li><b>${esc(p.num || '–')}</b><small>${esc(tr(role))}</small><span translate="no">${first}${esc(p.name || '')}</span></li>`;
    }
    function rosterHtml(side) {
        const club = clubOf(side), coach = (window.TEAM_DATA && TEAM_DATA.coaches[club.id]) || null;
        return `<div class="dx-${side}">${(club.lines || []).slice(0, 3).map((ln, i) => `<h4>${esc(tr('Linea {0}', i + 1))}</h4><ul>${ln.map(p => playerRow(p, POS[p.role] || p.role)).join('')}</ul>`).join('')}
            <h4>${esc(tr('Portiere'))}</h4><ul>${playerRow(club.goalie, 'P')}</ul>
            ${coach ? `<h4>${esc(tr(TEAM_DATA.coachLabel(club.id)))}</h4><p translate="no">${esc(coach.first || '')} ${esc(coach.last || '')}</p>` : ''}</div>`;
    }
    const nameOf = side => { const c = clubOf(side); return c.shortName || c.name; };
    const whoOf = side => `${tr(side === 'home' ? 'Casa' : 'Ospiti')} • ${getUserTeam() === side ? tr('Tu') : 'CPU'}`;

    // lo stesso giocatore della partita, con la divisa scelta
    const gamePlayer = (side, club, p) => createSkater(club.id, matchConfig[side + 'Kit'], side, p.role || 'C', 0, p === club.goalie, p.num, p.name);

    let current = null;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${value || ''}</span>${icon(ic)}</button>`;
    const diffValue = () => `<i class="mx-dot is-${current.level}"></i>${esc(tr(DIFFICULTY_LEVELS[current.level].label))}`;

    function starHtml(side) {
        const p = starOf(side); if (!p) return '';
        return `<b>${esc(p.num || '')}</b><span translate="no"><small>${esc(p.first || '')}</small>${esc(p.name || '')}</span><em>${esc(tr(ROLE[p.role] || ''))}</em>`;
    }
    // riquadro al centro: confronto fra valori e schemi, oppure le due formazioni
    function fillPanel() {
        const { el, view } = current, team = view === 'team', box = el.querySelector('.dx-body');
        box.classList.toggle('is-team', team);
        box.innerHTML = team ? SIDES.map(rosterHtml).join('') : `<div class="dx-cmp">${ratingsHtml()}</div>${tacticsHtml()}`;
        box.querySelectorAll('[data-mx-tac]').forEach(b => { b.onclick = () => openTactics(...b.dataset.mxTac.split('|'), `[data-mx-tac="${b.dataset.mxTac}"]`); });
        const t = el.querySelector('[data-mx-team]');
        t.classList.toggle('is-on', team);
        t.querySelector('span').textContent = tr(team ? 'Torna ai valori' : 'Linee e allenatori');
    }
    function openTactics(side, cat, back) {
        window.HIL_TACTICS.openPicker({ side, cat,
            onClose: () => { if (!current) return; fillPanel(); const f = current.el.querySelector(back); if (f && window.UIKit) window.UIKit.focus(f); } });
    }
    // i giocatori compaiono appena sono pronti: la schermata non li aspetta
    function showPlayers() {
        const { el, stage } = current;
        stage.showPair({ home: colorsOf('home'), guest: colorsOf('guest') }).then(ok => { if (ok) el.classList.remove('is-wait'); }).catch(e => console.warn('giocatori 3D non disponibili:', e));
    }
    function render() {
        if (!current) return;
        const { el, opts } = current, arena = (typeof ARENA_CATALOG !== 'undefined' && ARENA_CATALOG[matchConfig.arena]) || {}, day = matchConfig.timeOfDay === 'day';
        const team = side => `<div class="dx-team dx-${side}">${logoOf(clubOf(side).id)}<h2 translate="no">${esc(nameOf(side))}</h2><small>${esc(whoOf(side))}</small></div>`;
        if (current.stage) { current.stage.dispose(); current.stage = null; }
        el.innerHTML = `<canvas class="mx-bg is-on"></canvas><canvas class="mx-bg is-on"></canvas><div class="mx-grain"></div>
            <div class="dx-marks" aria-hidden="true">${SIDES.map(side => `<div class="mx-mark dx-${side}${SLIM_CRESTS.includes(clubOf(side).id) ? ' is-out' : clubOf(side).id === 'time42' ? ' is-square' : ''}">${logoOf(clubOf(side).id)}</div>`).join('')}</div>
            <header class="mx-top">
                <p>${esc(opts.label || tr(KIND[opts.kind] || KIND.friendly))}</p>
                <h1 translate="no">${esc(arena.shortTitle || arena.name || '')}</h1>
                <span>${esc(arena.location || '')} • ${esc(tr(day ? 'Di giorno' : 'In notturna'))}</span>
            </header>
            <section class="dx-panel"><div class="dx-head">${team('home')}<i aria-hidden="true">VS</i>${team('guest')}</div><div class="dx-body"></div></section>
            ${SIDES.map(side => `<div class="dx-stand dx-${side}"></div><div class="mx-star dx-${side}">${starHtml(side)}</div>`).join('')}
            <canvas class="mx-3d"></canvas>
            <footer class="mx-tiles">
                ${tile('is-back', 'data-mx-back data-keyback', 'back', tr('Indietro'))}
                ${tile('', 'data-mx-diff', 'diff', tr('Difficoltà'), diffValue())}
                ${window.HIL_TACTICS ? tile('', 'data-mx-tactics', 'tac', tr('Schemi di gioco'), esc(tr('Cambia'))) : ''}
                ${tile('', 'data-mx-team', 'team', tr('Formazione'), ' ')}
                ${tile('is-go', 'data-mx-play data-focus', 'go', tr('Scendi in pista'))}
            </footer>`;
        const $ = s => el.querySelector(s), me = current, stands = {};
        // ogni giocatore si gira trascinandolo
        SIDES.forEach((side, i) => {
            const P = colorsOf(side), st = stands[side] = $('.dx-stand.dx-' + side); let x0 = null;
            window.HIL_PLAYER_STAGE.paint(el.querySelectorAll('.mx-bg')[i], P); el.style.setProperty(`--${side}-ink`, P.ink);
            st.onpointerdown = e => { x0 = e.clientX; st.setPointerCapture(e.pointerId); };
            st.onpointermove = e => { if (x0 == null || !current || !current.stage) return; current.stage.turnSide(side, e.clientX - x0); x0 = e.clientX; };
            st.onpointerup = st.onpointercancel = () => { x0 = null; };
        });
        el.classList.add('is-wait');
        if (me.makePlayer) setTimeout(() => {
            if (current !== me || me.stage || !el.contains(stands.home)) return;
            try {
                me.stage = window.HIL_PLAYER_STAGE.create(Object.assign({ canvas: $('.mx-3d'), anchors: stands, preset: typeof getActiveQualityPreset === 'function' ? getActiveQualityPreset() : null, makePlayer: side => me.makePlayer(side, clubOf(side), starOf(side)) }, window.HIL_STAGE_OPTS));
                showPlayers();
            } catch (e) { console.warn('giocatori 3D non disponibili:', e); }
        }, 80);
        $('[data-mx-back]').onclick = () => close(true);
        // si gioca subito con il livello proposto (l'ultimo usato); cambiarlo è facoltativo
        $('[data-mx-play]').onclick = () => { const o = current && current.opts, lv = current && current.level; close(false); if (o && o.onPlay) o.onPlay(lv); };
        if ($('[data-mx-tactics]')) $('[data-mx-tactics]').onclick = () => openTactics(getUserTeam(), 'off', '[data-mx-tactics]');
        $('[data-mx-team]').onclick = () => { current.view = current.view === 'team' ? 'main' : 'team'; fillPanel(); };
        $('[data-mx-diff]').onclick = () => openLevels({
            title: tr('Scegli la difficoltà'), sub: tr('Livello della squadra avversaria'), current: current.level, currentTag: tr('Attuale'),
            // scelto il livello si torna alla presentazione, con il fuoco su "Scendi in pista"
            onPick: id => { if (!current) return; current.level = normDifficulty(id); $('[data-mx-diff] span').innerHTML = diffValue(); focusFirst(el); },
            onCancel: () => { if (window.UIKit) window.UIKit.focus($('[data-mx-diff]')); }
        }, true);
        fillPanel();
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
        el.className = 'cp-overlay mi-screen mx-screen dx-screen';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        document.body.appendChild(el);
        current = { el, opts: opts || {}, level: normDifficulty(matchConfig.difficulty), view: 'main', makePlayer: window.HIL_STAGE_PLAYER || gamePlayer };
        if (window.HIL_TACTICS) window.HIL_TACTICS.prepare(matchConfig.homeClub, matchConfig.guestClub);
        render();
        window.addEventListener('resize', onResize);
        requestAnimationFrame(() => el.classList.add('is-in'));
    }
    // cambio lingua con la schermata aperta: ridisegna (nomi dei livelli, ruoli, etichette)
    window.addEventListener('hil:lang', () => { if (current) render(); });

    window.MatchIntro = { open, close: () => close(false), isOpen: () => !!current, get stage() { return current && current.stage; } };
})();
