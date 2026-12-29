// Opzioni: una sola schermata, aperta dal menu principale o dalla pausa: cambiano i colori dei fari e dove porta "Indietro".
// Va caricata dopo PauseMenu.js: al cambio di lingua si ridisegnano tutte e due e questa deve restare sopra.
//
//   OptionsScreen.open({ O, back, colors, onClose, inMatch });      O = ponte con le impostazioni (OPTIONS in index.html)
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', game: '<path d="M4.5 18a9 9 0 1 1 15 0M12 14l4-5"/>', audio: '<path d="M4 9.5v5h4l5 4v-13l-5 4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
        gfx: '<rect x="3" y="4" width="18" height="12"/><path d="M8 20h8M12 16v4"/>', keys: '<rect x="2.5" y="6" width="19" height="12"/><path d="M6.5 10h1M10 10h1M13.5 10h1M17 10h.5M7 14h10"/>', lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    let el = null, o = null, O = null, view = 'game', pad = 'keys', pick = null, listen = null;
    const $ = s => el.querySelector(s), $$ = s => el.querySelectorAll(s);

    // ---- mattoni: una riga = nome, spiegazione breve e comando grande a destra
    const row = (label, desc, ctrl, cls) => `<div class="op-row ${cls || ''}"><div><b>${esc(tr(label))}</b>${desc ? `<small>${esc(tr(desc))}</small>` : ''}</div>${ctrl}</div>`;
    const sw = (id, on, label) => `<button type="button" class="op-sw${on ? ' is-on' : ''}" data-sw="${id}" role="switch" aria-checked="${on}" aria-label="${esc(tr(label))}"><i></i><span>${esc(tr(on ? 'Sì' : 'No'))}</span></button>`;
    const vol = (id, v, off, label) => `<label class="op-vol"><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${id}" style="--p:${v}%"${off ? ' disabled' : ''} aria-label="${esc(tr('Volume: {0}', tr(label)))}"><output>${v}</output></label>`;
    const seg = (id, list, val, cls) => `<div class="op-seg ${cls || ''}" role="group" style="--n:${list.length}">${list.map(x => `<button type="button" class="${x[0] === val ? 'is-on' : ''}" data-set="${id}" data-val="${esc(x[0])}" aria-pressed="${x[0] === val}"${x[2] ? ' translate="no"' : ''}>${x[3] || ''}${esc(x[2] ? x[1] : tr(x[1]))}</button>`).join('')}</div>`;
    const cards = (id, list, val) => `<div class="op-cards" style="--n:${list.length}">${list.map(x => `<button type="button" class="op-card${x.id === val ? ' is-on' : ''}" data-set="${id}" data-val="${x.id}" aria-pressed="${x.id === val}">${x.pic || ''}<b>${esc(tr(x.label))}</b><small>${esc(tr(x.desc))}</small></button>`).join('')}</div>`;
    const group = (t, sub, html) => `<section class="op-group"><h3>${esc(tr(t))}${sub ? `<small>${esc(tr(sub))}</small>` : ''}</h3>${html}</section>`;

    const label = (list, id) => (list.find(x => x.id === id) || list[0]).label;
    const SECT = [
        { id: 'game', name: 'Partita', val: () => `${tr(label(O.paces, O.get('pace')))}`, html: () => group('Ritmo di gioco', 'Vale da subito, anche a partita iniziata.', cards('pace', O.paces, O.get('pace')))
            + group('Telecamera', tr('In partita si cambia al volo con il tasto {0}.', O.keyLabel('camera')), cards('camera', O.cameras.map(c => Object.assign({ pic: O.cameraPic(c.id) }, c)), O.get('camera'))) },
        { id: 'audio', name: 'Audio', val: () => (O.get('music') ? tr('Musica {0}', O.get('musicVol')) : tr('Musica spenta')), html: () => row('Musica', 'Colonna sonora di menu, pause e riprese', sw('music', O.get('music'), 'Musica') + vol('musicVol', O.get('musicVol'), !O.get('music'), 'Musica'))
            + row('Effetti sonori', 'Tiri, fischi, passaggi, sirena', sw('sfx', O.get('sfx'), 'Effetti sonori') + vol('sfxVol', O.get('sfxVol'), !O.get('sfx'), 'Effetti sonori')) + row('Pubblico', 'Brusio sugli spalti ed esultanza ai gol', '<span></span>' + vol('crowdVol', O.get('crowdVol'), !O.get('sfx'), 'Pubblico')) },
        { id: 'voice', name: 'Telecronaca', val: () => tr(O.get('cmt') ? 'Attiva' : 'Spenta'), html: () => row('Telecronaca', 'Voce del telecronista durante la partita', sw('cmt', O.get('cmt'), 'Telecronaca') + vol('cmtVol', O.get('cmtVol'), !O.get('cmt'), 'Telecronaca'))
            + row('Sottotitoli', 'Le frasi del telecronista in sovrimpressione', sw('cap', O.get('cap'), 'Sottotitoli') + '<span></span>') + row('Lingua', 'Lingua del telecronista', seg('cmtLang', [['it', 'Italiano', 1], ['en', 'English', 1]], O.get('cmtLang')), 'is-wide')
            + row('Loquacità', 'Quanto parla nelle fasi di gioco più tranquille', seg('chat', [['0', 'Essenziale'], ['1', 'Normale'], ['2', 'Chiacchierona']], String(O.get('chat'))), 'is-wide')
            + row('Voce', O.voiceName(), `<div class="op-seg" style="--n:2"><button type="button" data-do="voice"${O.canChangeVoice() ? '' : ' disabled'}>${esc(tr('Cambia voce'))}</button><button type="button" data-do="test">${esc(tr('Prova'))}</button></div>`, 'is-wide') },
        { id: 'gfx', name: 'Grafica', val: () => tr(label(O.quality(), O.get('gfx'))), html: () => {
            const Q = O.quality(), cur = O.get('gfx'), v = pick || cur, q = Q.find(x => x.id === v) || Q[0];
            return `<div class="op-gfx" role="group">${Q.map(x => `<button type="button" class="${x.id === v ? 'is-on' : ''}" data-gfx="${x.id}" aria-pressed="${x.id === v}"><b>${esc(tr(x.label))}</b><span class="op-lv">${[1, 2, 3, 4].map(n => `<i class="${n <= x.bars ? 'on' : ''}"></i>`).join('')}</span><small>${x.id === cur ? esc(tr('In uso')) : ''}</small></button>`).join('')}</div>
                <div class="op-about"><h3>${esc(tr(q.label))}</h3><p>${esc(q.desc)}</p>${v === cur ? '' : `<p class="b">${esc(O.gfxNote(v, o.inMatch))}</p><button type="button" class="op-apply" data-do="gfx">${esc(tr('Usa questo livello'))}</button>`}</div>`; } },
        { id: 'keys', name: 'Comandi', val: () => tr('Tastiera, controller, TV'), html: () => `${seg('pad', [['keys', 'Tastiera'], ['pad', 'Controller'], ['tv', 'Telecomando TV']], pad)}${pad === 'keys'
            ? `<p class="op-hint" role="status">${esc(listen ? tr('Premi il nuovo tasto (Esc per annullare).') : O.keysHint())}</p><div class="op-keys">${O.keys().map(k => `<button type="button" class="op-key${listen === k.id ? ' is-on' : ''}" data-key="${k.id}"><span>${esc(k.label)}</span><kbd translate="no">${esc(listen === k.id ? '…' : k.key)}</kbd></button>`).join('')}<button type="button" class="op-key is-reset" data-do="reset"><span>${esc(tr('Ripristina predefiniti'))}</span></button></div>`
            : `<div class="op-keys is-read">${O.padHelp(pad).map(([k, l]) => `<div class="op-key"><span>${esc(tr(l))}</span><kbd translate="no">${esc(tr(k))}</kbd></div>`).join('')}</div>`}` },
        { id: 'lang', name: 'Lingua e privacy', val: () => O.langs.find(l => l.id === O.get('lang')).name, html: () => group('Lingua', 'Menu e testi del gioco. Cambia anche la telecronaca, che puoi poi scegliere a parte.', seg('lang', O.langs.map(l => [l.id, l.name, 1, window.HIL_FLAGS ? window.HIL_FLAGS.html(l.flag) : '']), O.get('lang'), 'is-big'))
            + group('Privacy', '', row('Statistiche anonime', 'Partite giocate, squadre, competizioni, impostazioni ed errori, inviati a Firebase (Google) per migliorare il gioco. Nessun dato personale.', sw('privacy', O.get('privacy'), 'Statistiche anonime') )) }
    ];
    const ICO = { game: 'game', audio: 'audio', voice: 'voice', gfx: 'gfx', keys: 'keys', lang: 'lang' };

    // che cosa si stava toccando: dopo il ridisegno il fuoco torna lì
    const mark = a => { for (const k of ['data-op', 'data-sw', 'data-vol', 'data-gfx', 'data-key', 'data-do']) if (a.hasAttribute(k)) return `[${k}="${a.getAttribute(k)}"]`; return a.hasAttribute('data-set') ? `[data-set="${a.dataset.set}"][data-val="${a.dataset.val}"]` : null; };
    function tiles() { $('.op-tiles').innerHTML = tile('is-back', 'data-op="back" data-keyback', 'back', tr('Indietro'), tr(o.back)) + SECT.map(s => tile(s.id === view ? 'is-on' : '', `data-op="${s.id}" aria-pressed="${s.id === view}"`, ICO[s.id], tr(s.name), s.val())).join(''); }
    function draw(keep) {
        const a = document.activeElement, m = keep || (a && el.contains(a) && mark(a)), s = SECT.find(x => x.id === view);
        el.dataset.v = view; $('.op-panel').innerHTML = `<h2>${esc(tr(s.name))}</h2><div class="op-body">${s.html()}</div>`; tiles();
        const st = $('.op-tiles .is-on'); if (st) { const T = $('.op-tiles'); if (T.scrollWidth > T.clientWidth + 2) T.scrollLeft = st.offsetLeft - 60; }
        if (m) focus($(m) || $(`[data-op=${view}]`));
    }
    function click(e) {
        const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
        if (d.op === 'back') { close(true); return; }
        if (d.op) { if (d.op !== view) { view = d.op; pick = listen = null; } draw(`[data-op=${d.op}]`); return; }
        if (d.sw) O.set(d.sw, !O.get(d.sw)); else if (d.set === 'pad') { pad = d.val; listen = null; } else if (d.set) O.set(d.set, d.val);
        else if (d.gfx) pick = d.gfx; else if (d.do === 'gfx') { const g = pick; pick = null; O.set('gfx', g); draw(`[data-gfx="${g}"]`); return; } else if (d.key) listen = listen === d.key ? null : d.key; else if (d.do) { listen = null; O.action(d.do); } else return;
        if (el) draw(mark(b));
    }
    function onKey(e) { if (!el || !listen) return; e.preventDefault(); e.stopImmediatePropagation(); const id = listen; listen = null; if (e.key !== 'Escape') O.setKey(id, e.code); draw(`[data-key="${id}"]`); }
    window.addEventListener('keydown', onKey, true);

    function open(opts) {
        o = opts; O = o.O; pick = listen = null; if (el) el.remove();
        el = document.createElement('div'); el.className = 'cp-overlay mi-screen mx-screen op-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('Opzioni'));
        el.innerHTML = `<canvas class="mx-bg is-on"></canvas><div class="mx-grain"></div><header class="mx-top"><p>${esc(tr(o.back))}</p><h1>${esc(tr('Opzioni'))}</h1></header><section class="mx-panel op-panel"></section><footer class="mx-tiles op-tiles"></footer>`;
        document.body.appendChild(el);
        const W = window.HIL_PLAYER_STAGE.palette(o.colors[0], o.colors[1]); window.HIL_PLAYER_STAGE.paint($('.mx-bg'), W); el.style.setProperty('--mx-ink', W.ink); el.style.setProperty('--mx-base', W.base);
        el.addEventListener('click', click);
        el.addEventListener('input', e => { const i = e.target.closest('[data-vol]'); if (!i) return; i.style.setProperty('--p', i.value + '%'); i.nextElementSibling.textContent = i.value; O.set(i.dataset.vol, +i.value); });
        el.addEventListener('change', e => { const i = e.target.closest('[data-vol]'); if (i) { if (O.preview) O.preview(i.dataset.vol); draw(`[data-vol="${i.dataset.vol}"]`); } });
        if (!SECT.some(s => s.id === view)) view = 'game'; draw(); requestAnimationFrame(() => el && el.classList.add('is-in')); focus($(`[data-op=${view}]`));
    }
    function close(back) { if (!el) return; const x = el; el = null; listen = null; x.inert = true; x.classList.remove('is-in'); setTimeout(() => x.remove(), 240); if (back && o.onClose) o.onClose(); }
    window.addEventListener('hil:lang', () => { if (el) open(o); });
    window.OptionsScreen = { open, close: () => close(false), listening: () => !!(el && listen), refresh() { if (el && !listen) draw(); }, view(v) { view = v; pick = listen = null; if (el) draw(); }, isOpen: () => !!el };
})();
