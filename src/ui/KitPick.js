// Scelta delle maglie (passo 2 dell'amichevole), nello stile della presentazione della partita (src/ui/MatchIntro.js).
// Il giocatore 3D (src/ui/PlayerStage.js) è lo stesso della presentazione, il centro della prima linea, senza casco e con la divisa scelta.
//
//   KitPick.open({ side, onKit(side, kitId), onBack, onNext, label, next });  KitPick.close();     label, next = modalità e passo dopo (di serie: amichevole)
//   KitPick.forMatch({ label, onBack, onNext })     partita di competizione o di Hockey Manager: si parte dalla propria squadra, l'avversaria sceglie da sé
//                                                   la divisa che contrasta di più, finché non la si cambia a mano
// Usa matchConfig, CLUB_ROSTERS, ROSTER_THEMES, TEAM_DATA, getUserTeam, getClubLogoSVG, getJerseyImageSrc, loadTrimmedJersey.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>',
        turn: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    const HALF_TURN = Math.PI / 0.011;                                               // px di trascinamento (PlayerStage.turn) per mezzo giro
    const ROLE = { C: 'Centro', LW: 'Ala sinistra', RW: 'Ala destra', D: 'Difensore' };

    const clubOf = side => CLUB_ROSTERS[side === 'home' ? matchConfig.homeClub : matchConfig.guestClub];
    const kitsOf = side => Object.keys(clubOf(side).kits);
    const kitOf = side => { const l = kitsOf(side), k = matchConfig[side + 'Kit']; return l.includes(k) ? k : l[0]; };
    const imageOf = (side, k) => loadTrimmedJersey(getJerseyImageSrc(clubOf(side).jerseyClubId, kitsOf(side).indexOf(k)));
    const starOf = side => { const c = clubOf(side); return c.lines && c.lines[0] && c.lines[0][0] || c.goalie; };      // come la presentazione
    const whoOf = side => `${tr(side === 'home' ? 'Casa' : 'Ospiti')} • ${getUserTeam() === side ? tr('Tu') : 'CPU'}`;
    const setImg = (el, side, k) => imageOf(side, k).then(r => { if (el.tagName === 'IMG') el.src = r.url; else el.style.backgroundImage = `url("${r.url}")`; });

    let current = null;
    const $ = s => current.el.querySelector(s);
    // pannello: le divise della squadra, grandi
    function fillPanel() {
        const { side } = current, club = clubOf(side), on = kitOf(side), p = starOf(side);
        $('.kp-panel').innerHTML = `<div class="mx-mark" aria-hidden="true">${getClubLogoSVG(club.id, 'mx-crest')}</div>
            <div class="mx-title"><h2 translate="no">${esc(club.name)}</h2><p>${esc(tr(side === 'home' ? 'Scegli la maglia di casa' : 'Scegli la maglia degli ospiti'))}</p></div>
            <div class="kp-kits">${kitsOf(side).map(k => `<button type="button" class="kp-kit${k === on ? ' is-on' : ''}" data-kp-kit="${k}" aria-pressed="${k === on}"><i></i><b>${esc(tr(club.kits[k].label))}</b></button>`).join('')}</div>
            <div class="kp-note" role="status" hidden>${esc(tr('Le due divise si somigliano troppo: cambiane una'))}</div>`;
        $('.mx-star').innerHTML = p ? `<b>${esc(p.num || '')}</b><span translate="no"><small>${esc(p.first || '')}</small>${esc(p.name || '')}</span><em>${esc(tr(ROLE[p.role] || ''))}</em>` : '';
        current.el.querySelectorAll('[data-kp-kit]').forEach(b => { setImg(b.querySelector('i'), side, b.dataset.kpKit); b.onclick = () => pickKit(b.dataset.kpKit); });
        mark();
    }
    // quello che cambia con la divisa scelta
    function mark() {
        const { side, el } = current, list = kitsOf(side), on = kitOf(side);
        el.querySelectorAll('[data-kp-kit]').forEach(b => { const s = b.dataset.kpKit === on; b.classList.toggle('is-on', s); b.setAttribute('aria-pressed', s); });
        $('[data-kp-name]').textContent = tr(clubOf(side).kits[on].label); $('[data-kp-n]').textContent = tr('{0} di {1}', list.indexOf(on) + 1, list.length);
        el.querySelectorAll('[data-kp-step]').forEach(b => { b.disabled = list.length < 2; });
        ['home', 'guest'].forEach(s => setImg($(`[data-mx-side="${s}"] .kp-mini`), s, kitOf(s)));
        // stesso controllo di prima: colori medi delle due maglie troppo vicini
        const me = current; Promise.all([imageOf('home', kitOf('home')), imageOf('guest', kitOf('guest'))]).then(([h, g]) => {
            if (current === me) $('.kp-note').hidden = !(h.color && g.color && Math.hypot(...h.color.map((v, i) => v - g.color[i])) < 42);
        });
        $('[data-kp-next] span').textContent = current.opts.next ? tr(current.opts.next) : tr(current.seen.guest ? 'Palazzetto' : 'Maglia degli ospiti');
    }
    function showPlayer() {
        const me = current, { stage, side, el } = me; if (!stage) return;
        const th = ROSTER_THEMES[clubOf(side).id] || { primary: '#1e293b', secondary: '#0b1020' };
        el.classList.add('is-wait');
        stage.show(side + '|' + kitOf(side), window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary)).then(ok => { if (!ok || current !== me) return; if (me.rear) stage.turn(HALF_TURN); el.classList.remove('is-wait'); }).catch(e => console.warn('giocatore 3D non disponibile:', e));
    }
    function pickKit(k) { const { side } = current; if (k === kitOf(side)) return; current.opts.onKit(side, k); mark(); showPlayer(); }
    function step(d) { const l = kitsOf(current.side); pickKit(l[(l.indexOf(kitOf(current.side)) + d + l.length) % l.length]); }
    function rear() { current.rear = !current.rear; const b = $('[data-kp-rear]'); b.querySelector('b').textContent = tr(current.rear ? 'Mostra il fronte' : 'Mostra il retro'); if (current.stage) current.stage.turn(current.rear ? HALF_TURN : -HALF_TURN); }
    function showSide(side, first) {
        const { el } = current; if (!first && current.side === side) return;
        current.side = side; current.seen[side] = true;
        const th = ROSTER_THEMES[clubOf(side).id] || { primary: '#1e293b', secondary: '#0b1020' }, P = window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary);
        const bg = el.querySelectorAll('.mx-bg'), next = bg[current.bg = 1 - (current.bg || 0)];
        window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(b => b.classList.toggle('is-on', b === next));
        el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
        el.querySelectorAll('[data-mx-side]').forEach(b => { const on = b.dataset.mxSide === side; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
        const me = current, swap = () => { if (current !== me) return; fillPanel(); showPlayer(); el.classList.remove('is-swap'); };
        if (first) swap(); else { el.classList.add('is-swap'); clearTimeout(me.swap); me.swap = setTimeout(swap, 170); }
    }
    function render() {
        const { el, opts } = current, me = current, arr = (d, p, l) => `<button type="button" class="kp-arr" data-kp-step="${d}" aria-label="${esc(tr(l))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg></button>`;
        const tab = side => { const c = clubOf(side); return `<button type="button" class="mx-tab" data-mx-side="${side}">${getClubLogoSVG(c.id, 'mx-crest')}<span><b translate="no">${esc(c.shortName || c.name)}</b><small>${esc(whoOf(side))}</small></span><img class="kp-mini" alt="" draggable="false"></button>`; };
        if (me.stage) { me.stage.dispose(); me.stage = null; }
        el.innerHTML = `<canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="mx-grain"></div>
            <header class="mx-top"><p>${esc(opts.label || tr('Amichevole'))}</p><h1>${esc(tr('Scegli le maglie'))}</h1></header>
            <nav class="mx-tabs" aria-label="${esc(tr('Squadra mostrata'))}">${tab('home')}${tab('guest')}</nav>
            <section class="mx-panel kp-panel"></section>
            <div class="mx-stand"></div><canvas class="mx-3d"></canvas><div class="mx-star"></div>
            <footer class="mx-tiles kp-tiles">
                ${tile('is-back', 'data-kp-back data-keyback', 'back', tr('Indietro'))}
                <div class="kp-turn">${arr(-1, 'M15 5l-7 7 7 7', 'Divisa precedente')}<div><b data-kp-name></b><small data-kp-n></small></div>${arr(1, 'M9 5l7 7-7 7', 'Divisa successiva')}</div>
                ${tile('', 'data-kp-rear', 'turn', tr(me.rear ? 'Mostra il fronte' : 'Mostra il retro'))}
                ${tile('is-go', 'data-kp-next data-focus', 'go', tr('Avanti'), ' ')}
            </footer>`;
        const st = $('.mx-stand'); let x0 = null;
        st.onpointerdown = e => { x0 = e.clientX; st.setPointerCapture(e.pointerId); };
        st.onpointermove = e => { if (x0 == null || !current || !current.stage) return; current.stage.turn(e.clientX - x0); x0 = e.clientX; };
        st.onpointerup = st.onpointercancel = () => { x0 = null; };
        el.querySelectorAll('[data-mx-side]').forEach(b => { b.onclick = () => showSide(b.dataset.mxSide); });
        el.querySelectorAll('[data-kp-step]').forEach(b => { b.onclick = () => step(+b.dataset.kpStep); });
        $('[data-kp-rear]').onclick = rear;
        $('[data-kp-back]').onclick = () => { close(); opts.onBack(); };
        // la prima volta si passa dagli ospiti, così si vedono tutte e due le maglie
        $('[data-kp-next]').onclick = () => { if (!opts.next && !current.seen.guest) { showSide('guest'); return; } opts.onNext(); close(); };
        showSide(me.side, true); focus($('[data-focus]'));
        setTimeout(() => {
            if (current !== me || me.stage || !el.contains(st)) return;
            try {
                me.stage = window.HIL_PLAYER_STAGE.create(Object.assign({ canvas: $('.mx-3d'), anchor: st, bareHead: true, preset: typeof getActiveQualityPreset === 'function' ? getActiveQualityPreset() : null,
                    makePlayer: key => { const side = key.split('|')[0], s = me.makePlayer(side, clubOf(side), starOf(side)), h = s && (s.helmetObj || s.body3D && s.body3D.helmetObj); if (h) { h.visible = false; if (window.HIL_HAIR) window.HIL_HAIR.dress(s); } return s; } }, window.HIL_STAGE_OPTS));
                showPlayer();
            } catch (e) { console.warn('giocatore 3D non disponibile:', e); }
        }, 80);
    }
    const onResize = () => { if (current && current.stage) current.stage.resize(); };
    function close() {
        if (!current) return; const { el, stage } = current; current = null; window.removeEventListener('resize', onResize);
        el.classList.remove('is-in'); setTimeout(() => { if (stage) stage.dispose(); el.remove(); }, 240);
    }
    const gamePlayer = (side, club, p) => createSkater(club.id, kitOf(side), side, p.role || 'C', 0, p === club.goalie, p.num, p.name);
    function open(opts) {
        close(); const el = document.createElement('div'), side = opts.side || 'home';
        el.className = 'cp-overlay mi-screen mx-screen kp-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el);
        current = { el, opts, side, seen: {}, rear: false, makePlayer: window.HIL_STAGE_PLAYER || gamePlayer };
        render(); window.addEventListener('resize', onResize); requestAnimationFrame(() => el.classList.add('is-in'));
    }
    // divisa di side più lontana, per colore, da quella dell'altra squadra
    function contrast(side) {
        const other = side === 'home' ? 'guest' : 'home', c = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255], ref = c(clubOf(other).kits[kitOf(other)].primary);
        const far = k => Math.hypot(...c(clubOf(side).kits[k].primary).map((v, i) => v - ref[i]));
        return kitsOf(side).reduce((a, b) => (far(b) > far(a) ? b : a));
    }
    // aperta: le divise in uso restano (si torna qui dalla presentazione della partita)
    function forMatch({ label, onBack, onNext, keep }) {
        const me = getUserTeam(), cpu = me === 'home' ? 'guest' : 'home'; let touched = !!keep;
        if (!keep) { matchConfig.homeKit = kitsOf('home')[0]; matchConfig.guestKit = contrast('guest'); }
        open({ side: me, label, next: 'Presentazione della partita', onBack, onNext,
            onKit(s, k) { matchConfig[s + 'Kit'] = k; if (s === cpu) touched = true; else if (!touched) matchConfig[cpu + 'Kit'] = contrast(cpu); } });
    }
    window.addEventListener('hil:lang', () => { if (current) render(); });
    window.KitPick = { open, forMatch, close, isOpen: () => !!current, get stage() { return current && current.stage; } };
})();
