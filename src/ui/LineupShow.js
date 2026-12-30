// Formazioni e caricamento della partita, nello stile delle altre schermate.
//
//   LineupShow.open({ home, guest, arena, onBack, onStart });   home, guest: id delle squadre; arena: nome
//   LineupShow.progress(0..1, testo)   avanzamento vero del caricamento; con 1 la partita può partire
//   LineupShow.show('home' | 'guest');  LineupShow.close();
// Ogni squadra resta in vista SHOW_MS (di più se le riserve sono tante): viste tutte e due, a caricamento finito si parte.
// Usa CLUB_ROSTERS, ROSTER_THEMES, TEAM_DATA, getClubLogoSVG, playerNat, HIL_FLAGS, HIL_PLAYER_STAGE.
(function () {
    'use strict';
    const SHOW_MS = 10000, SPEED = 95, HOLD_MS = 1400, LONG_BENCH = 8;      // SPEED: pixel al secondo della riga delle riserve
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s.replace(/\{(\d)\}/g, (m, i) => a[i]));
    const ROLES = { C: 'Centro', LW: 'Ala sinistra', RW: 'Ala destra', D: 'Difensore' };
    const ICON = { back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>' };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const photo = f => (window.HIL_LINEUP_PHOTO ? window.HIL_LINEUP_PHOTO(f) : 'assets/rosters_backgrounds/strip/' + f);
    let me = null;

    const flag = (club, p) => (window.HIL_FLAGS ? window.HIL_FLAGS.html(typeof playerNat === 'function' ? playerNat(club.id, p) : p.nat || club.country) : '');
    const person = (club, p, note) => `<li><b class="ln-n">${esc(p.num)}</b><span class="ln-p"><small>${flag(club, p)} ${esc(p.first || '')}</small><strong class="${String(p.name).split(/[\s-]/).some(w => w.length > 11) ? 'is-long' : ''}${p.name.length > 16 ? ' is-wide' : ''}">${esc(p.name)}</strong></span>${note ? `<em>${esc(tr(note))}</em>` : ''}</li>`;

    function bench(club) {
        const all = [...(club.backupGoalies || []).map(p => [p, 'Portiere']), ...(club.reserves || []).map(p => [p, ''])], long = all.length > LONG_BENCH;
        const name = p => (long && p.first ? p.first[0] + '.' : p.first || '');
        const items = all.map(([p, note]) => `<span><b>${esc(p.num)}</b>${flag(club, p)} ${esc(name(p))} <strong>${esc(p.name)}</strong>${note ? ` <small>${esc(tr(note))}</small>` : ''}</span>`);
        const c = TEAM_DATA.coaches[club.id]; if (c && c.last) items.push(`<span><small>${esc(tr(TEAM_DATA.coachLabel(club.id)))}</small> ${esc(c.first || '')} <strong>${esc(String(c.last).toUpperCase())}</strong></span>`);
        return { label: all.length ? 'Riserve' : 'Staff', html: items.join('') };
    }
    function panel(side) {
        const club = CLUB_ROSTERS[me.o[side]], L = TEAM_DATA.leagueOf(club.league);
        return `<div class="ln-head"><i class="ln-crest">${getClubLogoSVG(club.id, 'mx-crest')}</i><div class="mx-title"><h2>${esc(club.name)}</h2><p>${esc(tr(side === 'home' ? 'Squadra di casa' : 'Squadra ospite'))} • ${esc(L.rosterLabel)}</p></div>
                <div class="ln-goalie"><h3>${esc(tr('Portiere'))}</h3><ul>${person(club, club.goalie, 'Portiere')}</ul></div></div>
            <div class="ln-lines"><ol class="ln-roles" aria-hidden="true">${club.lines[0].map(p => `<li>${esc(tr(ROLES[p.role] || p.role))}</li>`).join('')}</ol>
                ${club.lines.map((line, i) => `<section class="${i ? '' : 'is-first'}"><h3>${esc(tr('Linea {0}', i + 1))}</h3><ul>${line.map(p => person(club, p, ROLES[p.role] || p.role)).join('')}</ul></section>`).join('')}</div>`;
    }
    // la riga delle riserve scorre solo se non ci sta: parte ferma, arriva in fondo e torna
    function runBench() {
        const box = me.el.querySelector('.ln-run'), row = box.firstElementChild, far = Math.ceil(row.scrollWidth - box.clientWidth);
        if (me.anim) me.anim.cancel(); me.anim = null; box.classList.toggle('is-long', far > 4);
        if (far <= 4 || calm()) return SHOW_MS;
        const go = far / SPEED * 1000, all = go + HOLD_MS * 2;
        me.anim = row.animate([{ transform: 'none', offset: 0 }, { transform: 'none', offset: HOLD_MS / all }, { transform: `translateX(${-far}px)`, offset: 1 - HOLD_MS / all }, { transform: `translateX(${-far}px)`, offset: 1 }],
            { duration: all, iterations: Infinity, direction: 'alternate' });
        return Math.max(SHOW_MS, all);
    }
    function show(side, first) {
        if (!me || (me.side === side && !first)) return;
        me.side = side;
        const { el } = me, P = me.pal[side];
        el.querySelectorAll('[data-side]').forEach(b => { b.classList.toggle('is-on', b.dataset.side === side); if (b.matches('button')) b.setAttribute('aria-pressed', b.dataset.side === side); });
        const fill = () => {
            if (!me || me.el !== el) return;
            el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
            el.querySelector('.ln-panel').innerHTML = panel(side);
            const b = bench(CLUB_ROSTERS[me.o[side]]); el.querySelector('.ln-bench h3').textContent = tr(b.label); el.querySelector('.ln-run > div').innerHTML = b.html;
            el.classList.remove('is-swap');
            const ms = runBench(), bar = el.querySelector(`button[data-side="${side}"] u`);
            // tempo della squadra: si riempie sotto la sua linguetta
            if (me.time) me.time.cancel();
            if (!me.seen[side]) {
                me.time = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, fill: 'forwards' });
                me.time.onfinish = () => { if (me && me.side === side) { me.seen[side] = true; bar.style.transform = 'none'; next(true); } };
            }
        };
        clearTimeout(me.t); if (first) fill(); else { el.classList.add('is-swap'); me.t = setTimeout(fill, 180); }
        go();
    }
    // il pulsante: prima gli ospiti, poi la pista appena è pronta
    function go() {
        const b = me.el.querySelector('[data-ln-go]'), last = me.side === 'guest', wait = last && me.p < 1;
        b.querySelector('b').textContent = tr(!last ? 'Ospiti' : wait ? 'Ancora un attimo' : 'Scendi in pista');
        b.querySelector('span').textContent = !last ? (CLUB_ROSTERS[me.o.guest].shortName || CLUB_ROSTERS[me.o.guest].name) : tr(wait ? 'Si parte appena è pronto' : 'Tutto pronto');
        b.classList.toggle('is-wait', wait);
    }
    function next(auto) {
        if (!me) return;
        if (me.side === 'home' && !(auto && me.seen.guest)) { me.seen.home = true; show('guest'); return; }
        me.want = true; if (me.p < 1) { go(); return; }
        const f = me.o.onStart; close(); f();
    }
    function progress(p, text) {
        if (!me) return;
        me.p = Math.max(me.p, Math.min(1, p));
        me.el.querySelector('.ln-load u').style.transform = `scaleX(${me.p})`;
        me.el.querySelector('.ln-load b').textContent = me.p < 1 ? Math.round(me.p * 100) + '%' : tr('Pronto');
        if (text) me.el.querySelector('.ln-load span').textContent = tr(text);
        me.el.querySelector('.ln-load').classList.toggle('is-ready', me.p >= 1);
        go(); if (me.p >= 1 && me.want) next(true);
    }
    function close() { if (!me) return; clearTimeout(me.t); if (me.time) me.time.cancel(); if (me.anim) me.anim.cancel(); window.removeEventListener('resize', me.fit); me.el.remove(); me = null; }
    function open(o) {
        close();
        const el = document.createElement('div'), pal = {}, th = s => ROSTER_THEMES[o[s]];
        ['home', 'guest'].forEach(s => { pal[s] = window.HIL_PLAYER_STAGE.palette(th(s).primary, th(s).secondary); });
        el.className = 'cp-overlay mi-screen mx-screen ln-screen is-in';
        const tab = s => { const c = CLUB_ROSTERS[o[s]]; return `<button type="button" class="mx-tab" data-side="${s}">${getClubLogoSVG(c.id, 'mx-crest')}<span><b>${esc(c.shortName || c.name)}</b><small>${esc(tr(s === 'home' ? 'Casa' : 'Ospiti'))}</small></span><i><u></u></i></button>`; };
        el.innerHTML = `<div class="ap-live">${['home', 'guest'].map(s => `<div data-side="${s}" style="background-image:url('${photo(th(s).photo)}');background-position:${th(s).focus}"></div>`).join('')}</div>
            ${['home', 'guest'].map(s => `<canvas class="mx-bg" data-side="${s}"></canvas>`).join('')}<div class="ap-shade"></div><div class="mx-grain"></div>
            <div class="mx-tabs">${tab('home')}${tab('guest')}</div>
            <section class="mx-panel ln-panel" aria-live="polite"></section>
            <div class="ln-bench"><h3></h3><div class="ln-run"><div></div></div></div>
            <footer class="mx-tiles ln-tiles"><button type="button" class="mx-tile is-back" data-keyback data-ln-back><b>${esc(tr('Indietro'))}</b>${icon('back')}</button>
                <div class="ln-load" role="status"><b>0%</b><p><strong>${esc(o.arena || '')}</strong><span></span></p><i><u></u></i></div>
                <button type="button" class="mx-tile is-go" data-focus data-ln-go><b></b><span></span>${icon('go')}</button></footer>`;
        document.body.appendChild(el);
        me = { el, o, pal, side: 'home', seen: {}, p: 0, fit: () => { if (me) runBench(); } };
        el.querySelectorAll('button[data-side]').forEach(b => { b.onclick = () => show(b.dataset.side); });
        el.querySelector('[data-ln-back]').onclick = () => { const f = o.onBack; close(); f(); };
        el.querySelector('[data-ln-go]').onclick = () => next(false);
        window.addEventListener('resize', me.fit);
        const paint = s => window.HIL_PLAYER_STAGE.paint(el.querySelector(`canvas[data-side="${s}"]`), pal[s]);
        paint('home'); show('home', true); setTimeout(() => { if (me && me.el === el) paint('guest'); }, 400);
        const f = el.querySelector('[data-ln-go]'); if (window.UIKit && window.UIKit.focus) window.UIKit.focus(f); else f.focus({ preventScroll: true });
    }
    window.LineupShow = { open, progress, show: s => show(s), close, get isOpen() { return !!me; } };
})();
