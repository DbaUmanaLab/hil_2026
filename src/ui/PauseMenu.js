// Menu di pausa. La partita resta visibile dietro (riprese della regia, come oggi); in basso i pulsanti, le pagine si aprono sopra.
//
//   PauseMenu.open(P);  PauseMenu.close();  PauseMenu.refresh();  PauseMenu.back();      P = ponte con la partita (PAUSE_GAME in index.html)
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        go: '<path d="M7 4l13 8-13 8z"/>', exit: '<path d="M10 4H4v16h6M9 12h11M16 7l5 5-5 5"/>', replay: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>', lines: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
        tactics: '<path d="M4 4h16v16H4zM8 8h.01M14 7l3 3M17 7l-3 3M8 12v4c0 2 6 2 8-2"/>', stats: '<path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/>', options: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>', back: '<path d="M15 5l-7 7 7 7"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    let el = null, P = null, view = null, cat = 'off', shown = null, onAir = null;
    const $ = s => el.querySelector(s), $$ = s => el.querySelectorAll(s);

    const NAV = [['replay', 'replay', 'Replay', () => (P.canReplay() ? tr('Ultimi 15 secondi') : tr('Non disponibile'))], ['lines', 'lines', 'Cambio linea', () => tr('In pista la {0}', P.line() + 1)],
        ['tactics', 'tactics', 'Schemi di gioco', () => tr(window.HIL_TACTICS.byId[P.tactics().off].short)], ['stats', 'stats', 'Statistiche', () => tr('Partita e marcatori')], ['options', 'options', 'Opzioni', () => tr('Audio, grafica, comandi')]];

    function tiles() {
        const T = $('.pm-tiles'); T.classList.toggle('is-quit', view === 'quit');
        T.innerHTML = view === 'quit' ? tile('is-back', 'data-pm-close data-keyback data-focus', 'back', tr('Indietro'), tr('Resta in partita')) + tile('is-go', 'data-pm-quit', 'exit', tr('Esci dalla partita'), P.quitTo())
            : tile('is-back', 'data-pm="quit"', 'exit', tr('Esci'), P.quitTo()) + NAV.map(([id, ic, l, v]) => tile(id === view ? 'is-on' : '', `data-pm="${id}"${id === 'replay' && !P.canReplay() ? ' disabled' : ''}${['lines', 'tactics', 'stats'].includes(id) ? ` aria-expanded="${id === view}"` : ''}`, ic, tr(l), v())).join('')
            + tile('is-go', 'data-pm="resume" data-focus' + (view ? '' : ' data-keyback'), 'go', tr('Riprendi'), tr('Torna in pista'));
        $$('[data-pm]').forEach(b => { b.onclick = () => go(b.dataset.pm); });
        $$('.pm-tiles [data-pm-close]').forEach(b => { b.onclick = back; }); const q = $('[data-pm-quit]'); if (q) q.onclick = P.quit;
    }
    function go(id) {
        if (id === 'resume') { P.resume(); return; } if (id === 'replay') { P.replay(); return; } if (id === 'options') { P.options(() => focus($('[data-pm=options]'))); return; }
        if (view === id) { back(); return; }
        view = id; draw(); if (id === 'quit') focus($('[data-focus]')); else focus($(`[data-pm=${id}]`));
    }
    function back() { const v = view; view = null; draw(); focus($(`[data-pm=${v}]`)); }

    // punteggio: grande a pagina chiusa, compatto accanto alla pagina aperta
    function score() {
        const g = P.game(), side = s => `<div class="pm-team${g.user === s ? ' is-me' : ''}"><i>${getClubLogoSVG(g[s].id, 'mx-crest')}</i><b translate="no" data-abbr="${esc(g[s].abbr)}" style="--l:${Math.max(...g[s].name.split(/[\s-]/).map(w => w.length))}"><span>${esc(g[s].name)}</span></b><small>${esc(g.user === s ? tr('Tu') : 'CPU')}</small></div>`;
        // un giocatore per riga con tutti i suoi gol
        const goals = s => { const by = new Map(); g.scorers.filter(x => x.team === s).forEach(x => by.set(x.name, (by.get(x.name) || []).concat(x.when))); return `<ul class="pm-goals is-${s}">${[...by].slice(-6).map(([n, w]) => `<li><span translate="no">${esc(n)}</span><small>${esc(w.join(', '))}</small></li>`).join('')}</ul>`; };
        $('.pm-score').innerHTML = `${side('home')}<div class="pm-num"><strong>${g.home.score}<i></i>${g.guest.score}</strong><span>${esc(g.when)}</span></div>${side('guest')}${goals('home')}${goals('guest')}`;
    }

    const VIEW = {
        lines() {
            const L = P.lines(), G = P.goalies();
            const energy = v => `<div class="pm-en"><span>${esc(tr('Energia'))} <b>${v}%</b></span><i><u style="width:${v}%" class="${v > 55 ? 'hi' : v > 25 ? 'mid' : 'lo'}"></u></i></div>`;
            return [tr('Cambio linea'), P.linesNote(), `<div class="pm-lines">${L.map((l, i) => `<button type="button" class="pm-line${l.on ? ' is-on' : ''}${l.wait ? ' is-wait' : ''}" data-line="${i}" aria-pressed="${l.on}">
                <span class="n"><small>${esc(tr('Linea'))}</small><b>${i + 1}</b></span><span class="who" translate="no">${l.players.map(p => `<span><em>${esc(p.role)}</em><b>${esc(p.num)}</b>${esc(p.name)}</span>`).join('')}</span>${energy(l.energy)}<strong>${esc(tr(l.state))}</strong></button>`).join('')}
                ${G ? `<button type="button" class="pm-line is-goalie${G.wait ? ' is-wait' : ''}" data-goalie><span class="n"><small>${esc(tr('Portiere'))}</small><b>P</b></span><span class="who" translate="no"><span><em>${esc(tr('In porta'))}</em><b>${esc(G.on.num)}</b>${esc(G.on.name)}</span><span><em>${esc(tr('Panchina'))}</em><b>${esc(G.off.num)}</b>${esc(G.off.name)}</span></span><span class="pm-en">${esc(G.wait ? tr('Entra alla prossima interruzione: scegli di nuovo per annullare') : '')}</span><strong>${esc(tr(G.wait ? 'In attesa' : 'Cambia'))}</strong></button>` : ''}</div>`];
        },
        tactics() {
            const T = window.HIL_TACTICS, cur = P.tactics(), list = T.TACTICS[cat], see = T.byId[shown && T.byId[shown].cat === cat ? shown : cur[cat]], opp = P.oppTactics();
            return [tr('Schemi di gioco'), P.tacticsNote(), `<div class="pm-cats" role="group">${T.CATS.map(c => `<button type="button" class="pm-seg${c.key === cat ? ' is-on' : ''}" data-cat="${c.key}" aria-pressed="${c.key === cat}"><b>${esc(tr(c.label))}</b><small>${esc(tr(T.byId[cur[c.key]].short))}</small></button>`).join('')}</div>
                <div class="pm-boards" style="--n:${list.length}">${list.map(t => `<button type="button" class="pm-board${cur[cat] === t.id ? ' is-on' : ''}" data-tac="${t.id}" aria-pressed="${cur[cat] === t.id}">${T.svgDiagram(t)}<b>${esc(tr(t.short))}</b></button>`).join('')}</div>
                <p class="pm-desc"><b>${esc(tr(see.label))}</b>${esc(tr(see.desc))}</p><p class="pm-opp"><span>${esc(tr('Avversario'))}</span>${T.CATS.map(c => `<span>${esc(tr(c.label))} <b>${esc(tr(T.byId[opp[c.key]].short))}</b></span>`).join('')}</p>`];
        },
        stats() {
            const g = P.game(), rows = P.stats();
            return [tr('Statistiche'), P.statsNote(), `<div class="pm-stats"><header><b translate="no">${esc(g.home.name)}</b><b translate="no">${esc(g.guest.name)}</b></header>${rows.map(([l, a, b]) => { const t = a + b, w = t ? a / t * 100 : 50, sfx = /%/.test(l) ? '%' : ''; return `<div><b>${a}${sfx}</b><span>${esc(tr(l.replace(' %', '')))}</span><b>${b}${sfx}</b><i><u style="width:${w}%"></u><u></u></i></div>`; }).join('')}</div>`];
        },
        quit: () => [tr('Esci dalla partita?'), '', `<p class="pm-quit">${esc(P.quitText())}</p>`]
    };
    function panel() {
        const p = $('.pm-panel'); p.hidden = !view; el.dataset.v = view || ''; if (!view) return;
        const [t, sub, html] = VIEW[view]();
        p.innerHTML = `<div class="pm-head"><div><h2>${esc(t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${view === 'quit' ? '' : `<button type="button" class="pm-x" data-pm-close data-keyback aria-label="${esc(tr('Chiudi'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>`}</div><div class="pm-body">${html}</div>`;
        const x = p.querySelector('.pm-x'); if (x) x.onclick = back;
        const act = (s, f) => p.querySelectorAll(s).forEach(b => { b.onclick = () => { f(b); panel(); tiles(); }; });
        act('[data-line]', b => P.setLine(+b.dataset.line)); act('[data-goalie]', () => P.swapGoalie()); act('[data-cat]', b => { cat = b.dataset.cat; shown = null; }); act('[data-tac]', b => { P.setTactic(cat, b.dataset.tac); shown = null; });
        // descrizione dello schema su cui si passa, prima di sceglierlo
        p.querySelectorAll('[data-tac]').forEach(b => { b.onfocus = b.onpointerenter = () => { const t = window.HIL_TACTICS.byId[b.dataset.tac]; p.querySelector('.pm-desc').innerHTML = `<b>${esc(tr(t.label))}</b>${esc(tr(t.desc))}`; }; });
    }
    // dopo una scelta si ridisegna: il fuoco resta sullo stesso pulsante
    function keep(fn) { const a = document.activeElement, k = a && el.contains(a) ? ['data-pm', 'data-line', 'data-goalie', 'data-cat', 'data-tac'].find(n => a.hasAttribute(n)) : null, v = k && a.getAttribute(k); fn(); if (k) focus($(v ? `[${k}="${v}"]` : `[${k}]`)); }
    function draw() { const g = P.game(), W = window.HIL_PLAYER_STAGE.palette(g.me[0], g.me[1]); el.style.setProperty('--mx-ink', W.ink); el.style.setProperty('--home', g.home.color); el.style.setProperty('--guest', g.guest.color); score(); panel(); tiles(); }

    function onAirLabel() { if (el && onAir) $('.pm-shot').innerHTML = `<b>${esc(onAir[0])}</b>${onAir[1] ? ` ${esc(onAir[1])}` : ''}`; }
    function open(ponte) {
        P = ponte; view = null; cat = P.situation ? P.situation() : 'off'; if (el) el.remove();
        el = document.createElement('div'); el.className = 'cp-overlay mi-screen mx-screen pm-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('Menu di pausa'));
        el.innerHTML = `<div class="pm-shade"></div><header class="mx-top"><p>${esc(P.place())}</p><h1>${esc(tr('Partita in pausa'))}</h1></header><p class="pm-shot" aria-hidden="true"></p><section class="mx-panel pm-panel" hidden></section><section class="pm-score"></section><footer class="mx-tiles pm-tiles"></footer>`;
        document.body.appendChild(el);
        // scelte: clic, poi ridisegno senza perdere il fuoco
        el.addEventListener('click', e => { if (e.target.closest('.pm-body button')) { const a = e.target.closest('button'), k = ['data-line', 'data-goalie', 'data-cat', 'data-tac'].find(n => a.hasAttribute(n)), v = a.getAttribute(k); requestAnimationFrame(() => { if (el && !el.contains(document.activeElement)) focus($(v ? `[${k}="${v}"]` : `[${k}]`)); }); } });
        draw(); onAirLabel(); requestAnimationFrame(() => el && el.classList.add('is-in')); focus($('.pm-tiles .is-go'));
    }
    function close() { if (!el) return; const o = el; el = null; o.inert = true; o.classList.remove('is-in'); setTimeout(() => o.remove(), 240); }
    window.addEventListener('hil:lang', () => { if (el) open(P); });
    window.PauseMenu = { open, close, refresh() { if (el) keep(draw); }, view(v) { view = null; go(v); }, back() { if (!el || !view) return false; back(); return true; }, shot(name, sub) { onAir = [name, sub]; onAirLabel(); }, isOpen: () => !!el };
})();
