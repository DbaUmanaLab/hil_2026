// Riepilogo di fine partita: punteggio, statistiche, gol e penalità; a destra il migliore in campo in 3D (src/ui/PlayerStage.js).
//
//   MatchStats.open(P);  MatchStats.close();  MatchStats.isOpen();      P = ponte con la partita (POST_GAME in index.html)
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        go: '<path d="M7 4l13 8-13 8z"/>', exit: '<path d="M10 4H4v16h6M9 12h11M16 7l5 5-5 5"/>', stats: '<path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/>', events: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2.5"/>'
    };
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span><svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[ic]}</svg></button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    const crest = id => getClubLogoSVG(id, 'mx-crest');
    let el = null, P = null, stage = null, view = 'stats';
    const $ = s => el.querySelector(s);

    function score() {
        const g = P.game(), side = s => `<div class="ms-team is-${s}"><i>${crest(g[s].id)}</i><b translate="no" style="--l:${Math.max(...g[s].name.split(/[\s-]/).map(w => w.length))}">${esc(g[s].name)}</b><small>${esc(g.user === s ? tr('Tu') : 'CPU')}</small></div>`;
        const lost = s => (g.winner && g.winner !== s ? ' class="is-lost"' : '');
        return `<div class="ms-score">${side('home')}<div class="ms-num"><strong><span${lost('home')}>${g.home.score}</span><i></i><span${lost('guest')}>${g.guest.score}</span></strong>${g.note ? `<small>${esc(g.note)}</small>` : ''}</div>${side('guest')}</div>`;
    }
    const VIEW = {
        stats: () => `<div class="pm-stats">${P.stats().map(([l, a, b]) => { const t = a + b, sfx = /%/.test(l) ? '%' : ''; return `<div><b>${a}${sfx}</b><span>${esc(tr(l.replace(' %', '')))}</span><b>${b}${sfx}</b><i><u style="width:${t ? a / t * 100 : 50}%"></u><u></u></i></div>`; }).join('')}</div>`,
        events() {
            const g = P.game(), run = { home: 0, guest: 0 }, row = (e, end, sub) => `<li><time>${esc(e.when)}</time><i>${crest(g[e.team].id)}</i><span><b translate="no">${esc(e.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><em>${esc(end)}</em></li>`;
            const list = (title, rows, none) => `<section><h3>${esc(title)}</h3>${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${esc(none)}</p>`}</section>`;
            const goals = P.goals().map(e => { run[e.team]++; return row(e, `${run.home}-${run.guest}`, e.sit === 'PP' ? tr('In superiorità') : e.sit === 'PK' ? tr('In inferiorità') : e.sit === 'EN' ? tr('A porta vuota') : ''); });
            const gk = (P.goalies ? P.goalies() : []).map(k => row({ when: '#' + k.num, team: k.team, name: k.name }, `${k.sv}/${k.of}`, ''));
            return `<div class="ms-events">${list(tr('Gol'), goals, tr('Nessun gol nei tempi di gioco'))}${list(tr('Penalità'), P.penalties().map(e => row(e, `${e.mins}'`, e.type)), tr('Nessuna penalità'))}${gk.length ? list(tr('Portieri: parate su tiri'), gk, '') : ''}</div>`;
        }
    };
    function body(v) {
        view = v; $('.ms-body').innerHTML = VIEW[v](); $('.ms-body').scrollTop = 0;
        el.querySelectorAll('[data-ms]').forEach(b => { const on = b.dataset.ms === v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    }
    // il migliore in campo compare appena è pronto: la schermata non lo aspetta
    function player(mine, W) {
        const m = P.mvp(), make = window.HIL_STAGE_PLAYER || P.makePlayer, stand = $('.mx-stand'); if (!m) return;
        el.classList.add('is-wait');
        setTimeout(() => {
            if (el !== mine) return;
            try {
                stage = window.HIL_PLAYER_STAGE.create(Object.assign({ canvas: $('.mx-3d'), anchor: stand, preset: P.preset ? P.preset() : null, makePlayer: () => make(m) }, window.HIL_STAGE_OPTS));
                stage.show(m.side, W).then(ok => { if (ok && el === mine) el.classList.remove('is-wait'); }).catch(e => console.warn('giocatore 3D non disponibile:', e));
            } catch (e) { console.warn('giocatore 3D non disponibile:', e); }
        }, 80);
        let x0 = null;
        stand.onpointerdown = e => { x0 = e.clientX; stand.setPointerCapture(e.pointerId); };
        stand.onpointermove = e => { if (x0 == null || !stage) return; stage.turn(e.clientX - x0); x0 = e.clientX; };
        stand.onpointerup = stand.onpointercancel = () => { x0 = null; };
    }
    function drop(o, st) { o.inert = true; o.classList.remove('is-in'); setTimeout(() => { if (st) st.dispose(); o.remove(); }, 240); }
    const onResize = () => { if (stage) stage.resize(); };

    function open(ponte) {
        if (el) close(); P = ponte;
        const g = P.game(), m = P.mvp(), W = window.HIL_PLAYER_STAGE.palette(...P.colors(m ? m.side : g.user)), refs = P.referees(), out = P.exit;
        const mine = el = document.createElement('div'); el.className = 'cp-overlay mi-screen mx-screen ms-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('Fine partita'));
        for (const [k, v] of [['--mx-ink', W.ink], ['--mx-base', W.base], ['--home', g.home.color], ['--guest', g.guest.color]]) el.style.setProperty(k, v);
        el.innerHTML = `<canvas class="mx-bg is-on"></canvas><div class="mx-grain"></div>
            <header class="mx-top"><p>${esc(P.place())}</p><h1>${esc(tr('Fine partita'))}</h1>${refs ? `<span>${esc(tr('Arbitri'))}: ${refs}</span>` : ''}</header>
            <section class="mx-panel ms-panel">${score()}<div class="ms-body"></div></section>
            <div class="mx-stand"></div><canvas class="mx-3d"></canvas>
            ${m ? `<div class="mx-star"><em>${esc(tr('Migliore in campo'))}</em><b>${esc(m.num)}</b><span translate="no">${esc(m.name)}</span><em>${esc(m.line)}</em></div>` : ''}
            <footer class="mx-tiles ms-tiles${out ? '' : ' no-exit'}">${out ? tile('is-back', 'data-ms-exit data-keyback', 'exit', tr('Esci'), out.to()) : ''}${tile('', 'data-ms="stats"', 'stats', tr('Statistiche'), tr('Le due squadre a confronto'))}${tile('', 'data-ms="events"', 'events', tr('Gol, penalità, portieri'), tr('Minuto per minuto'))}${tile('is-go', 'data-ms-go data-focus', 'go', P.next.label(), P.next.to())}</footer>`;
        document.body.appendChild(el);
        window.HIL_PLAYER_STAGE.paint($('.mx-bg'), W);
        el.querySelectorAll('[data-ms]').forEach(b => { b.onclick = () => body(b.dataset.ms); });
        // un solo clic: la schermata si chiude e il pulsante non risponde più
        const once = fn => () => { if (el !== mine) return; close(); fn(); };
        $('[data-ms-go]').onclick = once(P.next.go); if (out) $('[data-ms-exit]').onclick = once(out.go);
        body(view); player(mine, W);
        window.addEventListener('resize', onResize); requestAnimationFrame(() => mine.classList.add('is-in')); focus($('[data-ms-go]'));
    }
    function close() { if (!el) return; window.removeEventListener('resize', onResize); drop(el, stage); el = stage = null; view = 'stats'; }
    window.addEventListener('hil:lang', () => { if (el) { const v = view; open(P); body(v); } });
    window.MatchStats = { open, close, view: v => { if (el) body(v); }, isOpen: () => !!el };
})();
