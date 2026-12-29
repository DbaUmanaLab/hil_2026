// Schermate della competizione: scelta, stagioni salvate, scelta della squadra, stagione, premiazione e rigori.
// Il motore (calendario, risultati, salvataggi) è in src/competition/: qui si disegna e basta.
//
//   CompScreens.show('select' | 'saves' | 'teams' | 'hub' | 'champion', X)   X = ponte col motore (competition.js)
//   CompScreens.shootout({ home, guest, so, onDone });  CompScreens.toast(testo);  CompScreens.close();
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>', table: '<path d="M4 5h16M4 10h16M4 15h16M4 20h16M9 5v15"/>', ko: '<path d="M4 5h6v5h5M4 15h6v-5M15 10h5M4 20h6"/>',
        games: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', teams: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>', sim: '<path d="M4 5l8 7-8 7zM12 5l8 7-8 7z"/>', save: '<path d="M4 4h13l3 3v13H4zM8 4v6h7V4M8 20v-6h8v6"/>',
        bin: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v5M14 11v5"/>', cup: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5H4c0 4 2 5 4 5M16 5h4c0 4-2 5-4 5M12 14v4M8 20h8"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const arrow = (d, attr, l) => `<button type="button" class="kp-arr" ${attr}="${d}" aria-label="${esc(tr(l))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg></button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    const asset = p => (window.HIL_COMP_ASSET ? window.HIL_COMP_ASSET(p) : p);
    const arenaPhoto = id => (window.HIL_ARENA_PHOTO ? window.HIL_ARENA_PHOTO(id) : `assets/arenas/screen/${id}.jpg`);
    const ord = n => (window.I18N && window.I18N.ord ? window.I18N.ord(n) : n + '°');
    const flag = c => (window.HIL_FLAGS ? window.HIL_FLAGS.html(c) : '');
    const club = id => CLUB_ROSTERS[id], short = id => (club(id) ? club(id).shortName || club(id).name : id), full = id => (club(id) ? club(id).name : id);
    // stemma sempre dentro un disco chiaro: molti sono scuri
    const crest = id => `<i class="cx-c">${getClubLogoSVG(id, 'mx-crest')}</i>`;
    const name = id => `<b translate="no"${short(id).length > 11 ? ' class="is-long"' : ''}>${esc(short(id))}</b>`;
    const C = () => window.CUP, W = () => window.WSE;

    // foto e colori di ogni competizione
    const LOOK = {
        serie_a: ['assets/tiles/tile_4.png', '50% 40%', '#1450c8', '#0a1f5c'], serie_b: ['assets/arenas/screen/padova.jpg', '50% 60%', '#0f7a4d', '#0a3a5c'], coppa_italia: ['assets/tiles/tile_5.jpg', '50% 40%', '#c8202e', '#14235a'],
        wse: ['assets/arenas/screen/rethel.jpg', '50% 50%', '#3a3fb8', '#0c1038'], ligue_elite: ['assets/rosters_backgrounds/strip/rethel.jpg', '50% 30%', '#1c3fae', '#a01624'], liga_rfep: ['assets/arenas/screen/valladolid.jpg', '50% 50%', '#c2571a', '#7a1420']
    };
    let cur = null, X = null, opened = null, view = null, turn = null, cupPhase = null, chosenSave = null, timer = null;
    const $ = s => cur.el.querySelector(s), $$ = s => cur.el.querySelectorAll(s), on = (s, fn) => { const b = $(s); if (b) b.onclick = fn; };

    // ------------------------------------------------------------------ struttura
    function frame(kind, html) {
        if (cur && cur.kind === kind && kind === 'hub') return cur.el;      // la stagione si aggiorna senza rifare lo sfondo
        const old = cur; clearTimeout(timer);
        const el = document.createElement('div');
        el.className = `cp-overlay mi-screen mx-screen cx-screen cx-${kind}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
        el.innerHTML = html; document.body.appendChild(el); cur = { kind, el };
        if (old) { old.el.inert = true; old.el.classList.remove('is-in'); setTimeout(() => old.el.remove(), 240); }
        requestAnimationFrame(() => el.classList.add('is-in'));
        return el;
    }
    const BG = '<canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="mx-grain"></div>';
    // fari: si disegnano solo quando cambiano i colori
    function lights(a, b) {
        const key = a + b; if (cur.lights === key) return; cur.lights = key;
        const P = window.HIL_PLAYER_STAGE.palette(a, b), bg = $$('.mx-bg'), next = bg[cur.bg = 1 - (cur.bg || 0)];
        window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(c => c.classList.toggle('is-on', c === next));
        cur.el.style.setProperty('--mx-ink', P.ink); cur.el.style.setProperty('--mx-base', P.base);
    }
    const teamLights = id => { const t = ROSTER_THEMES[id] || { primary: '#1e293b', secondary: '#0b1020' }; lights(t.primary, t.secondary); };
    // dito sull'area: precedente o successiva
    function swipe(h, step) { let x0 = null; h.onpointerdown = e => { x0 = e.clientX; }; h.onpointerup = e => { const d = x0 == null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); }; h.onpointercancel = () => { x0 = null; }; }

    // ------------------------------------------------------------------ 1. scelta della competizione
    function select() {
        const saves = X.readSaves().length;
        frame('select', `<div class="ap-live">${X.COMPS.map(c => `<div data-cx-photo="${c.id}" style="background-image:url('${asset(LOOK[c.id][0])}');background-position:${LOOK[c.id][1]}"></div>`).join('')}</div>${BG}<div class="ap-shade"></div>
            <header class="mx-top"><p>${esc(tr('Competizione'))}</p><h1>${esc(tr('Scegli la competizione'))}</h1></header>
            <section class="cx-about" aria-live="polite"></section>
            <nav class="cx-comps" aria-label="${esc(tr('Competizioni'))}">${X.COMPS.map((c, i) => `<button type="button" class="cx-comp" data-cx-comp="${i}"><i><img src="${asset(c.logo)}" alt=""></i><b>${esc(tr(c.short))}</b></button>`).join('')}</nav>
            <footer class="mx-tiles cx-t3">${tile('is-back', 'data-cx="back" data-keyback', 'back', tr('Menu'))}${tile('', 'data-cx="saves"', 'save', tr('Stagioni salvate'), ' ')}${tile('is-go', 'data-cx="go" data-focus', 'go', tr('Avanti'), tr('Scegli la squadra'))}</footer>`);
        const pick = i => {
            X.compIdx = i; const c = X.COMPS[i], [, , a, b] = LOOK[c.id];
            $$('[data-cx-comp]').forEach((t, k) => { t.classList.toggle('is-on', k === i); t.setAttribute('aria-pressed', k === i); });
            $$('[data-cx-photo]').forEach(p => p.classList.toggle('is-on', p.dataset.cxPhoto === c.id));
            lights(a, b);
            $('.cx-about').innerHTML = `<div class="cx-plate"><img src="${asset(c.logo)}" alt=""></div><h2>${esc(tr(c.name))}</h2><p>${esc(tr(c.desc))}</p><div class="cx-facts">${c.facts().map(([v, l]) => `<div><b>${esc(tr(v))}</b><span>${esc(tr(l))}</span></div>`).join('')}</div>`;
            $('[data-cx=go]').disabled = !c.active; $('[data-cx=go] span').textContent = tr(c.active ? 'Scegli la squadra' : 'Prossimamente');
        };
        const go = () => { if (X.COMPS[X.compIdx].active) show('teams'); };
        $$('[data-cx-comp]').forEach(b => { b.onclick = () => { const i = +b.dataset.cxComp; if (i === X.compIdx && b.classList.contains('is-on')) go(); else pick(i); }; });
        const s = $('[data-cx=saves]'); s.disabled = !saves; s.querySelector('span').textContent = saves === 1 ? tr('1 da riprendere') : saves ? tr('{0} da riprendere', saves) : tr('Nessuna');
        on('[data-cx=back]', X.exit); on('[data-cx=saves]', () => show('saves')); on('[data-cx=go]', go);
        const n = X.COMPS.length; swipe($('.cx-about'), d => pick((X.compIdx + d + n) % n));
        pick(X.compIdx); focus($('[data-cx=go]'));
    }

    // ------------------------------------------------------------------ 2. stagioni salvate
    function saves() {
        const list = X.readSaves().sort((a, b) => b.savedAt - a.savedAt); if (!list.length) { show('select'); return; }
        if (!list.some(s => s.id === chosenSave)) chosenSave = list[0].id;
        frame('saves', `${BG}<header class="mx-top"><p>${esc(tr('Competizione'))}</p><h1>${esc(tr('Stagioni salvate'))}</h1></header>
            <section class="mx-panel cx-panel"><div class="cx-saves cx-scroll" data-pager="y"></div></section><section class="tp-hero" aria-live="polite"></section>
            <footer class="mx-tiles cx-t3">${tile('is-back', 'data-cx="back" data-keyback', 'back', tr('Indietro'))}${tile('', 'data-cx="del"', 'bin', tr('Elimina'), ' ')}${tile('is-go', 'data-cx="go" data-focus', 'go', tr('Riprendi'), ' ')}</footer>`);
        const when = s => new Date(s.savedAt).toLocaleString((window.I18N && window.I18N.locale) || 'it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
        $('.cx-saves').innerHTML = list.map(s => `<button type="button" class="cx-save" data-cx-save="${s.id}">${crest(s.data.user)}<span><b>${esc(s.name)}</b><small>${esc(X.progressLabel(s.data))}</small></span><em>${esc(when(s))}</em></button>`).join('');
        const pick = id => {
            chosenSave = id; const s = list.find(x => x.id === id), d = s.data, c = X.compOf(d.comp);
            $$('[data-cx-save]').forEach(b => { b.classList.toggle('is-on', b.dataset.cxSave === id); b.setAttribute('aria-pressed', b.dataset.cxSave === id); });
            teamLights(d.user);
            $('.tp-hero').innerHTML = `<div class="tp-crest">${getClubLogoSVG(d.user, 'mx-crest')}</div><div class="tp-id"><h2 translate="no">${esc(full(d.user))}</h2><p>${esc(tr(c.short))} ${esc(d.season)}</p></div><div class="cx-where"><span class="cx-plate"><img src="${asset(c.logo)}" alt=""></span><b>${esc(X.progressLabel(d))}</b></div>`;
            const del = $('[data-cx=del]'); delete del.dataset.sure; del.querySelector('b').textContent = tr('Elimina'); del.querySelector('span').textContent = tr('La stagione scelta'); $('[data-cx=go] span').textContent = short(d.user);
        };
        $$('[data-cx-save]').forEach(b => { b.onclick = () => { if (b.classList.contains('is-on')) X.load(b.dataset.cxSave); else pick(b.dataset.cxSave); }; });
        on('[data-cx=back]', () => show('select')); on('[data-cx=go]', () => X.load(chosenSave));
        on('[data-cx=del]', () => { const b = $('[data-cx=del]'); if (!b.dataset.sure) { b.dataset.sure = 1; b.querySelector('b').textContent = tr('Confermi?'); b.querySelector('span').textContent = tr('Non si può annullare'); return; } X.remove(chosenSave); chosenSave = null; saves(); if (cur.kind === 'saves') focus($('[data-cx=go]')); });
        pick(chosenSave); focus($('[data-cx=go]'));
    }

    // ------------------------------------------------------------------ 3. scelta della squadra
    function teams() {
        const comp = X.COMPS[X.compIdx], all = X.compTeams(comp), leagues = [...new Set(all.map(id => club(id).league))];
        if (!all.includes(X.selectedTeam)) X.selectedTeam = all[0];
        const note = comp.id === 'coppa_italia' ? tr('Serie A e Serie B • cinque fasi da ottobre a marzo') : comp.id === 'wse' ? tr('Con le qualificate di Italia, Francia, Spagna e Repubblica Ceca • sede estratta a caso') : tr('Le altre {0} squadre sono guidate dalla CPU', all.length - 1);
        const start = { coppa_italia: 'Sorteggio', wse: 'Sorteggio' }[comp.id] || 'Inizia', what = { coppa_italia: 'Prima fase', wse: 'Gironi' }[comp.id] || 'Nuova stagione';
        frame('teams', `${BG}<header class="mx-top"><p>${esc(tr(comp.short))} ${esc(X.seasonLabel())}</p><h1>${esc(tr('Scegli la tua squadra'))}</h1></header>
            <section class="mx-panel tp-panel"><div class="tp-leagues" role="group" aria-label="${esc(tr('Lega'))}"></div><div class="tp-grid"></div><p class="cx-note">${esc(note)}</p></section><section class="tp-hero" aria-live="polite"></section>
            <footer class="mx-tiles cx-t3 cx-tt">${tile('is-back', 'data-cx="back" data-keyback', 'back', tr('Indietro'))}<div class="kp-turn">${arrow(-1, 'data-cx-step', 'Squadra precedente')}<div><b data-cx-name translate="no"></b><small data-cx-n></small></div>${arrow(1, 'data-cx-step', 'Squadra successiva')}</div>${tile('is-go', 'data-cx="go" data-focus', 'go', tr(start), tr(what))}</footer>`);
        let lg = club(X.selectedTeam).league;
        const inLg = () => all.filter(id => club(id).league === lg);
        const hero = () => {
            const c = club(X.selectedTeam), R = X.ratingOf(c.id), k = (v, l) => `<div class="mx-kpi"><b>${v}</b><span>${esc(tr(l))}</span><i><u style="width:${v}%"></u></i></div>`;
            teamLights(c.id);
            $('.tp-hero').innerHTML = `<div class="tp-crest">${getClubLogoSVG(c.id, 'mx-crest')}</div><div class="tp-id"><h2 translate="no">${esc(c.name)}</h2><p>${flag(c.country)} ${esc(tr(TEAM_DATA.leagueOf(c.league).name))} • <span translate="no">${esc(X.arenaTitle(c.id))}</span></p></div><div class="tp-kpis">${k(R.off, 'Attacco')}${k(R.def, 'Difesa')}${k(R.goa, 'Portiere')}</div>`;
            cur.el.classList.remove('is-turn');
        };
        const mark = first => {
            const L = inLg();
            $$('[data-cx-team]').forEach(b => { const s = b.dataset.cxTeam === X.selectedTeam; b.classList.toggle('is-on', s); b.setAttribute('aria-pressed', s); if (s) b.scrollIntoView({ block: 'nearest' }); });
            $('[data-cx-name]').textContent = short(X.selectedTeam); $('[data-cx-n]').textContent = tr('{0} di {1}', L.indexOf(X.selectedTeam) + 1, L.length);
            clearTimeout(timer); if (first) hero(); else { cur.el.classList.add('is-turn'); timer = setTimeout(hero, 150); }
        };
        const pick = id => { if (id === X.selectedTeam) return; X.selectedTeam = id; mark(); };
        const step = d => { const L = inLg(); pick(L[(L.indexOf(X.selectedTeam) + d + L.length) % L.length]); };
        const grid = first => {
            const L = inLg(), box = $('.tp-leagues'); box.hidden = leagues.length < 2;
            box.innerHTML = leagues.map(l => { const D = TEAM_DATA.leagueOf(l); return `<button type="button" class="tp-lg${l === lg ? ' is-on' : ''}" data-cx-lg="${esc(l)}" aria-pressed="${l === lg}">${flag(D.country)}${esc(tr(D.name))}</button>`; }).join('');
            $('.tp-grid').classList.toggle('is-big', L.length <= 12);
            $('.tp-grid').innerHTML = L.map(id => `<button type="button" class="tp-club" data-cx-team="${id}"><i>${getClubLogoSVG(id, 'mx-crest')}</i>${name(id)}</button>`).join('');
            $$('[data-cx-lg]').forEach(b => { b.onclick = () => { if (b.dataset.cxLg === lg) return; lg = b.dataset.cxLg; X.selectedTeam = inLg()[0]; grid(); focus($('.tp-lg.is-on')); }; });
            $$('[data-cx-team]').forEach(b => { b.onclick = () => pick(b.dataset.cxTeam); });
            mark(first);
        };
        $$('[data-cx-step]').forEach(b => { b.onclick = () => step(+b.dataset.cxStep); });
        on('[data-cx=back]', () => show('select')); on('[data-cx=go]', () => { reset(); X.start(X.selectedTeam); });
        swipe($('.tp-hero'), step); grid(true); focus($('[data-cx=go]'));
    }

    // ------------------------------------------------------------------ 4. la stagione
    const kind = () => (X.isWse() ? 'wse' : X.isCup2() ? 'cup2' : X.isCup() ? 'cup' : 'league');
    const VIEWS = {
        league: () => [['table', 'table', 'Classifica'], ['ko', 'ko', 'Play-off'], ['games', 'games', 'Partite']],
        cup2: () => [['ko', 'ko', 'Fasi'], ['games', 'games', 'Partite']],
        cup: () => [['ko', 'ko', 'Tabellone'], ['games', 'games', 'Partite']],
        wse: () => [['groups', 'table', 'Gironi'], ['ko', 'ko', 'Fase finale'], ['teams', 'teams', 'Squadre'], ['games', 'games', 'Partite']]
    };
    // sezione da cui si parte: quella della fase in corso
    const startView = () => { const s = X.state; return kind() === 'league' ? (s.phase === 'regular' ? 'table' : 'ko') : kind() === 'wse' ? (s.phase === 'groups' ? 'groups' : 'ko') : 'ko'; };
    const mine = id => id === X.state.user;
    const has = f => f && (mine(f.home) || mine(f.away));
    const extra = r => (!r ? '' : r.type === 'OT' ? tr('supplementare') : r.type === 'SO' ? (r.so ? tr('rigori {0}-{1}', r.so[0], r.so[1]) : tr('rigori')) : '');
    const ab = it => { const k = it + ' (classifica)', s = tr(k); return s === k ? it : s; };

    // classifica: la stessa per il campionato e per i gironi
    function rowsHtml(rows, zone, small) {
        const col = small ? ['pg', 'v', 'vs', 'ps', 'p'] : ['pg', 'v', 'vs', 'ps', 'p', 'gf', 'gs'], T = { pg: 'PG', v: 'V', vs: 'VS', ps: 'PS', p: 'P', gf: 'GF', gs: 'GS' };
        const H = { vs: 'Vittorie al supplementare o ai rigori', ps: 'Sconfitte al supplementare o ai rigori' };
        return `<table class="cx-table" style="--n:${rows.length + 1}"><thead><tr><th></th><th class="l">${esc(tr('Squadra'))}</th>${col.map(k => `<th class="k-${k}"${H[k] ? ` title="${esc(tr(H[k]))}"` : ''} translate="no">${k === 'gf' || k === 'gs' ? T[k] : esc(ab(T[k]))}</th>`).join('')}<th translate="no">${esc(ab('DR'))}</th><th translate="no">${esc(ab('PT'))}</th></tr></thead>
            <tbody>${rows.map((r, i) => `<tr class="${mine(r.id) ? 'is-me ' : ''}${zone(r, i)}"><td class="pos">${i + 1}</td><td class="l"><span>${crest(r.id)}${name(r.id)}</span></td>${col.map(k => `<td class="k-${k}">${r[k]}</td>`).join('')}<td>${r.gf - r.gs > 0 ? '+' : ''}${r.gf - r.gs}</td><td class="pts">${r.pts}</td></tr>`).join('')}</tbody></table>`;
    }
    const legend = list => `<p class="cx-legend">${list.filter(Boolean).map(([c, t]) => `<span${c ? ` class="${c}"` : ''}>${esc(t)}</span>`).join('')}</p>`;
    function tableView() {
        const s = X.state, rows = X.standings(), nPo = X.playoffTeams(), po = X.playoutCfg(), low = po ? po.teams : s.relegate || 0;
        return `<div class="cx-scroll cx-fill" data-pager="y">${rowsHtml(rows, (r, i) => (i < nPo ? 'z-up' + (i === nPo - 1 ? ' cut' : '') : low && i >= rows.length - low ? 'z-down' : ''))}</div>
            ${legend([['z-up', tr('Play-off, prime {0}', nPo)], po && ['z-down', tr('{0}: chi perde va in {1}', tr(po.label), po.down)], !po && s.relegate ? ['z-down', tr('Retrocessione in Serie B')] : null, ['', tr('Vittoria 3 punti, 2 dopo i regolamentari; sconfitta dopo i regolamentari 1')]])}`;
    }

    // tabelloni: colonne di incontri. Un incontro ha due righe [squadra, sigla, punteggio] oppure è da definire
    function box(o) {
        if (!o.rows) return `<div class="cx-box is-tbd">${o.label ? `<small>${esc(o.label)}</small>` : ''}<p>${esc(tr('Da definire'))}</p></div>`;
        return `<div class="cx-box${o.rows.some(r => mine(r[0])) ? ' is-me' : ''}${o.big ? ' is-final' : ''}">${o.label ? `<small>${esc(o.label)}</small>` : ''}${o.rows.map(([id, seed, n]) => `<p class="${o.win ? (o.win === id ? 'won' : 'out') : ''}"><em>${esc(seed)}</em>${crest(id)}${name(id)}<strong>${n === '' || n == null ? '' : esc(n)}</strong></p>`).join('')}${o.note ? `<small class="b">${esc(o.note)}</small>` : ''}</div>`;
    }
    const bracket = (cols, cls) => `<div class="cx-ko cx-scroll ${cls || ''}" style="--c:${cols.length}">${cols.map(c => `<section><h3>${esc(c.title)}</h3><div class="n${c.boxes.length}">${c.boxes.join('')}</div></section>`).join('')}</div>`;
    const game = (f, seed, o) => { const r = f.result; return box(Object.assign({ rows: [[f.home, seed(f.home), r ? r.hg : ''], [f.away, seed(f.away), r ? r.ag : '']], win: r && X.winnerOf(f), note: o && o.label ? '' : extra(r) }, o, o && o.label && extra(r) ? { label: `${o.label} • ${extra(r)}` } : null)); };
    const podium = (a, b) => `<div class="cx-pod"><p>${ord(1)}${crest(a)}${name(a)}</p><p>${ord(2)}${crest(b)}${name(b)}</p></div>`;
    function leagueKo() {
        const s = X.state, plan = X.poPlan(), po = s.playoffs, table = po ? null : X.standings().map(r => r.id);
        const seed = id => (po ? X.seedOf(id) : table.indexOf(id) + 1), pc = X.playoutCfg();
        const ser = (z, o) => { const w = X.seriesWins(z); return box(Object.assign({ rows: [[z.hi, seed(z.hi), w[0]], [z.lo, seed(z.lo), w[1]]], win: X.seriesWinner(z) }, o)); };
        const cols = plan.rounds.map((rd, ri) => {
            const list = po ? po.series[ri] : null, boxes = [];
            for (let k = 0; k < plan.slots[ri]; k++) boxes.push(list && list[k] ? ser(list[k], { big: ri === plan.rounds.length - 1 }) : !po && ri === 0 && plan.pairs[k] ? box({ rows: plan.pairs[k].map(i => [table[i], i + 1, '']) }) : box({}));
            const byes = ri === 0 ? (po ? po.byes || [] : plan.byes.map(i => table[i])) : [];
            byes.forEach(id => boxes.push(`<div class="cx-box${mine(id) ? ' is-me' : ''}"><small>${esc(tr('Già in {0}', tr((plan.rounds[1] || {}).label || 'semifinale').toLowerCase()))}</small><p><em>${seed(id)}</em>${crest(id)}${name(id)}<strong></strong></p></div>`));
            return { title: `${tr(rd.label)} • ${tr('al meglio di {0}', rd.bestOf)}`, boxes };
        });
        const pl = X.playoutOf(), low = pc && !po ? table.slice(-pc.teams) : null;
        if (pc) cols[cols.length - 1].boxes.push(`<div class="cx-out"><h3>${esc(tr(pc.label))}</h3>${pl ? ser(pl, { note: tr('Chi perde va in {0}', pc.down) }) : box({ rows: low.map(id => [id, seed(id), '']), note: tr('Chi perde va in {0}', pc.down) })}</div>`);
        return `${bracket(cols)}${po ? '' : legend([['', tr('Gli incontri se la stagione regolare finisse oggi')]])}`;
    }
    function oldCupKo() {
        const cup = X.state.cup, s = X.state;
        const cols = X.CUP_ROUNDS.map((rd, ri) => ({ title: tr(rd.label), boxes: Array.from({ length: [4, 2, 1][ri] }, (_, k) => { const g = cup.rounds[ri] && cup.rounds[ri][k]; return g ? game(g, () => '', { big: ri === 2 }) : box({}); }) }));
        if (s.champion) cols[2].boxes.push(podium(s.champion, s.runnerUp));
        return bracket(cols);
    }
    function cupView() {
        const s = X.state, cup = s.cup, P = C().PHASES, p = cupPhase == null ? C().currentPhase(cup) : cupPhase, ph = P[p], fx = cup.turns.filter(t => t.p === p), games = fx.reduce((a, t) => a.concat(t.fixtures), []);
        const isA = id => cup.entry.p3.includes(id) || cup.entry.p4.includes(id), cat = id => (isA(id) ? 'A' : 'B'), when = f => (f.result ? X.arenaTitle(f.venue || f.home) : `${C().kickoff(cup, f).label} • ${X.arenaTitle(f.venue || f.home)}`);
        const chips = ids => `<div class="cx-chips">${ids.map(id => `<span class="${mine(id) ? 'is-me' : ''}">${crest(id)}${name(id)}</span>`).join('')}</div>`;
        const nav = `<div class="cx-steps" role="group" aria-label="${esc(tr('Fasi'))}">${P.map((x, i) => `<button type="button" class="tp-lg${i === p ? ' is-on' : ''}" data-cx-phase="${i}" aria-pressed="${i === p}">${esc(tr(x.label))}<small>${esc(C().phaseDates(cup, i))}</small></button>`).join('')}</div>`;
        let body;
        if (cup.skipped[p]) body = `<p class="cx-empty">${esc(tr('Fase non disputata: tutte le squadre passano al turno successivo'))}</p>`;
        else if (!fx.length) body = `<div class="cx-soon">${{
            1: `<h3>${esc(tr('Le 14 qualificate della prima fase in gare secche: passano in 7'))}</h3>`,
            2: `<h3>${esc(tr('Entrano le 4 eliminate ai quarti dei play-off scudetto e la vincitrice dei play-out'))}</h3>${chips(cup.entry.p3)}<p>${esc(tr('con le 7 qualificate della seconda fase'))}</p>`,
            3: `<h3>${esc(tr('Entrano le 4 semifinaliste dello scudetto della stagione precedente'))}</h3>${chips(cup.entry.p4)}<p>${esc(tr('contro le 4 vincitrici dei gironi della terza fase'))}</p>`,
            4: `<h3>${esc(tr('Le 4 vincitrici della quarta fase in sede unica: semifinali il sabato, finale la domenica'))}</h3>`
        }[p] || ''}</div>`;
        else if (ph.kind === 'groups') {
            const pass = p === 0 ? new Set(C().p1Ranking(cup).slice(0, 14).map(r => r.id)) : null, G = cup.groups[p];
            body = groupsHtml(G.map(g => ({ title: tr('Girone {0}', g.id), where: X.arenaTitle(g.venue), rows: C().groupTable(cup, p, g.id) })), (r, i) => ((pass ? pass.has(r.id) : i === 0) ? 'z-up' : ''))
                + legend([['z-up', p === 0 ? tr('Passano le migliori 14, per posizione nel girone e poi per punti') : tr('Passa la prima di ogni girone')]]);
        } else if (ph.kind === 'ko') body = bracket([{ title: `${tr('Gara secca')} • ${C().phaseDates(cup, p)}`, boxes: games.map(f => game(f, cat, { label: when(f) })) }], 'is-list') + ((cup.byes[p] || []).length ? `<div class="cx-bye"><span>${esc(tr('Qualificate direttamente'))}</span>${chips(cup.byes[p])}</div>` : '');
        else {
            const col = (r, n, t) => { const x = fx.find(q => q.r === r); return { title: t, boxes: Array.from({ length: n }, (_, i) => (x && x.fixtures[i] ? game(x.fixtures[i], cat, { label: C().kickoff(cup, x.fixtures[i]).label, big: r === 1 }) : box({}))) }; };
            const cols = [col(0, 2, `${tr('Semifinali')} • ${tr('Sabato')}`), col(1, 1, `${tr('Finale')} • ${tr('Domenica')}`)];
            if (cup.done) cols[1].boxes.push(podium(cup.champion, cup.runnerUp));
            body = bracket(cols, 'is-f4') + legend([['', `${tr('Sede unica')}: ${X.arenaTitle(cup.host)}`]]);
        }
        return nav + body.replace(/play-(?=off|out)/g, 'play\u2011');
    }
    const groupsHtml = (list, zone) => `<div class="cx-groups cx-scroll g${list.length}" data-pager="y">${list.map(g => `<section><h3>${esc(g.title)}${g.where ? `<small translate="no">${esc(g.where)}</small>` : ''}</h3>${rowsHtml(g.rows, zone, true)}</section>`).join('')}</div>`;
    function wseGroups() {
        const s = X.state, thirds = s.format === 12 && s.ko.seeds ? s.ko.seeds.slice(6) : [];
        return groupsHtml(s.groups.map((g, i) => ({ title: tr('Girone {0}', g.id), rows: W().groupTable(s, i) })), (r, i) => (i < 2 || thirds.includes(r.id) ? 'z-up' : ''))
            + legend([['z-up', s.format === 8 ? tr('Prime due in semifinale') : tr('Ai quarti le prime due e le due migliori terze')], ['', s.format === 8 ? tr('3ª e 4ª giocano per il 5°-8° posto') : tr('Le altre giocano per il 9°-12° posto')]]);
    }
    function wseKo() {
        const s = X.state, K = W()._ko, grp = id => s.groups[W().groupOfTeam(s, id)].id;
        const cols = K.KO[s.format].map((st, k) => {
            const list = s.ko.stages[k], t = K.TURNS[s.format].find(x => x.k === k), order = st.map((sp, i) => ({ sp, i })).sort((a, b) => K.KO_ORDER[a.sp.t] - K.KO_ORDER[b.sp.t] || a.i - b.i);
            return { title: `${tr(K.STAGE_LABEL[s.format][k])} • ${tr(W().WEEKDAY[t.d])}`, boxes: order.map(({ sp, i }) => { const f = list && list[i], label = tr(W().GAME_LABEL[sp.t]); return f && f.home && f.away ? game(f, grp, { label, big: sp.t === 'F' }) : box({ label }); }) };
        });
        if (s.ranking) cols.push({ title: tr('Classifica finale'), boxes: [`<ol class="cx-rank">${s.ranking.map((id, i) => `<li class="${mine(id) ? 'is-me' : ''}"><em>${i + 1}</em>${crest(id)}${name(id)}</li>`).join('')}</ol>`] });
        return bracket(cols, 'is-wse');
    }
    const wseTeams = () => `<div class="cx-entries cx-scroll" data-pager="y">${X.state.entries.map(e => `<div class="${mine(e.id) ? 'is-me' : ''}">${crest(e.id)}<span><b translate="no">${esc(full(e.id))}</b><small>${esc(W().reasonLabel(e))}</small></span><em>${esc(X.state.groups[W().groupOfTeam(X.state, e.id)].id)}</em></div>`).join('')}</div>`;

    // partite: un turno alla volta, dal primo a quello in corso (il campionato mostra tutto il calendario)
    function turns() {
        const s = X.state, k = kind(), out = []; let now = 0;
        if (k === 'league') {
            s.rounds.forEach((r, i) => out.push({ title: tr('Giornata {0} di {1}', i + 1, s.rounds.length), games: r.fixtures.map(f => ({ f })), bye: r.bye }));
            now = s.roundIdx;
            if (s.playoffs) {
                const po = s.playoffs; if (s.phase === 'playoff') X.turnFixtures();
                for (let t = 0; t <= po.turnNo; t++) {
                    const games = []; let title = '';
                    po.series.forEach((list, ri) => list.forEach(z => z.games.filter(g => g.turn === t).forEach(f => { title = tr(X.poRounds()[ri].label); games.push({ f, note: tr('Gara {0}', f.n) }); })));
                    if (po.playout) po.playout.games.filter(g => g.turn === t).forEach(f => { title = title || tr(X.playoutCfg().label); games.push({ f, head: tr(X.playoutCfg().label), note: tr('Gara {0}', f.n) }); });
                    if (games.length) out.push({ title, sub: tr('Play-off'), games });
                }
                now = out.length - 1;
            }
        } else if (k === 'cup2') { s.cup.turns.forEach(t => out.push({ title: C().stageTitle(s.cup, t), games: t.fixtures.map(f => ({ f, head: f.g ? tr('Girone {0}', f.g) : f.t ? tr(f.t === 'F' ? 'Finale' : 'Semifinali') : '' })) })); now = Math.min(s.cup.turn, out.length - 1); }
        else if (k === 'cup') { s.cup.rounds.forEach((r, i) => out.push({ title: tr(X.cupRoundLabel(i)), games: r.map(f => ({ f })) })); now = s.cup.round; }
        else {
            const K = W()._ko;
            K.TURNS[s.format].forEach(t => { const g = K.turnGames(s, t); if (g.length) out.push({ title: t.g != null ? tr('Gironi, giornata {0} di {1}', t.g + 1, 3) : tr(K.STAGE_LABEL[s.format][t.k]), games: g.map(f => ({ f, head: f.gr != null ? tr('Girone {0}', s.groups[f.grp].id) : tr(W().GAME_LABEL[f.t]) })) }); });
            now = Math.min(s.turn, out.length - 1);
        }
        return { list: out, now: Math.min(now, out.length - 1) };
    }
    function gamesView() {
        const T = turns(), i = turn == null ? T.now : Math.max(0, Math.min(T.list.length - 1, turn)), t = T.list[i], live = i === T.now && X.state.phase !== 'done'; turn = i;
        let prev = '';
        const row = ({ f, head, note }) => {
            const r = f.result, w = X.winnerOf(f), h = head && head !== prev ? `<h3>${esc(head)}</h3>` : ''; if (head) prev = head;
            const sub = r ? extra(r) || note || '' : live ? X.fixtureKickoff(f).label : note || '';
            return `${h}<div class="cx-game${has(f) ? ' is-me' : ''}"><span class="h${w && w !== f.home ? ' out' : ''}">${name(f.home)}${crest(f.home)}</span><strong>${r ? `${r.hg} - ${r.ag}` : `<i>–</i>`}${sub ? `<small>${esc(sub)}</small>` : ''}</strong><span class="a${w && w !== f.away ? ' out' : ''}">${crest(f.away)}${name(f.away)}</span></div>`;
        };
        const done = t.games.every(g => g.f.result), n = t.games.length;
        return `<div class="kp-turn cx-turn">${arrow(-1, 'data-cx-turn', 'Turno precedente')}<div><b>${esc(t.title)}</b><small>${esc(live ? tr('In programma') : done ? tr('Risultati') : tr('Da giocare'))}</small></div>${arrow(1, 'data-cx-turn', 'Turno successivo')}</div>
            <div class="cx-games cx-scroll${n > 8 ? ' is-many' : ''}" data-pager="y">${t.games.map(row).join('')}${t.bye ? `<p class="cx-rest">${esc(tr('Riposa: {0}', short(t.bye)))}</p>` : ''}</div>`;
    }

    // la prossima partita, oppure perché non si gioca
    function idle() {
        const s = X.state, k = kind();
        if (k === 'cup2') return tr(...C().idleReason(s.cup, s.user));
        if (k === 'cup') return tr('Eliminati dalla coppa');
        if (k === 'wse') { const p = W().finalPlace(s, s.user); return p ? tr('Torneo concluso • {0} posto', ord(p)) : tr('Turno di riposo'); }
        if (s.phase !== 'playoff') return tr('Turno di riposo');
        const z = X.currentPoSeries().find(x => x.hi === s.user || x.lo === s.user), pl = X.playoutOf();
        if (z && X.seriesWinner(z) === s.user) return tr('Serie vinta • in attesa');
        if (s.playoffs.round === 0 && (s.playoffs.byes || []).includes(s.user)) return tr('Già in {0} • in attesa', tr((X.poRounds()[1] || {}).label || 'semifinale').toLowerCase());
        if (pl && (pl.hi === s.user || pl.lo === s.user)) return X.playoutLoser() === s.user ? tr('Retrocessi in {0}', X.playoutCfg().down) : tr('Salvezza conquistata');
        return tr(s.playoffs.seeds.includes(s.user) ? 'Eliminati dai play-off' : 'Fuori dai play-off');
    }
    function stage(f) {
        const s = X.state, k = kind();
        if (s.phase === 'done') return tr(k === 'league' ? 'Stagione conclusa' : k === 'wse' ? 'Torneo concluso' : 'Coppa conclusa');
        if (k === 'wse') return f ? W().gameLabel(s, f) : W().stageTitle(s);
        if (k === 'cup2') return f ? C().gameLabel(s.cup, f) : C().stageTitle(s.cup);
        if (k === 'cup') return tr(X.cupRoundLabel(s.cup.round));
        if (s.phase === 'regular') return tr('Giornata {0} di {1}', s.roundIdx + 1, s.rounds.length);
        const z = X.seriesOfTeam(s.user); return tr(z && z.playout ? X.playoutCfg().label : X.poRounds()[s.playoffs.round].label) + (f && f.n ? ` • ${tr('Gara {0}', f.n)}` : '');
    }
    function heroHtml(f) {
        const s = X.state;
        if (s.phase === 'done') return `<div class="tp-crest">${getClubLogoSVG(s.champion, 'mx-crest')}</div><div class="tp-id"><h2 translate="no">${esc(full(s.champion))}</h2><p>${esc(title())}</p></div>`;
        if (!f) return `<div class="tp-crest">${getClubLogoSVG(s.user, 'mx-crest')}</div><div class="tp-id"><h2>${esc(idle())}</h2><p>${esc(tr('Le partite di questo turno le gioca la CPU'))}</p></div>`;
        const ctx = X.matchContext(f.home, f.away), a = ctx.teams[f.home], b = ctx.teams[f.away], ra = X.ratingOf(f.home), rb = X.ratingOf(f.away), rows = [];
        const form = l => (l.length ? `<span class="cx-form">${l.map(x => `<i class="${x === 'W' ? 'w' : 'l'}">${esc(ab(x === 'W' ? 'V' : 'P'))}</i>`).join('')}</span>` : '–');
        if (ctx.series) rows.push([ctx.series.wins[f.home], 'Serie', ctx.series.wins[f.away]]);
        if (a.pg && b.pg) rows.push([ord(a.pos), 'Posizione', ord(b.pos)], [a.pts, 'Punti', b.pts]);
        if (a.form.length || b.form.length) rows.push([form(a.form), 'Ultime partite', form(b.form)]);
        [['off', 'Attacco'], ['def', 'Difesa'], ['goa', 'Portiere']].forEach(([k, l]) => { if (rows.length < 3) rows.push([ra[k], l, rb[k]]); });
        const venue = X.isWse() ? s.venue : X.arenaOf(f.venue || f.home), ko = X.fixtureKickoff(f), side = (id, l) => `<div class="${mine(id) ? 'is-me' : ''}"><div class="tp-crest">${getClubLogoSVG(id, 'mx-crest')}</div>${name(id)}<small>${esc(tr(l))}</small></div>`;
        return `<h2 class="cx-when">${esc(stage(f))}</h2><div class="cx-duel">${side(f.home, 'Casa')}${side(f.away, 'Ospiti')}</div>
            <dl class="cx-vs">${rows.map(([x, l, y]) => `<div><dd>${x}</dd><dt>${esc(tr(l))}</dt><dd>${y}</dd></div>`).join('')}</dl>
            <div class="cx-venue" style="background-image:url('${arenaPhoto(venue)}')"><b translate="no">${esc((ARENA_CATALOG[venue] || {}).shortTitle || venue)}</b><span>${esc(ko.label)}</span></div>`;
    }
    const title = () => { const s = X.state, k = kind(); return k === 'wse' ? tr("Campione d'Europa") : k === 'league' ? tr(X.L(s).title) : tr('Vince la Coppa Italia'); };
    function hub(keep) {
        const s = X.state, k = kind(), c = X.compOf(s.comp), V = VIEWS[k](); if (!V.some(v => v[0] === view)) view = startView();
        const f = X.userFixture(), done = s.phase === 'done';
        const el = frame('hub', `${BG}<header class="mx-top cx-top"></header><section class="mx-panel cx-panel"></section><section class="tp-hero cx-hero" aria-live="polite"></section><footer class="mx-tiles cx-hub-tiles"></footer>`);
        teamLights(s.user);
        $('.cx-top').innerHTML = `<span class="cx-plate"><img src="${asset(c.logo)}" alt=""></span><div><p>${esc(tr(c.short))} ${esc(s.season)}</p><h1 translate="no">${esc(full(s.user))}</h1></div>`;
        $('.cx-hero').innerHTML = heroHtml(f); $('.cx-hero').classList.toggle('is-match', !!f && !done);
        const T = $('.cx-hub-tiles'); T.style.setProperty('--v', V.length);
        T.innerHTML = tile('is-back', 'data-cx="exit" data-keyback', 'back', tr('Esci'), tr('Stagione salvata'))
            + V.map(([id, ic, l]) => tile('cx-nav' + (id === view ? ' is-on' : ''), `data-cx-view="${id}" aria-pressed="${id === view}"`, ic, tr(l))).join('')
            + (f && !done ? tile('cx-sim', 'data-cx="sim"', 'sim', tr('Simula'), tr('Solo il risultato')) : '')
            + (done ? tile('is-go', 'data-cx="cup" data-focus', 'cup', tr('Premiazione'), short(s.champion)) : f ? tile('is-go', 'data-cx="play" data-focus', 'go', tr('Gioca'), `${short(f.home)} - ${short(f.away)}`) : tile('is-go', 'data-cx="sim" data-focus', 'sim', tr('Simula il turno'), stage()));
        T.classList.toggle('no-sim', !f || done);
        $$('[data-cx-view]').forEach(b => { b.onclick = () => { if (b.dataset.cxView === view) return; view = b.dataset.cxView; turn = null; cupPhase = null; hub(`[data-cx-view=${view}]`); }; });
        on('[data-cx=exit]', X.exit); on('[data-cx=play]', X.play); on('[data-cx=cup]', X.premiazione); on('[data-cx=sim]', () => { turn = null; cupPhase = null; X.simulate(); });
        body(); el.classList.toggle('is-wide', k === 'wse' && view === 'ko');
        focus($(typeof keep === 'string' ? keep : '[data-focus]'));
    }
    const panelHtml = k => (view === 'table' ? tableView() : view === 'games' ? gamesView() : view === 'groups' ? wseGroups() : view === 'teams' ? wseTeams() : k === 'league' ? leagueKo() : k === 'cup2' ? cupView() : k === 'cup' ? oldCupKo() : wseKo());
    // una sezione della stagione s senza la sua schermata, per Hockey Manager: { html, turn: turno mostrato, turns: quanti sono }
    function section(s, x, v, o) {
        const was = [X, view, turn, cupPhase]; X = x; view = v; turn = o.turn; cupPhase = o.phase;
        try { return window.Competition.engine.on(s, () => ({ html: panelHtml(kind()), turn, turns: v === 'games' ? turns().list.length : 0 })); } finally { [X, view, turn, cupPhase] = was; }
    }
    function body() {
        const k = kind(), p = $('.cx-panel');
        p.innerHTML = panelHtml(k);
        cur.el.dataset.v = view;
        $$('[data-cx-turn]').forEach(b => { const d = +b.dataset.cxTurn, n = turns().list.length; b.disabled = turn + d < 0 || turn + d >= n; b.onclick = () => { turn += d; body(); const x = $(`[data-cx-turn="${d}"]`); focus(x.disabled ? $(`[data-cx-turn="${-d}"]`) : x); }; });
        $$('[data-cx-phase]').forEach(b => { b.onclick = () => { cupPhase = +b.dataset.cxPhase; body(); focus($(`[data-cx-phase="${cupPhase}"]`)); }; });
        // la propria squadra sempre in vista, e nei tabelloni il turno in corso
        const box = $('.cx-scroll'), me = box && box.querySelector('.is-me'); const st = $('.cx-steps .is-on'); if (st) st.parentElement.scrollLeft = st.offsetLeft - 40;
        // elenchi a pagine (telefoni): si apre quella con la propria squadra
        if (window.UIKit && window.UIKit.scanPagers) window.UIKit.scanPagers(cur.el);
        const pg = box && box._ukPager; if (pg) { pg.refresh(true); if (pg.pages.length > 1) { if (me) pg.showItem(me); return; } }
        if (box && me && (box.scrollHeight > box.clientHeight + 2 || box.scrollWidth > box.clientWidth + 2)) { const mes = box.querySelectorAll('.cx-box.is-me'), m = mes.length ? mes[mes.length - 1] : me.closest('.cx-groups section') || me, r = m.getBoundingClientRect(), q = box.getBoundingClientRect(); box.scrollTop += r.top - q.top - (m.matches('section') ? 0 : (q.height - r.height) / 2); box.scrollLeft += r.left - q.left - (q.width - r.width) / 2; }
    }

    // ------------------------------------------------------------------ 5. premiazione
    function champion() {
        const s = X.state, k = kind(), me = s.champion === s.user, c = X.compOf(s.comp), n = full(s.user), lost = X.playoutLoser && k === 'league' ? X.playoutLoser() : null, lines = [];
        const place = k === 'wse' ? W().placeOf(s, s.user) : 0;
        const msg = me ? tr({ wse: 'Quattro giorni da leggenda.', cup2: 'Da ottobre a marzo, fino alla Final Four.', cup: 'Gara secca dopo gara secca, fino in fondo.', league: 'Una stagione da ricordare.' }[k])
            : s.runnerUp === s.user ? tr('{0} chiude al 2° posto: finale persa, ma che cammino!', n) : k === 'wse' ? tr('{0} chiude la European League al {1} posto.', n, ord(place)) : k !== 'league' ? tr("{0} esce dalla coppa. Ci si riprova l'anno prossimo!", n)
            : lost === s.user ? tr('{0} perde il play-out e retrocede. Si riparte dalla {1}!', n, X.playoutCfg().down) : tr("{0} chiude la stagione. Ci si riprova l'anno prossimo!", n);
        const second = s.runnerUp || (k === 'league' ? (z => (z.hi === s.champion ? z.lo : z.hi))(s.playoffs.series[X.poRounds().length - 1][0]) : null);
        if (second) lines.push([tr('Finale persa'), second]); if (k === 'wse') lines.push([tr('3° posto'), s.ranking[2]]); if (lost) lines.push([tr('Retrocede'), lost]);
        const th = ROSTER_THEMES[s.champion] || {}, src = window.HIL_LINEUP_PHOTO ? window.HIL_LINEUP_PHOTO(th.photo) : 'assets/rosters_backgrounds/strip/' + th.photo;
        frame('champion', `<div class="ap-live"><div class="is-on" style="background-image:url('${src}');background-position:${th.focus || '50% 35%'}"></div></div>${BG}<div class="ap-shade"></div>
            <header class="mx-top cx-top"><span class="cx-plate"><img src="${asset(c.logo)}" alt=""></span><div><p>${esc(tr('Premiazione'))}</p><h1>${esc(tr(c.short))} ${esc(s.season)}</h1></div></header>
            <section class="cx-win"><div class="cx-big">${getClubLogoSVG(s.champion, 'mx-crest')}</div><h2 translate="no">${esc(full(s.champion))}</h2><h3>${esc(title())}</h3><p>${esc(msg)}</p>
                <ul>${lines.map(([l, id]) => `<li>${crest(id)}<span><small>${esc(l)}</small>${name(id)}</span></li>`).join('')}</ul></section>
            <footer class="mx-tiles cx-t2">${tile('is-back', 'data-cx="hub" data-keyback', 'table', tr(k === 'league' ? 'Classifica' : 'Tabellone'), tr('Rivedi la stagione'))}${tile('is-go', 'data-cx="menu" data-focus', 'go', tr('Fine'), tr('Torna al menu'))}</footer>`);
        teamLights(s.champion);
        on('[data-cx=hub]', () => { view = k === 'league' ? 'table' : 'ko'; show('hub'); }); on('[data-cx=menu]', X.exit); focus($('[data-focus]'));
    }

    // ------------------------------------------------------------------ 6. tiri di rigore (anche nelle amichevoli)
    function shootout({ home, guest, so, onDone }) {
        const row = (id, side) => `<div class="cx-so" data-side="${side}">${crest(id)}<div>${name(id)}<p></p></div><strong>0</strong></div>`;
        const old = cur; cur = null; opened = null; if (old) old.el.remove();
        frame('shootout', `${BG}<header class="mx-top"><p>${esc(tr('Parità dopo il supplementare'))}</p><h1>${esc(tr('Tiri di rigore'))}</h1></header>
            <section class="mx-panel cx-sos">${row(home, 'home')}${row(guest, 'guest')}</section>
            <footer class="mx-tiles cx-t2"><div class="cx-msg" role="status">${esc(tr('Si tira…'))}</div>${tile('is-go', 'data-cx="ok" data-focus disabled', 'go', tr('Continua'), ' ')}</footer>`);
        const th = id => (ROSTER_THEMES[id] || { primary: '#1e293b' }).primary; lights(th(home), th(guest));
        const el = cur.el, score = { home: 0, guest: 0 }, each = Math.max(5, Math.ceil(so.kicks.length / 2)); let i = 0;
        el.querySelectorAll('.cx-so p').forEach(p => { p.innerHTML = '<i></i>'.repeat(each); });
        const step = () => {
            if (!el.isConnected) return;
            if (i >= so.kicks.length) {
                const w = so.winner === 'home' ? home : guest, b = el.querySelector('[data-cx=ok]');
                el.querySelector('.cx-msg').innerHTML = `<b translate="no">${esc(full(w))}</b><span>${esc(tr('Vince ai rigori {0}-{1}', Math.max(so.home, so.guest), Math.min(so.home, so.guest)))}</span>`; el.querySelector(`[data-side=${so.winner === 'home' ? 'home' : 'guest'}]`).classList.add('is-win');
                b.disabled = false; focus(b); b.onclick = () => { close(); onDone({ home: so.home, guest: so.guest, winner: so.winner }); }; return;
            }
            const q = so.kicks[i++], r = el.querySelector(`[data-side=${q.side}]`), dot = r.querySelector('i:not([class])');
            dot.className = q.goal ? 'g' : 'm'; dot.textContent = q.goal ? '✓' : '✕'; if (q.goal) { r.querySelector('strong').textContent = ++score[q.side]; if (window.gameAudio && window.gameAudio.playGoalHorn) window.gameAudio.playGoalHorn(); }
            timer = setTimeout(step, 750);
        };
        timer = setTimeout(step, 700);
    }

    function toast(msg) { document.querySelectorAll('.cx-toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'cx-toast'; t.setAttribute('role', 'status'); t.textContent = tr(msg); document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
    function reset() { view = turn = cupPhase = null; }
    const SCREENS = { select, saves, teams, hub, champion };
    function show(n, x) { if (x) X = x; if (n !== 'hub') { turn = cupPhase = null; } else { const v = X.state; if (cur && cur.phase !== undefined && cur.phase !== v.phase) reset(); } opened = n; SCREENS[n](); if (n === 'hub') cur.phase = X.state.phase; }
    function close() { if (!cur) return; clearTimeout(timer); const { el } = cur; cur = null; opened = null; el.inert = true; el.classList.remove('is-in'); setTimeout(() => el.remove(), 240); }
    // cambio lingua: si ridisegna la schermata aperta (i testi composti non li ritraduce l'osservatore)
    window.addEventListener('hil:lang', () => { if (cur && opened) show(opened); });
    window.CompScreens = { show, section, shootout, toast, close, reset, view(v) { view = v; turn = cupPhase = null; hub(); }, phase(p) { cupPhase = p; body(); }, isOpen: () => !!cur };
})();
