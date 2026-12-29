// --- src/manager/manager.js ---
// Hockey Manager: interfaccia della carriera (script classico, dopo manager-core.js e src/ui/CompScreens.js).
// Schermate: scelta del club, carriere salvate, ufficio e sezioni (Rosa, Mercato, Sponsor, Infermeria, Competizioni, Finanze, Messaggi),
// offerta per un giocatore, riepilogo dopo ogni evento, fine stagione, fallimento. Stessa grafica della competizione: un riquadro per volta,
// a destra quello che si è scelto, in basso i pulsanti. Le partite si giocano nel motore 3D (o si simulano); il risultato torna qui
// tramite window.Manager.onUserMatchFinished (vedi competitionHost() in index.html).
(function () {
    'use strict';
    const SAVE_KEY = 'hil_mgr_saves';
    const MC = () => window.ManagerCore;
    const E = () => window.Competition.engine;
    const X = () => window.Competition._ui;

    let career = null, matchActive = false, selectedTeam = null, liveMatch = null;
    let tab = 'office', cur = null, timer = null;
    const ui = {
        view: {}, sel: {}, msgCat: 'all', mkt: { pos: 'all', team: 'all', minOvr: 0, maxFee: 0, sort: 'ovr' },
        comp: 'league', turn: null, phase: null, finRange: 'season', save: null
    };

    // ------------------------------------------------------------------ utilità
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const tr = (s, ...a) => _t(s, ...a);
    const eur = n => MC().eur(n).replace(/ /g, '\u00a0'), sign = n => (n >= 0 ? '+' : '') + eur(n), pn = n => (n >= 0 ? 'mg-pos' : 'mg-neg');
    const short = id => MC().clubShort(id);
    const fullName = p => `${p.first ? p.first + ' ' : ''}${p.name}`;
    const ovrCls = v => (v >= 80 ? 'is-elite' : v >= 72 ? 'is-good' : v >= 64 ? 'is-mid' : 'is-low');
    const ovr = p => `<i class="mg-vt ${ovrCls(p.ovr)}">${p.ovr}</i>`;
    const ROLE_SHORT = { G: 'P', D: 'D', F: 'A' };
    const roleShort = p => (I18N.lang === 'en' ? p.pos : ROLE_SHORT[p.pos]);     // in inglese G / D / F
    const ROLE_DETAIL = { G: 'Portiere', D: 'Difensore', C: 'Centro', LW: 'Ala sinistra', RW: 'Ala destra' };
    const role = p => tr(ROLE_DETAIL[p.role] || MC().ROLE_LABEL[p.pos]);
    const crest = id => `<i class="cx-c">${getClubLogoSVG(id, 'mx-crest')}</i>`;
    const big = id => `<div class="tp-crest">${getClubLogoSVG(id, 'mx-crest')}</div>`;
    const toast = t => window.CompScreens.toast(t);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>', sim: '<path d="M4 5l8 7-8 7zM12 5l8 7-8 7z"/>', save: '<path d="M4 4h13l3 3v13H4zM8 4v6h7V4M8 20v-6h8v6"/>', bin: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
        squad: '<path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.300.8 3.5 2.700 3.5 5.5"/>', market: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', sponsors: '<path d="M4 6h16v9H4zM8 20h8M12 15v5M8 10.5h8"/>',
        infirmary: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>', comps: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5H4c0 4 2 5 4 5M16 5h4c0 4-2 5-4 5M12 14v4M8 20h8"/>', finance: '<path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7"/>', messages: '<path d="M3 5.5h18v13H3zM3 6l9 7 9-7"/>',
        table: '<path d="M4 5h16M4 10h16M4 15h16M4 20h16M9 5v15"/>', ko: '<path d="M4 5h6v5h5M4 15h6v-5M15 10h5M4 20h6"/>', games: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', teams: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>', lines: '<path d="M6 6h.01M18 6h.01M12 12h.01M12 19h.01M6 6l6 6 6-6M12 12v7"/>',
        tag: '<path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/>', yes: '<path d="M4 12.5l5.5 5.5L20 7"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>', find: '<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21"/>', book: '<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, sub, n) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}${n ? `<em class="mg-n">${esc(n)}</em>` : ''}</b><span>${esc(sub || '')}</span>${icon(ic)}</button>`;
    const arrow = (d, attr, l) => `<button type="button" class="kp-arr" ${attr}="${d}" aria-label="${esc(tr(l))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg></button>`;
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };
    const $ = s => cur.el.querySelector(s), $$ = s => cur.el.querySelectorAll(s), on = (s, fn) => { const b = $(s); if (b) b.onclick = fn; };
    const empty = t => `<p class="cx-empty">${esc(tr(t))}</p>`;
    const kpi = (v, l, cls) => `<div><b class="${cls || ''}">${v}</b><span>${esc(tr(l))}</span></div>`;
    const facts = list => `<dl class="mg-dl">${list.filter(Boolean).map(([l, v, c]) => `<div><dt>${esc(tr(l))}</dt><dd class="${c || ''}">${v}</dd></div>`).join('')}</dl>`;
    const chips = (list, on, attr) => `<div class="tp-leagues" role="group">${list.map(([id, l, n]) => `<button type="button" class="tp-lg${id === on ? ' is-on' : ''}" ${attr}="${esc(id)}" aria-pressed="${id === on}">${esc(tr(l))}${n ? `<em class="mg-n">${n}</em>` : ''}</button>`).join('')}</div>`;
    const gauge = v => `<div class="mg-gauge"><b>${Math.round(v)}</b><span>${esc(tr(MC().fansMood(v)))}</span><i><u style="width:${Math.round(v)}%"></u></i></div>`;

    // ------------------------------------------------------------------ salvataggi
    function readSaves() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); } catch (e) { return []; } }
    function writeSaves(list) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
    function save(silent) {
        if (!career) return false;
        const list = readSaves();
        const entry = { id: career.id, name: career.name, savedAt: Date.now(), data: career };
        const i = list.findIndex(x => x.id === career.id);
        if (i >= 0) list[i] = entry; else list.unshift(entry);
        const ok = writeSaves(list);
        if (!silent || !ok) toast(ok ? 'Carriera salvata' : 'Salvataggio non riuscito: spazio del browser esaurito');
        return ok;
    }
    function autoName(user) {
        const base = `${MC().clubName(user)} • Carriera`;
        const n = readSaves().filter(s => s.name === base || s.name.startsWith(base + ' #')).length;
        return n ? `${base} #${n + 1}` : base;
    }

    // ------------------------------------------------------------------ struttura
    const BG = '<canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="mx-grain"></div>';
    // la stessa schermata si aggiorna sul posto; cambiando schermata la vecchia sfuma
    function frame(kind, cls, html) {
        if (cur && cur.kind === kind && kind === 'hub') return cur.el;
        const old = cur; clearTimeout(timer);
        const el = document.createElement('div');
        el.className = `cp-overlay mi-screen mx-screen cx-screen mg-screen ${cls}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
        el.innerHTML = html; document.body.appendChild(el); cur = { kind, el };
        if (old) { old.el.inert = true; old.el.classList.remove('is-in'); setTimeout(() => old.el.remove(), 240); }
        requestAnimationFrame(() => el.classList.add('is-in'));
        return el;
    }
    function lights(id) {
        const t = ROSTER_THEMES[id] || { primary: '#1e293b', secondary: '#0b1020' }, key = t.primary + t.secondary; if (cur.lights === key) return; cur.lights = key;
        const P = window.HIL_PLAYER_STAGE.palette(t.primary, t.secondary), bg = $$('.mx-bg'), next = bg[cur.bg = 1 - (cur.bg || 0)];
        window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(c => c.classList.toggle('is-on', c === next));
        cur.el.style.setProperty('--mx-ink', P.ink); cur.el.style.setProperty('--mx-base', P.base);
    }
    function close() { if (!cur) return; clearTimeout(timer); const { el } = cur; cur = null; el.inert = true; el.classList.remove('is-in'); setTimeout(() => el.remove(), 240); }
    function exitToMenu() {
        if (career) save(true);
        career = null; MC().restoreWorld(); close();
        try { matchConfig.userTeam = localStorage.getItem('hil_user_team') === 'guest' ? 'guest' : 'home'; } catch (e) {}
        titleSplashScreen.classList.remove('hidden');
    }
    // al primo tocco il pulsante chiede conferma
    const sure = (b, sub, fn) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.querySelector('b').textContent = tr('Confermi?'); b.querySelector('span').textContent = sub; return; } fn(); };

    // ------------------------------------------------------------------ 1. scelta del club
    function start() {
        const divs = [['SERIE A', 'Serie A'], ['SERIE B', 'Serie B']], teams = l => E().leagueTeams(l);
        if (!teams('SERIE A').concat(teams('SERIE B')).includes(selectedTeam)) selectedTeam = teams('SERIE A')[0];
        let lg = teams('SERIE B').includes(selectedTeam) ? 'SERIE B' : 'SERIE A'; const n = readSaves().length;
        frame('start', 'cx-teams mg-start', `${BG}<header class="mx-top"><p>Hockey Manager</p><h1>${esc(tr('Scegli il tuo club'))}</h1></header>
            <section class="mx-panel tp-panel"><div class="mg-lg"></div><div class="tp-grid"></div><p class="cx-note">${esc(tr("L'ultima di Serie A retrocede, chi vince i play-off di Serie B sale. Le stagioni non finiscono mai."))}</p></section><section class="tp-hero" aria-live="polite"></section>
            <footer class="mx-tiles mg-t4">${tile('is-back', 'data-mg="back" data-keyback', 'back', tr('Menu'))}${tile('', 'data-mg="saves"', 'save', tr('Carriere salvate'), n === 1 ? tr('1 da riprendere') : n ? tr('{0} da riprendere', n) : tr('Nessuna'))}<div class="kp-turn">${arrow(-1, 'data-mg-step', 'Squadra precedente')}<div><b data-mg-name translate="no"></b><small data-mg-of></small></div>${arrow(1, 'data-mg-step', 'Squadra successiva')}</div>${tile('is-go', 'data-mg="go" data-focus', 'go', tr('Inizia la carriera'), ' ')}</footer>`);
        const hero = () => {
            const id = selectedTeam, r = CLUB_RATINGS[id] || { off: 70, def: 70, goa: 70 }, inB = lg === 'SERIE B', avg = (r.off + r.def + r.goa) / 3, k = (v, l) => `<div class="mx-kpi"><b>${v}</b><span>${esc(tr(l))}</span><i><u style="width:${v}%"></u></i></div>`;
            const diff = inB ? ['Serie B', 'Si parte dalla seconda divisione: vinci i play-off per salire in Serie A'] : avg >= 80 ? ['Facile', 'Squadra di vertice: si punta allo scudetto'] : avg >= 75 ? ['Media', 'Ambizioni da play-off, bilancio da curare'] : ['Difficile', 'Rosa giovane e palazzetto piccolo: occhio alla retrocessione'];
            lights(id);
            $('.tp-hero').innerHTML = `${big(id)}<div class="tp-id"><h2 translate="no">${esc(MC().clubName(id))}</h2><p>${esc(tr(diff[1]))}</p></div><div class="tp-kpis">${k(r.off, 'Attacco')}${k(r.def, 'Difesa')}${k(r.goa, 'Portiere')}
                <div class="mg-three"><p><b>${eur(inB ? MC().CFG.START_BUDGET.B : MC().CFG.START_BUDGET.A)}</b>${esc(tr('Budget iniziale'))}</p><p><b>${MC().arenaCapacity(id)}</b>${esc(tr('Posti'))}</p><p><b>${eur(MC().arenaFee(id) * (inB ? MC().CFG.DIV.B.arena : 1))}</b>${esc(tr('Affitto a settimana'))}</p></div></div>`;
            $('[data-mg=go] span').textContent = inB ? tr('Dalla Serie B') : tr('Difficoltà: {0}', tr(diff[0]).toLowerCase()); cur.el.classList.remove('is-turn');
        };
        const mark = first => {
            const L = teams(lg); $$('[data-mg-team]').forEach(b => { const s = b.dataset.mgTeam === selectedTeam; b.classList.toggle('is-on', s); b.setAttribute('aria-pressed', s); });
            $('[data-mg-name]').textContent = short(selectedTeam); $('[data-mg-of]').textContent = tr('{0} di {1}', L.indexOf(selectedTeam) + 1, L.length);
            clearTimeout(timer); if (first) hero(); else { cur.el.classList.add('is-turn'); timer = setTimeout(hero, 150); }
        };
        const pick = id => { if (id !== selectedTeam) { selectedTeam = id; mark(); } };
        const grid = first => {
            const L = teams(lg); $('.mg-lg').innerHTML = chips(divs, lg, 'data-mg-lg');
            $('.tp-grid').classList.toggle('is-big', L.length <= 12);
            $('.tp-grid').innerHTML = L.map(id => `<button type="button" class="tp-club" data-mg-team="${id}"><i>${getClubLogoSVG(id, 'mx-crest')}</i><b translate="no"${short(id).length > 11 ? ' class="is-long"' : ''}>${esc(short(id))}</b></button>`).join('');
            $$('[data-mg-lg]').forEach(b => { b.onclick = () => { if (b.dataset.mgLg === lg) return; lg = b.dataset.mgLg; selectedTeam = teams(lg)[0]; grid(); focus($('.tp-lg.is-on')); }; });
            $$('[data-mg-team]').forEach(b => { b.onclick = () => pick(b.dataset.mgTeam); }); mark(first);
        };
        $$('[data-mg-step]').forEach(b => { b.onclick = () => { const L = teams(lg); pick(L[(L.indexOf(selectedTeam) + +b.dataset.mgStep + L.length) % L.length]); }; });
        $('[data-mg=saves]').disabled = !n;
        on('[data-mg=back]', exitToMenu); on('[data-mg=saves]', saves); on('[data-mg=go]', () => startCareer(selectedTeam)); grid(true); focus($('[data-mg=go]'));
    }

    // ------------------------------------------------------------------ 2. carriere salvate
    function saves() {
        const list = readSaves().sort((a, b) => b.savedAt - a.savedAt); if (!list.length) { start(); return; }
        if (!list.some(s => s.id === ui.save)) ui.save = list[0].id;
        const line = d => tr('Stagione {0} • {1} • {2}', MC().seasonLabelOf(d.seasonYear), MC().dateLabel(d.date), eur(d.balance));
        frame('saves', 'cx-saves', `${BG}<header class="mx-top"><p>Hockey Manager</p><h1>${esc(tr('Carriere salvate'))}</h1></header>
            <section class="mx-panel cx-panel"><div class="cx-saves cx-scroll" data-pager="y">${list.map(s => `<button type="button" class="cx-save" data-mg-save="${s.id}">${crest(s.data.user)}<span><b>${esc(s.name)}</b><small>${esc(line(s.data))}</small></span><em>${s.data.over ? esc(tr('Fallita')) : ''}</em></button>`).join('')}</div></section><section class="tp-hero" aria-live="polite"></section>
            <footer class="mx-tiles cx-t3">${tile('is-back', 'data-mg="back" data-keyback', 'back', tr('Indietro'))}${tile('', 'data-mg="del"', 'bin', tr('Elimina'), ' ')}${tile('is-go', 'data-mg="go" data-focus', 'go', tr('Riprendi'), ' ')}</footer>`);
        const pick = id => {
            ui.save = id; const d = list.find(x => x.id === id).data;
            $$('[data-mg-save]').forEach(b => { b.classList.toggle('is-on', b.dataset.mgSave === id); b.setAttribute('aria-pressed', b.dataset.mgSave === id); });
            lights(d.user);
            $('.tp-hero').innerHTML = `${big(d.user)}<div class="tp-id"><h2 translate="no">${esc(MC().clubName(d.user))}</h2><p>${esc(line(d))}</p></div>${facts([['Stagioni completate', d.seasons.length], ['Trofei', d.trophies.length], ['Tifosi', Math.round(d.fans)]])}`;
            const del = $('[data-mg=del]'); delete del.dataset.sure; del.querySelector('b').textContent = tr('Elimina'); del.querySelector('span').textContent = tr('La carriera scelta');
            const go = $('[data-mg=go]'); go.disabled = !!d.over; go.querySelector('span').textContent = d.over ? tr('Il club è fallito') : short(d.user);
        };
        const load = () => { const s = list.find(x => x.id === ui.save); if (s.data.over) return; career = MC().migrate(s.data); MC().syncWorld(career); tab = 'office'; hub(); };
        $$('[data-mg-save]').forEach(b => { b.onclick = () => { if (b.classList.contains('is-on')) load(); else pick(b.dataset.mgSave); }; });
        on('[data-mg=back]', start); on('[data-mg=go]', load); on('[data-mg=del]', () => sure($('[data-mg=del]'), tr('Non si può annullare'), () => { writeSaves(readSaves().filter(x => x.id !== ui.save)); ui.save = null; cur.kind = ''; saves(); }));
        pick(ui.save); focus($('[data-mg=go]'));
    }

    // il livello della CPU si sceglie prima di ogni partita giocata (presentazione della partita), non qui
    function startCareer(team) {
        MC().restoreWorld();
        const y = new Date().getMonth() >= 6 ? new Date().getFullYear() : new Date().getFullYear() - 1;
        career = MC().newCareer(team, y);
        career.name = autoName(team);
        tab = 'office';
        save(true);
        if (window.HILTelemetry) window.HILTelemetry.event('manager_career_start', { team, team_league: (CLUB_ROSTERS[team] || {}).league || '', season_year: y });
        hub();
        toast(tr('Carriera salvata come "{0}"', career.name));
    }

    // ------------------------------------------------------------------ 3. ufficio e sezioni
    // ogni sezione: views() i riquadri fra cui scegliere, body(v) il riquadro, side(v) la parte destra, acts(v) i pulsanti di quello che è scelto
    const TABS = [['squad', 'Rosa'], ['market', 'Mercato'], ['sponsors', 'Sponsor'], ['infirmary', 'Infermeria'], ['comps', 'Competizioni'], ['finance', 'Finanze'], ['messages', 'Messaggi']];
    const SEC = {};
    const unread = () => career.messages.filter(m => !m.read).length;
    const mineOf = () => MC().teamPlayers(career, career.user);
    const incoming = () => career.market.incoming.filter(o => o.status === 'open' && career.players[o.pid]);
    const count = id => (id === 'messages' ? unread() : id === 'infirmary' ? mineOf().filter(p => p.inj).length : id === 'sponsors' ? career.sponsors.offers.length : id === 'market' ? incoming().length : 0);
    const view = () => { const V = SEC[tab].views ? SEC[tab].views() : []; return V.some(v => v[0] === ui.view[tab]) ? ui.view[tab] : V.length ? V[0][0] : ''; };

    function setTab(t, v) { tab = t; if (v) ui.view[t] = v; hub(); }
    // keep: selettore del pulsante che resta scelto dopo l'aggiornamento
    function hub(keep) {
        const c = career, S = SEC[tab], v = view(), low = c.balance < MC().monthlyCosts(c) * 2;
        frame('hub', 'cx-hub mg-hub', `${BG}<header class="mx-top cx-top"></header><section class="mx-panel cx-panel"></section><section class="tp-hero cx-hero" aria-live="polite"></section><footer class="mx-tiles mg-tiles"></footer>`);
        cur.el.dataset.tab = tab; cur.el.dataset.v = v; lights(c.user);
        $('.cx-top').innerHTML = `${crest(c.user)}<div><p>${esc(tab === 'office' ? tr('{0} • Stagione {1}', MC().CFG.DIV[MC().userDiv(c)].name, MC().seasonLabelOf(c.seasonYear)) : MC().clubName(c.user))}</p><h1${tab === 'office' ? ' translate="no"' : ''}>${esc(tab === 'office' ? MC().clubName(c.user) : tr(TABS.find(t => t[0] === tab)[1]))}</h1></div>
            <ul class="mg-status"><li><b>${esc(MC().dateLabel(c.date))}</b>${esc(tr('Oggi'))}</li><li><b class="${low ? 'mg-neg' : ''}">${eur(c.balance)}</b>${esc(tr('Saldo'))}</li><li class="k-fans"><b>${Math.round(c.fans)}</b>${esc(tr('Tifosi'))}</li></ul>`;
        body(); side(); if (keep) focus($(keep) || $('[data-focus]')); else focus($('[data-focus]'));
    }
    function body() {
        const S = SEC[tab], v = view(); $('.cx-panel').innerHTML = S.body(v);
        if (S.bind) S.bind(v);
        $$('.cx-panel [data-pick]').forEach(b => { b.onclick = () => { const was = b.classList.contains('is-on'); ui.sel[tab + v] = b.dataset.pick; $$('.cx-panel [data-pick]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); }); if (S.pick) S.pick(b.dataset.pick, b); if (!was) side(); }; });
        if (window.UIKit && window.UIKit.scanPagers) window.UIKit.scanPagers(cur.el);
        const box = $('.cx-panel .cx-scroll'), me = box && box.querySelector('.is-on, .is-me'); if (!me) return;
        if (box._ukPager) { box._ukPager.refresh(true); if (box._ukPager.pages.length > 1) { box._ukPager.showItem(me); return; } }
        const r = me.getBoundingClientRect(), q = box.getBoundingClientRect(); if (r.bottom > q.bottom || r.top < q.top) box.scrollTop += r.top - q.top - (q.height - r.height) / 2;
    }
    // parte destra e pulsanti: si rifanno anche quando si sceglie una riga
    function side() {
        const S = SEC[tab], v = view(), T = $('.mg-tiles'), at = document.activeElement && T.contains(document.activeElement);
        const h = S.side ? S.side(v) : '', box = $('.cx-hero'); box.innerHTML = h; box.className = `tp-hero cx-hero ${(S.sideCls && S.sideCls(v)) || ''}`; cur.el.classList.toggle('is-wide', !h);
        const acts = (S.acts ? S.acts(v) : []).filter(Boolean), V = S.views ? S.views() : [], go = acts.some(a => a.go), first = tab !== 'office' && !go;
        const act = (a, i) => tile(a.go ? 'is-go' : '', `data-act="${i}"${a.go ? ' data-focus' : ''}${a.off ? ' disabled' : ''}`, a.ic, tr(a.label), a.sub || '');
        T.className = 'mx-tiles mg-tiles ' + (tab === 'office' ? 'is-home' : 'is-sec');
        T.innerHTML = tab === 'office'
            ? TABS.map(([id, l]) => tile('mg-nav', `data-tab="${id}"`, id, tr(l), '', count(id))).join('') + tile('is-back', 'data-mg="exit" data-keyback', 'back', tr('Esci'), tr('Carriera salvata')) + acts.map(act).join('')
            : tile('is-back', `data-tab="office" data-keyback${first && V.length < 2 ? ' data-focus' : ''}`, 'back', tr('Ufficio')) + (V.length > 1 ? `<div class="mg-views">${V.map(([id, ic, l, n]) => tile('mg-view' + (id === v ? ' is-on' : ''), `data-view="${id}" aria-pressed="${id === v}"${first && id === v ? ' data-focus' : ''}`, ic, tr(l), '', n)).join('')}</div>` : '') + (acts.length ? `<div class="mg-acts">${acts.map(act).join('')}</div>` : '');
        T.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { const from = tab; setTab(b.dataset.tab); if (b.dataset.tab === 'office') focus($(`[data-tab="${from}"]`)); }; });
        T.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => { if (b.dataset.view === v) return; ui.view[tab] = b.dataset.view; ui.turn = ui.phase = null; hub(`[data-view="${b.dataset.view}"]`); }; });
        T.querySelectorAll('[data-act]').forEach(b => { const a = acts[+b.dataset.act]; b.onclick = () => (a.sure ? sure(b, a.sure, a.fn) : a.fn()); });
        on('[data-mg=exit]', exitToMenu); if (at) focus($('[data-focus]'));
    }
    // la riga scelta di un elenco (la prima se quella di prima non c'è più)
    function chosen(list, v) { const k = tab + v, id = ui.sel[k], p = list.find(x => String(x.id) === String(id)) || list[0]; if (p) ui.sel[k] = p.id; return p; }
    const row = (id, sel, html, cls) => `<button type="button" class="mg-row ${cls || ''}${sel ? ' is-on' : ''}" data-pick="${esc(id)}" aria-pressed="${!!sel}">${html}</button>`;
    const refresh = msg => { if (msg) toast(msg); save(true); hub(); };

    // --- Ufficio: a sinistra il club e le cose da fare, a destra il prossimo impegno
    SEC.office = {
        body() {
            const c = career, M = MC(), pos = M.currentRank(c), inj = count('infirmary'), offers = incoming().length, sp = c.sponsors.offers.length, fs = M.freeSlots(c), free = fs.main + fs.sec, todo = [], form = c.form.slice(-5);
            if (c.balance < M.monthlyCosts(c) * 2) todo.push(['finance', '', 'is-bad', tr('Cassa quasi vuota'), tr('Le spese fisse sono {0} al mese', eur(M.monthlyCosts(c)))]);
            if (offers) todo.push(['market', 'offers', 'is-warn', tr(offers > 1 ? '{0} offerte per i tuoi giocatori' : '{0} offerta per i tuoi giocatori', offers), tr('Accetta o rifiuta')]);
            if (sp) todo.push(['sponsors', 'offers', 'is-warn', tr(sp > 1 ? '{0} proposte di sponsor' : '{0} proposta di sponsor', sp), tr('Accetta o rifiuta')]);
            if (inj) todo.push(['infirmary', '', 'is-bad', tr(inj > 1 ? '{0} infortunati' : '{0} infortunato', inj), mineOf().filter(p => p.inj).map(p => p.name).join(', ')]);
            if (c.window) todo.push(['market', 'find', 'is-ok', tr(c.window === 'summer' ? 'Mercato estivo aperto' : 'Mercato di gennaio aperto'), tr('Rosa: {0} giocatori su {1}', M.counts(c, c.user).total, M.CFG.MAX_ROSTER)]);
            if (free && !sp) todo.push(['sponsors', 'deals', 'is-ok', tr(free > 1 ? '{0} spazi sponsor liberi' : '{0} spazio sponsor libero', free), tr('Le proposte arrivano da sole')]);
            const msgs = c.messages.slice(0, 4);
            return `<div class="mg-kpis">${kpi(pos ? I18N.ord(pos) : '–', M.CFG.DIV[M.userDiv(c)].name)}${kpi(Math.round(c.fans), M.fansMood(c.fans))}${kpi(eur(M.sponsorMonthly(c) - M.monthlyCosts(c)), 'Fisse al mese')}${kpi(form.length ? `<span class="cx-form">${form.map(x => `<i class="${x === 'W' ? 'w' : 'l'}">${I18N.lang === 'en' ? x : x === 'W' ? 'V' : 'S'}</i>`).join('')}</span>` : '–', 'Ultime partite')}</div>
                <div class="mg-cols"><section><h3>${esc(tr('Da fare'))}</h3><div class="mg-list">${todo.slice(0, 4).map(([t, v, k, a, b]) => `<button type="button" class="mg-row is-todo ${k}" data-go="${t}" data-gov="${v}"><span><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`).join('') || empty('Tutto in ordine')}</div></section>
                <section><h3>${esc(tr('Ultimi messaggi'))}</h3><div class="mg-list">${msgs.map(m => `<button type="button" class="mg-row is-msg${m.read ? '' : ' is-new'}" data-msg="${m.id}"><span><b>${esc(M.msgTitle(m))}</b><small>${esc(M.dateLabel(m.d))} • ${esc(tr(M.CAT[m.cat] || ''))}</small></span></button>`).join('') || empty('Nessun messaggio')}</div></section></div>`;
        },
        bind() {
            $$('[data-go]').forEach(b => { b.onclick = () => setTab(b.dataset.go, b.dataset.gov); });
            $$('[data-msg]').forEach(b => { b.onclick = () => { ui.msgCat = 'all'; ui.sel.messages = b.dataset.msg; setTab('messages'); }; });
        },
        side() {
            const c = career, M = MC(), ev = M.nextEvent(c), f = ev && M.userFixture(c, ev);
            if (c.over || !ev) return `${big(c.user)}<div class="tp-id"><h2>${esc(tr('Carriera terminata'))}</h2></div>`;
            if (!f) return `${big(c.user)}<div class="tp-id"><h2>${esc(M.evLabel(ev.label))}</h2><p>${esc(M.dateLabel(ev.date, true))}${esc(eventHint(ev))}</p></div>`;
            const a = CLUB_RATINGS[f.home], b = CLUB_RATINGS[f.away], ko = kickoffOf(ev, f), venue = ev.kind === 'euro' && c.euro ? c.euro.venue : (HOME_CLUB_ARENAS[f.home] || f.home), S = (id, l) => `<div class="${id === c.user ? 'is-me' : ''}">${big(id)}<b translate="no"${short(id).length > 11 ? ' class="is-long"' : ''}>${esc(short(id))}</b><small>${esc(tr(l))}</small></div>`;
            const photo = window.HIL_ARENA_PHOTO ? window.HIL_ARENA_PHOTO(venue) : `assets/arenas/screen/${venue}.jpg`;
            return `<h2 class="cx-when">${esc(M.evLabel(ev.label))}</h2><div class="cx-duel">${S(f.home, 'Casa')}${S(f.away, 'Ospiti')}</div>
                <dl class="cx-vs">${[['off', 'Attacco'], ['def', 'Difesa'], ['goa', 'Portiere']].map(([k, l]) => `<div><dd>${a[k]}</dd><dt>${esc(tr(l))}</dt><dd>${b[k]}</dd></div>`).join('')}</dl>
                <div class="cx-venue" style="background-image:url('${photo}')"><b>${esc(ev.kind === 'euro' && c.euro ? window.WSE.venueTitle(c.euro) : M.arenaName(f.home))}</b><span>${esc(tr('{0} • ore {1}', M.dateLabel(ev.date, true), ko.time))}</span></div>`;
        },
        sideCls() { const ev = MC().nextEvent(career); return !career.over && ev && MC().userFixture(career, ev) ? 'is-match' : ''; },
        acts() {
            const c = career; if (c.over) return [{ go: 1, ic: 'go', label: 'Carriera terminata', fn: over }];
            const ev = MC().nextEvent(c), f = ev && MC().userFixture(c, ev); if (!ev) return [];
            return f ? [{ ic: 'sim', label: 'Simula', sub: tr('Solo il risultato'), fn: () => runAdvance(null) }, { go: 1, ic: 'go', label: 'Gioca', sub: `${short(f.home)} - ${short(f.away)}`, fn: () => playMatch(ev, f) }] : [{ go: 1, ic: 'go', label: 'Continua', sub: MC().evLabel(ev.label), fn: () => runAdvance(null) }];
        }
    };
    function eventHint(ev) {
        const h = {
            market: ' • Settimana di trattative: arrivano offerte e proposte di sponsor',
            season_start: ' • Chiude il mercato estivo e parte il campionato',
            winter_open: ' • Si apre il mercato di gennaio',
            winter_close: ' • Ultimo giorno di mercato',
            season_end: ' • Premi, bilanci, rinnovi e ritiri',
            league: ' • Turno di riposo per la tua squadra',
            playoff: ' • La tua squadra non gioca in questo turno',
            euro_draw: ' • Qualificate, sede e sorteggio dei gironi del torneo europeo',
            euro: ' • La tua squadra ha già finito il torneo',
            cup: career && career.cup && career.cup.cup && career.cup.cup.v === 2 && career.cup.phase === 'cup' && window.CUP.exitPhase(career.cup.cup, career.user) < 0 ? ' • La tua squadra non gioca in questo turno' : ' • La tua squadra non è più in coppa'
        }[ev.kind];
        return h ? ' • ' + _t(h.slice(3)) : '';
    }
    // esito europeo salvato in italiano ('Vinta', 'Finale', '5° posto', 'Quarti di finale'...)
    function euroLabel(v) {
        const m = /^(\d+)° posto$/.exec(v || '');
        return m ? _t('{0} posto', I18N.ord(+m[1])) : _t(v || '—');
    }

    // --- Rosa
    const player = (p, team, list) => `${big(team)}<div class="tp-id"><h2 translate="no">${esc(fullName(p))}</h2><p>${esc(role(p))} • ${esc(tr('{0} anni', p.age))}${p.num != null && p.team ? ` • N° ${esc(p.num)}` : ''}</p></div>${facts([['Valutazione', ovr(p)], ...list])}`;
    const ORDER = { G: 0, D: 1, F: 2 };
    SEC.squad = {
        views: () => [['list', 'squad', 'Giocatori'], ['lines', 'lines', 'Formazione']],
        list: () => mineOf().sort((a, b) => ORDER[a.pos] - ORDER[b.pos] || b.ovr - a.ovr),
        where() { const L = MC().lineup(career, career.user), w = {}; w[L.goalie.id] = tr('Titolare'); L.backups.forEach(p => { w[p.id] = tr('Riserva'); }); L.lines.forEach((l, i) => [l.C, l.LW, l.RW, l.D].forEach(p => { w[p.id] = tr('Linea {0}', i + 1); })); return w; },
        body(v) {
            const c = career, M = MC(), k = M.counts(c, c.user);
            if (v === 'lines') {
                const L = M.lineup(c, c.user), slot = (p, r) => `<div class="${p.placeholder ? 'is-off' : ''}"><small>${esc(tr(ROLE_DETAIL[r]))}</small><b translate="no">${esc(p.name)}</b>${ovr(p)}</div>`;
                return `<div class="mg-lines cx-scroll"><section><h3>${esc(tr('In porta'))}</h3><div class="is-two">${slot(L.goalie, 'G')}${L.backups.filter(p => p.pos === 'G').slice(0, 1).map(p => slot(p, 'G')).join('')}</div></section>${L.lines.map((l, i) => `<section><h3>${esc(tr('Linea {0}', i + 1))}</h3><div>${slot(l.LW, 'LW')}${slot(l.C, 'C')}${slot(l.RW, 'RW')}${slot(l.D, 'D')}</div></section>`).join('')}</div><p class="cx-legend"><span>${esc(tr('La formazione si fa da sola: giocano i migliori che stanno bene'))}</span></p>`;
            }
            const w = this.where(), ps = this.list(), sel = chosen(ps, v);
            return `<div class="mg-list mg-players cx-scroll" data-pager="y">${ps.map(p => row(p.id, p === sel, `<em>${esc(p.num)}</em><span><b translate="no">${esc(p.name)}</b><small>${esc(role(p))}</small></span><small class="k-a">${esc(tr('{0} anni', p.age))}</small><small class="k-b">${p.inj ? `<u class="mg-tg is-bad">${esc(tr('Infortunato'))}</u>` : p.forSale ? `<u class="mg-tg is-warn">${esc(tr('In vendita'))}</u>` : esc(w[p.id] || tr('Riserva'))}</small>${ovr(p)}`)).join('')}</div>
                <p class="cx-legend"><span>${esc(tr('{0} giocatori, da {1} a {2}', k.total, M.CFG.MIN_ROSTER, M.CFG.MAX_ROSTER))}</span><span>${esc(tr('Stipendi: {0} al mese', eur(M.payroll(c))))}</span></p>`;
        },
        side(v) {
            const c = career, M = MC();
            if (v === 'lines') { const r = CLUB_RATINGS[c.user], k = (n, l) => `<div class="mx-kpi"><b>${n}</b><span>${esc(tr(l))}</span><i><u style="width:${n}%"></u></i></div>`; return `${big(c.user)}<div class="tp-id"><h2>${esc(tr('La squadra oggi'))}</h2><p>${esc(availability())}</p></div><div class="tp-kpis">${k(r.off, 'Attacco')}${k(r.def, 'Difesa')}${k(r.goa, 'Portiere')}</div>`; }
            const p = chosen(this.list(), v); if (!p) return '';
            return player(p, c.user, [['Posto in squadra', esc(this.where()[p.id] || tr('Riserva'))], ['Valore', eur(M.valueOf(p))], ['Stipendio al mese', eur(p.salary)], p.inj && [tr(p.inj.t), esc(tr('{0} giorni', Math.max(0, M.dDiff(c.date, p.inj.until)))), 'mg-neg']]);
        },
        acts(v) {
            if (v === 'lines') return []; const p = chosen(this.list(), v), c = career; if (!p) return [];
            return [{ ic: 'bin', label: 'Svincola', sub: c.window ? tr('Costa {0}', eur(p.salary * 2)) : tr('Solo a mercato aperto'), off: !c.window, sure: tr('Costa {0}', eur(p.salary * 2)), fn: () => refresh(MC().releasePlayer(c, p.id).msg) },
                { go: 1, ic: 'tag', label: p.forSale ? 'Togli dal mercato' : 'Metti in vendita', sub: p.name, fn: () => { const yes = MC().toggleForSale(c, p.id); refresh(tr(yes ? 'In vendita: arriveranno offerte durante il mercato' : 'Tolto dal mercato')); } }];
        }
    };
    const availability = () => { const inj = mineOf().filter(p => p.inj || p.sus); return inj.length ? tr('Indisponibili: {0}', inj.map(p => p.name + (p.sus ? ` (${tr('squalificato')})` : '')).join(', ')) : tr('Tutta la rosa a disposizione'); };

    // --- Mercato
    const POS_OPTS = [['all', 'Tutti'], ['G', 'Portieri'], ['D', 'Difensori'], ['F', 'Attaccanti']], OVR_OPTS = [0, 60, 65, 70, 75, 80], FEE_OPTS = [0, 2000, 5000, 10000, 20000, 40000], SORT_OPTS = [['ovr', 'Migliori'], ['value', 'Prezzo'], ['age', 'Età']];
    SEC.market = {
        views: () => [['find', 'find', 'Cerca'], ['offers', 'market', 'Offerte ricevute', incoming().length]],
        teams: () => ['all', 'fa'].concat(career.teams.filter(t => t !== career.user)),
        found() {
            const M = MC(), f = ui.mkt, price = p => (p.team ? M.valueOf(p) : 0);
            return Object.values(career.players).filter(p => p.team !== career.user && (f.pos === 'all' || p.pos === f.pos) && (f.team === 'all' || (f.team === 'fa' ? !p.team : p.team === f.team)) && p.ovr >= f.minOvr && (!f.maxFee || price(p) <= f.maxFee))
                .sort({ ovr: (a, b) => b.ovr - a.ovr, value: (a, b) => price(a) - price(b), age: (a, b) => a.age - b.age }[f.sort]).slice(0, 120);
        },
        body(v) {
            const c = career, M = MC(), f = ui.mkt;
            if (v === 'offers') { const L = incoming(), sel = chosen(L, v); return L.length ? `<div class="mg-list cx-scroll" data-pager="y">${L.map(o => { const p = c.players[o.pid]; return row(o.id, o === sel, `${crest(o.buyer)}<span><b translate="no">${esc(short(o.buyer))}</b><small>${esc(tr('Vuole {0}', fullName(p)))}</small></span><small class="k-b">${esc(tr('Fino al {0}', M.dateLabel(o.expires)))}</small><strong>${eur(o.fee)}</strong>`, 'is-offer'); }).join('')}</div>` : empty('Nessuna offerta. Metti in vendita qualcuno dalla Rosa per attirarne.'); }
            const L = this.found(), sel = chosen(L, v), chip = (k, l, x) => `<div class="kp-turn mg-filter">${arrow(-1, `data-f="${k}" data-d`, 'Precedente')}<div><b>${esc(x)}</b><small>${esc(tr(l))}</small></div>${arrow(1, `data-f="${k}" data-d`, 'Successivo')}</div>`;
            return `<div class="mg-filters">${chip('pos', 'Ruolo', tr(POS_OPTS.find(o => o[0] === f.pos)[1]))}${chip('team', 'Squadra', f.team === 'all' ? tr('Tutte') : f.team === 'fa' ? tr('Svincolati') : short(f.team))}${chip('minOvr', 'Valutazione', f.minOvr ? tr('Da {0} in su', f.minOvr) : tr('Tutte'))}${chip('maxFee', 'Prezzo', f.maxFee ? tr('Fino a {0}', eur(f.maxFee)) : tr('Tutti'))}${chip('sort', 'Ordina per', tr(SORT_OPTS.find(o => o[0] === f.sort)[1]))}</div>
                ${L.length ? `<div class="mg-list mg-players cx-scroll" data-pager="y">${L.map(p => row(p.id, p === sel, `${p.team ? crest(p.team) : '<i class="cx-c is-none"></i>'}<span><b translate="no">${esc(p.name)}</b><small>${esc(p.team ? short(p.team) : tr('Svincolato'))}</small></span><small class="k-a">${esc(role(p))}, ${p.age}</small><small class="k-b">${p.inj ? `<u class="mg-tg is-bad">${esc(tr('Infortunato'))}</u>` : p.team ? eur(M.valueOf(p)) : esc(tr('Gratis'))}</small>${ovr(p)}`)).join('')}</div>` : empty('Nessun giocatore con questi filtri')}
                <p class="cx-legend"><span>${esc(c.window ? tr(c.window === 'summer' ? 'Mercato estivo aperto' : 'Mercato di gennaio aperto') : tr('Mercato chiuso • riapre a fine stagione e a gennaio'))}</span><span>${esc(tr('{0} risultati', L.length))}</span></p>`;
        },
        bind() {
            const f = ui.mkt, opts = { pos: POS_OPTS.map(o => o[0]), team: this.teams(), minOvr: OVR_OPTS, maxFee: FEE_OPTS, sort: SORT_OPTS.map(o => o[0]) };
            $$('[data-f]').forEach(b => { b.onclick = () => { const k = b.dataset.f, L = opts[k], d = +b.dataset.d; f[k] = L[(L.indexOf(f[k]) + d + L.length) % L.length]; delete ui.sel.marketfind; hub(`[data-f="${k}"][data-d="${d}"]`); }; });
        },
        side(v) {
            const c = career, M = MC();
            if (v === 'offers') { const o = chosen(incoming(), v); if (!o) return ''; const p = c.players[o.pid]; return player(p, o.buyer, [['Offerta', eur(o.fee), o.fee >= M.valueOf(p) ? 'mg-pos' : ''], ['Valore', eur(M.valueOf(p))], ['Stipendio al mese', eur(p.salary)]]); }
            const p = chosen(this.found(), v); if (!p) return `${big(c.user)}<div class="tp-id"><p>${esc(tr('Cambia i filtri per trovare altri giocatori'))}</p></div>`;
            return player(p, p.team || c.user, [['Squadra', esc(p.team ? short(p.team) : tr('Svincolato'))], ['Valore', p.team ? eur(M.valueOf(p)) : esc(tr('Gratis'))], ['Stipendio al mese', eur(p.salary)], p.inj && [tr(p.inj.t), esc(tr('{0} giorni', Math.max(0, M.dDiff(c.date, p.inj.until)))), 'mg-neg']]);
        },
        acts(v) {
            if (v === 'offers') { const o = chosen(incoming(), v); return o ? [{ ic: 'no', label: 'Rifiuta', sub: short(o.buyer), fn: () => refresh(MC().answerIncoming(career, o.id, false).msg) }, { go: 1, ic: 'yes', label: 'Accetta', sub: eur(o.fee), fn: () => refresh(MC().answerIncoming(career, o.id, true).msg) }] : []; }
            const p = chosen(this.found(), v); if (!p) return []; const no = MC().marketBlock(career, p);
            return [{ go: 1, ic: 'market', label: "Fai un'offerta", sub: p.name, fn: () => (no ? toast(no) : offer(p.id)) }];
        }
    };
    // offerta: cartellino al club e stipendio al giocatore, con la previsione di cassa
    function offer(pid) {
        const c = career, M = MC(), p = c.players[pid], value = p.team ? M.valueOf(p) : 0, val = { fee: p.team ? Math.round(value / 500) * 500 : 0, salary: Math.max(50, Math.round(Math.max(p.salary, M.salaryFor(p.ovr)) / 10) * 10) }, STEP = { fee: 500, salary: 20 };
        const field = (k, l) => `<div class="mg-field"><h3>${esc(tr(l))}</h3><div class="kp-turn">${arrow(-1, `data-st="${k}" data-d`, 'Meno')}<div><input type="number" min="0" step="${k === 'fee' ? 500 : 10}" data-in="${k}" value="${val[k]}" data-keynav-own="y" inputmode="numeric" aria-label="${esc(tr(l))}"><small>${esc(tr('euro'))}</small></div>${arrow(1, `data-st="${k}" data-d`, 'Più')}</div></div>`;
        frame('offer', 'cx-hub mg-hub mg-offerta', `${BG}<header class="mx-top cx-top">${crest(p.team || c.user)}<div><p>${esc(p.team ? tr('Trattativa con {0}', M.clubName(p.team)) : tr('Giocatore svincolato'))}</p><h1>${esc(tr('La tua offerta'))}</h1></div></header>
            <section class="mx-panel cx-panel">${p.team ? field('fee', 'Al club, per il cartellino') : ''}${field('salary', 'Al giocatore, ogni mese')}<div class="mg-look" role="status"></div></section><section class="tp-hero cx-hero"></section>
            <footer class="mx-tiles cx-t2">${tile('is-back', 'data-mg="back" data-keyback', 'back', tr('Annulla'))}${tile('is-go', 'data-mg="send" data-focus', 'market', tr('Invia offerta'), ' ')}</footer>`);
        lights(p.team || c.user);
        const inp = k => $(`[data-in="${k}"]`), num = k => (inp(k) ? Math.max(0, +inp(k).value || 0) : 0);
        const draw = msg => {
            const look = M.cashOutlook(c, num('fee'), num('salary')), when = look.d ? M.dateLabel(look.d) : tr('subito'), tries = (c.market.neg[pid] || { tries: 0 }).tries;
            $('.mg-look').innerHTML = `${msg ? `<p class="is-bad">${esc(msg)}</p>` : ''}<p class="${look.min < 0 ? 'is-bad' : ''}">${esc(look.min < 0 ? tr('Con questa offerta il saldo scenderebbe a {0} ({1}): la società non la firmerebbe.', eur(look.min), when) : tr('Saldo previsto nel mese peggiore: {0} ({1})', eur(look.min), when))}</p>`;
            $('.cx-hero').innerHTML = player(p, p.team || c.user, [['Valore', p.team ? eur(value) : esc(tr('Gratis'))], ['Stipendio al mese', eur(p.salary)], ['Il tuo saldo', eur(c.balance)], ['Tentativi', tr('{0} di {1}', tries, 3)]]);
            $('[data-mg=send] span').textContent = p.name;
        };
        const back = () => { tab = 'market'; ui.view.market = 'find'; hub(); };
        $$('[data-st]').forEach(b => { b.onclick = () => { const k = b.dataset.st; inp(k).value = Math.max(0, num(k) + +b.dataset.d * STEP[k]); draw(); }; });
        $$('[data-in]').forEach(i => i.addEventListener('input', () => draw()));
        on('[data-mg=back]', back);
        on('[data-mg=send]', () => {
            const r = M.makeOffer(c, pid, num('fee'), num('salary')); save(true); if (r.ok) { toast(r.msg); back(); return; }
            if (r.ask && r.stage === 'club' && inp('fee')) inp('fee').value = r.ask; if (r.ask && r.stage === 'player') inp('salary').value = r.ask;
            draw(r.msg); if (r.closed) { $('[data-mg=send]').disabled = true; focus($('[data-mg=back]')); }
        });
        draw(); focus($('[data-mg=send]'));
    }

    // --- Sponsor
    SEC.sponsors = {
        views: () => [['deals', 'sponsors', 'Contratti'], ['offers', 'messages', 'Proposte', career.sponsors.offers.length]],
        body(v) {
            const c = career, M = MC(), logo = s => `<i class="cx-plate"><img src="${esc(s.logo)}" alt=""></i>`;
            if (v === 'offers') { const L = c.sponsors.offers, sel = chosen(L, v); return L.length ? `<div class="mg-list mg-deals cx-scroll" data-pager="y">${L.map(o => { const s = M.sponsorById(o.sid); return row(o.id, o === sel, `${logo(s)}<span><b translate="no">${esc(s.name)}</b><small>${esc(tr(o.slot === 'main' ? 'Sponsor di maglia' : 'Secondario'))}</small></span><small class="k-b">${esc(tr('Fino al {0}', M.dateLabel(o.expires)))}</small><strong>${eur(o.monthly)}</strong>`); }).join('')}</div>` : empty('Nessuna proposta in sospeso: ne arrivano soprattutto durante il mercato.'); }
            const main = c.sponsors.active.find(a => a.slot === 'main'), secs = c.sponsors.active.filter(a => a.slot === 'sec');
            const line = (a, l) => { if (!a) return `<div class="mg-row is-free"><i class="cx-plate"></i><span><b>${esc(tr('Spazio libero'))}</b><small>${esc(tr(l))}</small></span></div>`; const s = M.sponsorById(a.sid); return `<div class="mg-row">${logo(s)}<span><b translate="no">${esc(s.name)}</b><small>${esc(tr(l))} • ${esc(tr('fino al {0}', M.seasonLabelOf(a.until)))}</small></span><small class="k-b">${esc(tr('Vittoria {0}, trofeo {1}', '+' + eur(a.winBonus), '+' + eur(a.trophyBonus)))}</small><strong>${eur(a.monthly)}</strong></div>`; };
            return `<div class="mg-list mg-deals is-fill cx-scroll" data-pager="y">${line(main, 'Sponsor di maglia')}${[0, 1, 2, 3].map(i => line(secs[i], 'Secondario')).join('')}</div><p class="cx-legend"><span>${esc(tr('Più vinci e più i tifosi sono contenti, più grandi sono gli sponsor'))}</span></p>`;
        },
        side(v) {
            const c = career, M = MC(), stars = n => `${'★'.repeat(n)}<i class="mg-dim">${'★'.repeat(5 - n)}</i>`;
            if (v === 'offers') { const o = chosen(c.sponsors.offers, v); if (!o) return ''; const s = M.sponsorById(o.sid); return `<div class="mg-brand"><i class="cx-plate"><img src="${esc(s.logo)}" alt=""></i></div><div class="tp-id"><h2 translate="no">${esc(s.name)}</h2><p>${esc(tr(s.sector))}</p></div>${facts([['Al mese', eur(o.monthly)], ['Durata', esc(tr(o.seasons > 1 ? '{0} stagioni' : '{0} stagione', o.seasons))], ['Livello', stars(s.tier)], M.freeSlots(c)[o.slot] > 0 ? null : ['Spazio', esc(tr('Occupato')), 'mg-neg']])}`; }
            return `${big(c.user)}<div class="tp-id"><h2>${eur(M.sponsorMonthly(c))}</h2><p>${esc(tr('Dagli sponsor ogni mese'))}</p></div>${facts([['Reputazione', Math.round(c.rep)], ['Sponsor interessati', stars(M.maxTier(c.rep))], ['Spazi liberi', M.freeSlots(c).main + M.freeSlots(c).sec]])}`;
        },
        acts(v) {
            if (v !== 'offers') return []; const o = chosen(career.sponsors.offers, v); if (!o) return []; const free = MC().freeSlots(career)[o.slot] > 0;
            return [{ ic: 'no', label: 'Rifiuta', fn: () => { MC().rejectSponsor(career, o.id); refresh(tr('Proposta rifiutata')); } }, { go: 1, ic: 'yes', label: 'Firma', sub: free ? tr('{0} al mese', eur(o.monthly)) : tr('Spazio occupato'), off: !free, fn: () => { const r = MC().acceptSponsor(career, o.id); refresh(r.ok ? tr('Contratto firmato') : r.msg); } }];
        }
    };

    // --- Infermeria
    SEC.infirmary = {
        views: () => [['mine', 'infirmary', 'La tua squadra', count('infirmary')], ['others', 'teams', 'Le altre']],
        list: v => Object.values(career.players).filter(p => p.team && p.inj && (p.team === career.user) === (v === 'mine')).sort((a, b) => a.inj.until.localeCompare(b.inj.until)),
        body(v) {
            const c = career, M = MC(), L = this.list(v), sel = chosen(L, v), left = p => Math.max(0, M.dDiff(c.date, p.inj.until));
            return L.length ? `<div class="mg-list mg-players cx-scroll" data-pager="y">${L.map(p => row(p.id, p === sel, `${v === 'mine' ? `<em>${esc(p.num)}</em>` : crest(p.team)}<span><b translate="no">${esc(p.name)}</b><small>${esc(tr(p.inj.t))}</small></span><i class="mg-bar"><u style="width:${Math.round(100 * (1 - left(p) / Math.max(1, p.inj.days)))}%"></u></i><small class="k-b">${esc(tr('{0} giorni', left(p)))}</small>${ovr(p)}`)).join('')}</div>` : empty(v === 'mine' ? 'Nessun infortunato: tutta la rosa è a disposizione.' : 'Nessun infortunato nelle altre squadre');
        },
        side(v) {
            const c = career, M = MC(), p = chosen(this.list(v), v), ps = mineOf(), hs = ps.filter(x => !x.inj && x.pos !== 'G').length, hg = ps.filter(x => !x.inj && x.pos === 'G').length, ok = hs >= 12 && hg >= 1;
            if (p) return player(p, p.team, [['Infortunio', esc(tr(p.inj.t))], ['Torna il', esc(M.dateLabel(p.inj.until, true))]]);
            return v === 'mine' ? `${big(c.user)}<div class="tp-id"><h2>${esc(tr(ok ? 'Formazione completa' : 'Formazione incompleta'))}</h2><p>${esc(tr(ok ? 'Si può giocare' : 'Giocano anche i giovani'))}</p></div>${facts([['Portieri sani', hg, hg ? '' : 'mg-neg'], ['Giocatori di movimento sani', hs, hs >= 12 ? '' : 'mg-neg']])}` : '';
        }
    };

    // --- Competizioni: le stesse schermate della modalità Competizione
    SEC.comps = {
        list() { const c = career, ud = MC().userDiv(c), D = MC().CFG.DIV; return [['league', D[ud].name, c.league], c.other && ['other', D[ud === 'A' ? 'B' : 'A'].name, c.other], c.cup && ['cup', 'Coppa Italia', c.cup], c.euro && ['euro', 'European League', c.euro]].filter(Boolean); },
        state() { const L = this.list(), x = L.find(k => k[0] === ui.comp) || L[0]; ui.comp = x[0]; return x[2]; },
        views() { const s = this.state(), k = ui.comp; return (!s ? [] : k === 'cup' ? [['ko', 'ko', 'Fasi'], ['games', 'games', 'Partite']] : k === 'euro' ? [['groups', 'table', 'Gironi'], ['ko', 'ko', 'Fase finale'], ['teams', 'teams', 'Squadre'], ['games', 'games', 'Partite']] : [['table', 'table', 'Classifica'], ['ko', 'ko', 'Play-off'], ['games', 'games', 'Partite']]).concat([['story', 'book', 'Albo']]); },
        body(v) {
            const c = career, s = this.state(), nav = chips(this.list().map(([id, l]) => [id, l]), ui.comp, 'data-comp');
            if (v === 'story') return nav + (c.seasons.length ? `<div class="mg-list mg-story cx-scroll" data-pager="y">${c.seasons.slice().reverse().map(x => `<div class="mg-row"><em>${esc(x.label)}</em><span><b>${esc(x.divName || 'Serie A')}${x.pos ? ', ' + esc(tr('{0} posto', I18N.ord(x.pos))) : ''}${x.moved ? (/Promossa/.test(x.moved) ? ' ▲' : ' ▼') : ''}</b><small>${esc(tr('Play-off: {0} • Coppa Italia: {1}', tr(x.playoff), tr(x.cupWinner === c.user ? 'Vinta' : x.cup)))}${x.euro ? esc(' • European League: ' + euroLabel(x.euro)) : ''}</small></span><strong class="${pn(x.income + x.expense)}">${sign(x.income + x.expense)}</strong></div>`).join('')}</div>` : empty('La prima stagione è in corso'));
            if (!s) return nav + empty('Il campionato inizia a settembre');
            const r = window.CompScreens.section(s, X(), v, { turn: ui.turn, phase: ui.phase }); ui.turn = r.turn; ui.turns = r.turns; return nav + r.html;
        },
        bind() {
            $$('[data-comp]').forEach(b => { b.onclick = () => { ui.comp = b.dataset.comp; ui.turn = ui.phase = null; hub(`[data-comp="${ui.comp}"]`); }; });
            $$('[data-cx-turn]').forEach(b => { const d = +b.dataset.cxTurn; b.disabled = ui.turn + d < 0 || ui.turn + d >= ui.turns; b.onclick = () => { ui.turn += d; body(); const x = $(`[data-cx-turn="${d}"]`); focus(x.disabled ? $(`[data-cx-turn="${-d}"]`) : x); }; });
            $$('[data-cx-phase]').forEach(b => { b.onclick = () => { ui.phase = +b.dataset.cxPhase; body(); focus($(`[data-cx-phase="${ui.phase}"]`)); }; });
        },
        side(v) { const c = career, s = this.state(); if (v !== 'story' && (v !== 'table' || !s)) return ''; const n = c.trophies.length, pos = MC().currentRank(c); return `${big(c.user)}<div class="tp-id"><h2 translate="no">${esc(MC().clubName(c.user))}</h2><p>${esc(ui.comp === 'other' ? '' : s && v === 'table' ? E().progressLabel(s) : '')}</p></div>${facts([pos && v === 'table' && ui.comp !== 'other' && ['Posizione', esc(I18N.ord(pos))], ['Stagioni completate', c.seasons.length], ['Trofei', n]])}`; }
    };

    // --- Finanze
    SEC.finance = {
        views: () => [['trend', 'finance', 'Andamento'], ['split', 'table', 'Entrate e uscite'], ['moves', 'book', 'Movimenti']],
        sums() { const L = career.ledger.filter(l => l.s === career.seasonYear), by = cats => Object.keys(cats).map(k => ({ label: cats[k], v: Math.abs(L.filter(l => l.cat === k).reduce((a, l) => a + l.amt, 0)) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v); return { inc: L.filter(l => l.amt > 0).reduce((a, l) => a + l.amt, 0), exp: L.filter(l => l.amt < 0).reduce((a, l) => a + l.amt, 0), ins: by(MC().INCOME_CATS), outs: by(MC().EXPENSE_CATS) }; },
        body(v) {
            const c = career, M = MC();
            if (v === 'moves') { const cats = Object.assign({}, M.INCOME_CATS, M.EXPENSE_CATS), L = c.ledger.slice().reverse().slice(0, 60); return L.length ? `<div class="mg-list mg-moves cx-scroll" data-pager="y">${L.map(l => `<div class="mg-row"><em>${esc(M.dateLabel(l.d))}</em><span><b>${esc(cats[l.cat] || l.cat)}</b><small>${esc(M.ledgerNote(l))}</small></span><strong class="${pn(l.amt)}">${sign(l.amt)}</strong></div>`).join('')}</div>` : empty('Nessun movimento'); }
            if (v === 'split') { const s = this.sums(), max = Math.max(1, ...s.ins.concat(s.outs).map(x => x.v)), bars = (l, k) => l.map(x => `<div class="mg-split ${k}"><span>${esc(x.label)}</span><i><u style="width:${Math.max(1.5, 100 * x.v / max)}%"></u></i><b>${eur(x.v)}</b></div>`).join('') || empty('Nessun movimento'); return `<div class="mg-splits cx-scroll"><h3>${esc(tr('Entrate'))}<b>${eur(s.inc)}</b></h3>${bars(s.ins, 'is-in')}<h3>${esc(tr('Uscite'))}<b>${eur(-s.exp)}</b></h3>${bars(s.outs, 'is-out')}</div>`; }
            return `${chips([['season', 'Stagione'], ['all', 'Carriera']], ui.finRange, 'data-range')}<div class="mg-chart" data-chart></div><p class="cx-legend"><span>${esc(tr('Sotto lo zero il club fallisce. Stipendi, palazzetto e sponsor si regolano il primo di ogni mese.'))}</span></p>`;
        },
        bind() { $$('[data-range]').forEach(b => { b.onclick = () => { ui.finRange = b.dataset.range; hub(`[data-range="${ui.finRange}"]`); }; }); const box = $('[data-chart]'); if (box) requestAnimationFrame(() => { if (box.isConnected) drawChart(box); }); },
        side() { const c = career, M = MC(), s = this.sums(), low = c.balance < M.monthlyCosts(c) * 2; return `<div class="tp-id mg-cash"><h2 class="${low ? 'mg-neg' : ''}">${eur(c.balance)}</h2><p>${esc(tr('In cassa oggi'))}</p></div>${facts([['Entrate della stagione', eur(s.inc)], ['Uscite della stagione', eur(-s.exp)], ['Risultato', sign(s.inc + s.exp), pn(s.inc + s.exp)], ['Sponsor al mese', eur(M.sponsorMonthly(c))], ['Stipendi al mese', eur(M.payroll(c))], ['Palazzetto a settimana', eur(M.arenaFee(c.user, c))]])}`; },
        sideCls: () => 'is-cash'
    };

    // --- Messaggi: elenco a sinistra, lettura a destra
    SEC.messages = {
        list: () => career.messages.filter(m => ui.msgCat === 'all' || m.cat === ui.msgCat),
        body() {
            const M = MC(), L = this.list(), sel = chosen(L, ''), n = k => career.messages.filter(m => !m.read && m !== sel && (k === 'all' || m.cat === k)).length; if (sel) sel.read = true;
            const cats = [['all', 'Tutti']].concat(Object.keys(M.CAT).filter(k => career.messages.some(m => m.cat === k)).map(k => [k, M.CAT[k]]));
            return `${chips(cats.map(([k, l]) => [k, l, n(k)]), ui.msgCat, 'data-cat')}${L.length ? `<div class="mg-list cx-scroll" data-pager="y">${L.map(m => row(m.id, m === sel, `<span><b>${esc(M.msgTitle(m))}</b><small>${esc(M.dateLabel(m.d))} • ${m.act && !m.act.done ? `<u class="mg-tg is-warn">${esc(tr('Da rispondere'))}</u>` : esc(tr(M.CAT[m.cat] || ''))}</small></span>`, 'is-msg' + (m.read ? '' : ' is-new'))).join('')}</div>` : empty('Nessun messaggio')}`;
        },
        pick(id, b) { const m = career.messages.find(x => x.id === id); if (m) m.read = true; b.classList.remove('is-new'); },
        bind() { $$('[data-cat]').forEach(b => { b.onclick = () => { ui.msgCat = b.dataset.cat; delete ui.sel.messages; hub(`[data-cat="${ui.msgCat}"]`); }; }); },
        side() {
            const M = MC(), m = chosen(this.list(), ''); if (!m) return ''; const o = m.act && m.act.kind === 'sponsor' && career.sponsors.offers.find(x => x.id === m.act.ref), s = o && M.sponsorById(o.sid);
            return `<article class="mg-letter"><p>${esc(tr(M.CAT[m.cat] || ''))} • ${esc(M.dateLabel(m.d, true))}</p><h2>${esc(M.msgTitle(m))}</h2><div>${esc(M.msgBody(m))}</div>${s ? `<div class="mg-brand"><i class="cx-plate"><img src="${esc(s.logo)}" alt=""></i><b>${esc(tr('{0} al mese', eur(o.monthly)))}</b></div>` : ''}${m.act && m.act.done ? `<p><u class="mg-tg">${esc(m.act.done)}</u></p>` : ''}</article>`;
        },
        sideCls: () => 'is-letter',
        acts() {
            const m = chosen(this.list(), ''), all = unread() ? { ic: 'yes', label: 'Segna tutti letti', fn: () => { career.messages.forEach(x => { x.read = true; }); refresh(); } } : null; if (!m || !m.act || m.act.done) return [all];
            const sp = m.act.kind === 'sponsor', yes = () => { const r = sp ? MC().acceptSponsor(career, m.act.ref) : MC().answerIncoming(career, m.act.ref, true); refresh(sp && r.ok ? tr('Contratto firmato') : r.msg); }, no = () => { const r = sp ? MC().rejectSponsor(career, m.act.ref) : MC().answerIncoming(career, m.act.ref, false); refresh(sp ? tr('Proposta rifiutata') : r.msg); };
            return ['sponsor', 'cpu_offer'].includes(m.act.kind) ? [{ ic: 'no', label: 'Rifiuta', fn: no }, { go: 1, ic: 'yes', label: 'Accetta', sub: tr(sp ? 'Lo sponsor' : "L'offerta"), fn: yes }] : [all];
        }
    };

    // ------------------------------------------------------------------ 4. avanzamento del calendario
    function runAdvance(userResult) {
        const rep = MC().advance(career, userResult); save(true); tab = 'office'; ui.turn = ui.phase = null;
        if (career.over) { over(); return; } if (rep && rep.ev.kind === 'season_end') { seasonEnd(); return; } if (rep) report(rep); else hub();
    }
    // riepilogo dell'evento appena giocato: risultato e movimenti a sinistra, saldo e tifosi a destra
    function report(rep) {
        const c = career, sums = {}, cats = Object.assign({}, MC().INCOME_CATS, MC().EXPENSE_CATS), delta = rep.balanceAfter - rep.balanceBefore, m = rep.match, f = m && m.fixture, r = f && f.result; rep.money.forEach(x => { sums[x.cat] = (sums[x.cat] || 0) + x.amt; });
        const tag = !r ? '' : r.type === 'OT' ? tr('dopo il supplementare') : r.type === 'SO' ? tr('ai rigori {0}-{1}', r.so[0], r.so[1]) : '', inj = rep.injuries.map(id => c.players[id]).filter(p => p && p.team === c.user && p.inj), n = rep.messages.length;
        frame('report', 'cx-hub mg-hub mg-report', `${BG}<header class="mx-top cx-top">${crest(c.user)}<div><p>${esc(MC().dateLabel(rep.ev.date, true))}</p><h1>${esc(MC().evLabel(rep.ev.label))}</h1></div></header>
            <section class="mx-panel cx-panel">${r ? `<div class="mg-score"><div>${crest(f.home)}<b translate="no">${esc(short(f.home))}</b></div><strong>${r.hg} - ${r.ag}</strong><div>${crest(f.away)}<b translate="no">${esc(short(f.away))}</b></div><p>${esc(tr(m.won ? 'Vittoria' : 'Sconfitta'))}${tag ? ' ' + esc(tag) : ''}${m.people ? ' • ' + esc(tr('{0} spettatori', m.people)) : ''}</p></div>` : ''}
                <h3>${esc(tr('Movimenti'))}</h3><div class="mg-list mg-moves cx-scroll" data-pager="y">${Object.keys(sums).map(k => `<div class="mg-row"><span><b>${esc(cats[k] || k)}</b></span><strong class="${pn(sums[k])}">${sign(sums[k])}</strong></div>`).join('') || empty('Nessun movimento')}</div></section>
            <section class="tp-hero cx-hero is-cash"><div class="tp-id mg-cash"><h2>${eur(rep.balanceAfter)}</h2><p>${esc(tr('Saldo'))} <b class="${pn(delta)}">${sign(delta)}</b></p></div>${facts([['Tifosi', Math.round(c.fans) + (Math.abs(rep.fans) < .05 ? '' : ` <small class="${pn(rep.fans)}">${rep.fans > 0 ? '+' : ''}${rep.fans.toLocaleString(I18N.locale, { maximumFractionDigits: 1 })}</small>`)], ['Umore', esc(tr(MC().fansMood(c.fans)))], ...inj.map(p => [p.name, esc(tr('{0} giorni', p.inj.days)), 'mg-neg'])])}</section>
            <footer class="mx-tiles cx-t2">${tile(n ? '' : 'mg-off', `data-mg="msgs"${n ? '' : ' disabled'}`, 'messages', tr('Messaggi'), n ? tr(n > 1 ? '{0} nuovi' : '{0} nuovo', n) : tr('Nessuno nuovo'))}${tile('is-go', 'data-mg="ok" data-keyback data-focus', 'go', tr('Continua'), tr('Torna in ufficio'))}</footer>`);
        lights(c.user); on('[data-mg=ok]', () => setTab('office')); on('[data-mg=msgs]', () => { ui.msgCat = 'all'; delete ui.sel.messages; setTab('messages'); }); focus($('[data-focus]'));
        if (m && m.won && window.gameAudio && window.gameAudio.playStinger) window.gameAudio.playStinger('victory');
    }
    // schermate a tutta foto: fine stagione e fallimento
    function poster(cls, id, p, h1, h2, h3, text, list, tiles) {
        const th = ROSTER_THEMES[id] || {}, src = window.HIL_LINEUP_PHOTO ? window.HIL_LINEUP_PHOTO(th.photo) : 'assets/rosters_backgrounds/strip/' + th.photo;
        frame(cls, `cx-champion mg-poster ${cls}`, `<div class="ap-live"><div class="is-on" style="background-image:url('${src}');background-position:${th.focus || '50% 35%'}"></div></div>${BG}<div class="ap-shade"></div>
            <header class="mx-top"><p>${esc(p)}</p><h1>${esc(h1)}</h1></header><section class="cx-win"><div class="cx-big">${getClubLogoSVG(id, 'mx-crest')}</div><h2>${esc(h2)}</h2><h3>${esc(h3)}</h3><p>${text}</p>
            <div class="mg-kpis">${list.map(x => kpi(...x)).join('')}</div></section><footer class="mx-tiles cx-t2">${tiles}</footer>`); lights(id);
    }
    function seasonEnd() {
        const c = career, s = c.seasons[c.seasons.length - 1]; if (!s) { hub(); return; }
        const champ = s.champion === c.user, cupW = s.cupWinner === c.user, inA = (s.div || 'A') === 'A', res = s.income + s.expense;
        poster('is-season', champ ? c.user : s.champion, tr('Stagione {0} conclusa', s.label), MC().clubName(c.user), champ ? tr(inA ? "Campioni d'Italia!" : 'Serie B vinta!') : tr(inA ? 'Scudetto a {0}' : 'Serie B a {0}', MC().clubName(s.champion)), s.moved ? tr(s.moved) : '',
            esc(tr('Si apre il mercato estivo: rinforza la squadra, rinnova gli sponsor e preparati alla stagione {0} in {1}.', MC().seasonLabelOf(c.seasonYear), MC().CFG.DIV[MC().userDiv(c)].name)),
            [[s.pos ? esc(I18N.ord(s.pos)) : '–', s.divName || 'Serie A'], [esc(tr(s.playoff)), 'Play-off'], [esc(tr(cupW ? 'Vinta' : s.cup)), 'Coppa Italia'], ...(s.euro ? [[esc(euroLabel(s.euro)), 'European League']] : []), [sign(res), 'Bilancio', pn(res)]],
            tile('', 'data-mg="fin"', 'finance', tr('Finanze'), tr('Rivedi i conti')) + tile('is-go', 'data-mg="ok" data-keyback data-focus', 'go', tr('Avanti'), tr('Nuova stagione')));
        on('[data-mg=ok]', () => setTab('office')); on('[data-mg=fin]', () => setTab('finance')); focus($('[data-focus]'));
        if ((champ || cupW || s.euro === 'Vinta') && window.gameAudio && window.gameAudio.playStinger) window.gameAudio.playStinger('victory');
    }
    function over() {
        const c = career;
        poster('is-over', c.user, MC().dateLabel(c.over.date, true), MC().clubName(c.user), tr('Fallimento'), tr('La carriera termina qui'), esc(tr('Il saldo è sceso a {0} e il club non può più pagare stipendi e affitto.', eur(c.over.balance))),
            [[c.seasons.length, 'Stagioni completate'], [c.trophies.length, 'Trofei'], [Math.round(c.fans), 'Tifosi']], tile('is-back', 'data-mg="fin" data-keyback', 'finance', tr('Rivedi i conti')) + tile('is-go', 'data-mg="ok" data-focus', 'go', tr('Fine'), tr('Torna al menu')));
        on('[data-mg=ok]', exitToMenu); on('[data-mg=fin]', () => setTab('finance')); focus($('[data-focus]'));
    }
    // orario della partita dal calendario della carriera (giorno della settimana e mese veri): decide se si
    // gioca col sole o di sera (motore orari in competition.js)
    function kickoffOf(ev, f) {
        // European League: orari del programma del torneo (più partite al giorno nello stesso impianto)
        if (ev.kind === 'euro' && career.euro && window.WSE) return window.WSE.kickoff(career.euro, f);
        const d = new Date(ev.date + 'T12:00:00Z');
        return E().kickoff([career.id, ev.date, f.home, f.away].join('|'), d.getUTCMonth(), d.getUTCDay());
    }
    function playMatch(ev, f) {
        MC().syncWorld(career);
        matchConfig.homeClub = f.home;
        matchConfig.guestClub = f.away;
        matchConfig.arena = ev.kind === 'euro' && career.euro ? career.euro.venue : (HOME_CLUB_ARENAS[f.home] || f.home);
        matchConfig.continental = ev.kind === 'euro';      // coppa europea: arbitri e divisa World Skate anche fra squadre della stessa nazione
        matchConfig.userTeam = f.home === career.user ? 'home' : 'guest';
        const ko = kickoffOf(ev, f);
        matchConfig.timeOfDay = ko.daytime ? 'day' : 'night';      // partita pomeridiana o serale
        const label = `${MC().evLabel(ev.label)} • ${ko.label}`;
        const start = () => {
            liveMatch = { s: ev.comp === 'cup' ? career.cup : ev.comp === 'euro' ? career.euro : career.league, f };
            matchActive = true;
            // niente fun fact qui: compaiono solo entrando nelle modalità dalla schermata di avvio
            close();
            launchMatchFromCurrentConfig();
        };
        // maglie, poi presentazione della partita come nelle amichevoli: livello della CPU proposto (l'ultimo usato) e modificabile
        if (typeof preloadArenaModule === 'function') preloadArenaModule(matchConfig.arena);
        const back = () => { if (cur) focus($('[data-focus]')); };
        const kits = keep => window.KitPick.forMatch({ label, keep, onBack: back, onNext: intro });
        const intro = () => window.MatchIntro.open({
            kind: 'competition',
            label,
            onBack: () => kits(true),
            onPlay: id => { if (typeof setFreeMatchDifficulty === 'function') setFreeMatchDifficulty(id); start(); }
        });
        kits(false);
    }
    function onUserMatchFinished(res) {
        matchActive = false;
        if (!career) return;
        runAdvance(res);
    }
    function onUserMatchAbandoned() {
        matchActive = false;
        tab = 'office'; hub();
        toast(tr('Partita abbandonata • non è stata conteggiata'));
    }


    // grafico a linea del saldo: una serie, zero come riferimento, mirino con valore al passaggio
    function drawChart(box) {
        if (!box || !career) return;
        const c = career;
        const from = `${c.seasonYear}-07-01`;
        let pts = c.history.filter(h => ui.finRange === 'all' || h.d >= from);
        if (pts.length < 2) pts = c.history.slice(-2);
        if (pts.length === 1) pts = [pts[0], { d: c.date, b: pts[0].b }];
        const W = Math.max(240, box.clientWidth), H = Math.max(140, box.clientHeight);
        const pad = { l: 64, r: 14, t: 12, b: 26 };
        const t0 = +new Date(pts[0].d), t1 = Math.max(t0 + 864e5, +new Date(pts[pts.length - 1].d));
        let lo = Math.min(0, ...pts.map(p => p.b)), hi = Math.max(...pts.map(p => p.b), 1000);
        const span = hi - lo; hi += span * 0.08; if (lo < 0) lo -= span * 0.08;
        const x = t => pad.l + (W - pad.l - pad.r) * ((+new Date(t)) - t0) / (t1 - t0);
        const y = v => pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
        const step = niceStep((hi - lo) / 4);
        const ticks = [];
        for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
        const kfmt = v => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)));
        const months = [];
        const d0 = new Date(pts[0].d);
        for (let d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)); +d <= t1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (ui.finRange === 'all' ? 3 : 1), 1))) months.push(d.toISOString().slice(0, 10));
        const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.b).toFixed(1)}`).join('');
        const area = `${line}L${x(pts[pts.length - 1].d).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}L${x(pts[0].d).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}Z`;
        const last = pts[pts.length - 1];
        box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(_t('Andamento del saldo: ultimo valore {0}', MC().eur(last.b)))}">
            ${ticks.map(v => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">€ ${kfmt(v)}</text>`).join('')}
            ${months.map(m => `<text x="${x(m)}" y="${H - 8}" text-anchor="middle" class="ax">${MC().dateLabel(m).split(' ')[1]}${ui.finRange === 'all' ? ' ' + m.slice(2, 4) : ''}</text>`).join('')}
            <line x1="${pad.l}" x2="${W - pad.r}" y1="${y(0)}" y2="${y(0)}" class="zero"/>
            <path d="${area}" class="area"/>
            <path d="${line}" class="line"/>
            <circle cx="${x(last.d)}" cy="${y(last.b)}" r="4.5" class="dot"/>
            <g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${H - pad.b}"/><circle r="5" class="dot"/></g>
            <rect x="${pad.l}" y="${pad.t}" width="${W - pad.l - pad.r}" height="${H - pad.t - pad.b}" fill="transparent" class="hit"/>
        </svg><div class="mg-tip" style="display:none"></div>`;
        const svg = box.querySelector('svg'), g = svg.querySelector('.hover'), tip = box.querySelector('.mg-tip');
        const hit = svg.querySelector('.hit');
        hit.addEventListener('mousemove', e => {
            const r = svg.getBoundingClientRect();
            const mx = e.clientX - r.left;
            let best = pts[0], bd = Infinity;
            pts.forEach(p => { const d = Math.abs(x(p.d) - mx); if (d < bd) { bd = d; best = p; } });
            const px = x(best.d), py = y(best.b);
            g.style.display = '';
            g.querySelector('.cross').setAttribute('x1', px); g.querySelector('.cross').setAttribute('x2', px);
            g.querySelector('circle').setAttribute('cx', px); g.querySelector('circle').setAttribute('cy', py);
            tip.style.display = '';
            tip.innerHTML = `<small>${esc(MC().dateLabel(best.d, true))}</small><b>${MC().eur(best.b)}</b>`;
            tip.style.left = Math.min(W - 150, Math.max(0, px + 10)) + 'px';
            tip.style.top = Math.max(0, py - 48) + 'px';
        });
        hit.addEventListener('mouseleave', () => { g.style.display = 'none'; tip.style.display = 'none'; });
    }
    function niceStep(raw) {
        const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
        const n = raw / p;
        return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
    }


    // cambio lingua: si ridisegna la schermata aperta (testi composti con _t(), date, importi)
    window.addEventListener('hil:lang', () => { if (!cur) return; const k = cur.kind; if (k === 'hub') hub(); else if (k === 'start') start(); else if (k === 'saves') saves(); });
    let rt = null; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const b = cur && cur.kind === 'hub' && $('[data-chart]'); if (b) drawChart(b); }, 200); });

    // classifica, forma e serie della partita in corso (per la telecronaca)
    function matchContext() {
        if (!matchActive || !liveMatch || !liveMatch.s) return null;
        try { return Object.assign(E().matchContext(liveMatch.s, liveMatch.f.home, liveMatch.f.away), { manager: true }); } catch (e) { return null; }
    }

    window.Manager = {
        open() { start(); },
        isMatchActive: () => matchActive,
        // ultima carriera salvata ancora in corso, per il menu principale
        lastSave() {
            const s = readSaves().filter(x => !x.data.over).sort((a, b) => b.savedAt - a.savedAt)[0];
            return s ? { name: s.name, progress: _t('Stagione {0} • {1}', MC().seasonLabelOf(s.data.seasonYear), MC().dateLabel(s.data.date)) } : null;
        },
        matchContext,
        onUserMatchFinished,
        onUserMatchAbandoned
    };
})();
