// =====================================================================
// Editor del database squadre/giocatori di HIL 2026 (strumento interno, non distribuito col gioco).
// Legge e salva src/data/teams.json tramite editor/server.mjs. Formule di valutazione e formazione:
// src/data/player-stats.js (le stesse del gioco).
// =====================================================================
(function () {
    'use strict';
    const S = window.HIL_STATS;
    const H = () => window.HIL_HEADS;
    const $ = sel => document.querySelector(sel);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    const POS_LABEL = { G: 'Portiere', C: 'Centro', LW: 'Ala sinistra', RW: 'Ala destra', D: 'Difensore' };
    const POS_SHORT = { G: 'POR', C: 'C', LW: 'AS', RW: 'AD', D: 'DIF' };
    const FACIAL = [['none', 'Nessuna'], ['stubble', 'Di qualche giorno'], ['beard', 'Barba'], ['mustache', 'Baffi'], ['full', 'Barba e baffi'], ['long', 'Barba lunga'], ['goatee', 'Pizzetto']];
    const HAIR = [['#15100d', 'Nero'], ['#2a1d14', 'Castano scuro'], ['#4a3020', 'Castano'], ['#7a5532', 'Castano chiaro'],
        ['#c9a464', 'Biondo'], ['#8e3b1c', 'Rosso'], ['#8d8d8d', 'Grigio'], ['#d8d6d0', 'Bianco']];
    const AGE_LABEL = { young: 'giovane', middle: 'adulto', old: 'maturo' };
    const RATING_LABEL = { off: 'Attacco', def: 'Difesa', goa: 'Portiere' };

    const state = {
        db: null, savedTeams: {}, savedRatings: {}, dirty: new Set(),
        teamId: null, playerId: null, tab: 'players', search: '', league: 'ALL', kit: null,
        faces: null, arenas: []
    };
    let preview = null;

    // ------------------------------------------------------------------ utilità
    const team = () => state.db.teams.find(t => t.id === state.teamId);
    const player = () => { const t = team(); return t ? t.players.find(p => p.id === state.playerId) : null; };
    const leagueOf = id => state.db.leagues.find(l => l.id === id) || { id, name: id, badge: id, country: 'IT' };
    const teamCountry = t => String(t.country || leagueOf(t.league).country || 'IT').toUpperCase();
    const ratingsOf = t => S.expandTeam(t).ratings;
    const avgRating = r => Math.round((r.off + r.def + r.goa) / 3);
    const fullName = p => (p.first ? p.first + ' ' : '') + (p.name || '');
    const flag = (code, size) => (window.HIL_FLAGS ? HIL_FLAGS.html(code, '', size) : '');
    const numSort = (a, b) => (parseInt(a.num, 10) || 0) - (parseInt(b.num, 10) || 0);
    function statColor(v) {
        return v >= 85 ? '#38bdf8' : v >= 75 ? '#22c55e' : v >= 65 ? '#a3e635' : v >= 55 ? '#f59e0b' : '#ef4444';
    }
    const ovrBadge = (v, cls) => `<span class="ovr ${cls || ''}" style="background:${statColor(v)}" title="Valutazione complessiva">${v}</span>`;
    const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    function toast(msg, kind, ms) {
        const el = document.createElement('div');
        el.className = 'toast ' + (kind || '');
        el.innerHTML = msg;
        $('#toasts').appendChild(el);
        setTimeout(() => el.remove(), ms || 4200);
    }

    // finestra di conferma: buttons = [{ label, value, cls }]; restituisce il value scelto
    function ask(title, bodyHtml, buttons) {
        const d = $('#dialog');
        $('#dialog-title').textContent = title;
        $('#dialog-body').innerHTML = bodyHtml;
        $('#dialog-actions').innerHTML = buttons.map(b => `<button class="btn ${b.cls || ''}" value="${esc(b.value)}">${esc(b.label)}</button>`).join('');
        return new Promise(resolve => {
            d.addEventListener('close', () => resolve(d.returnValue), { once: true });
            d.returnValue = '';
            d.showModal();
        });
    }

    // ------------------------------------------------------------------ formazione
    // completa la formazione con le stesse regole del gioco e riscrive gli id nel file
    function normalizeLineup(t) {
        const L = S.resolveLineup(t);
        t.lineup = {
            goalie: L.goalie ? L.goalie.id : null,
            backupGoalie: L.backup ? L.backup.id : null,
            lines: L.lines.map(line => ({ C: line[0] ? line[0].id : null, LW: line[1] ? line[1].id : null, RW: line[2] ? line[2].id : null, D: line[3] ? line[3].id : null }))
        };
    }
    // dove gioca ogni giocatore: { id: ['Linea 1 · C', ...] }
    function usage(t) {
        const u = {};
        const push = (id, s) => { if (id) (u[id] = u[id] || []).push(s); };
        const L = t.lineup || {};
        push(L.goalie, 'Titolare');
        push(L.backupGoalie, 'Riserva');
        (L.lines || []).forEach((line, i) => S.LINE_ROLES.forEach(r => push(line[r], `L${i + 1} · ${POS_SHORT[r]}`)));
        return u;
    }

    // ------------------------------------------------------------------ controlli
    function teamProblems(t) {
        const errors = [], warnings = [];
        const goalies = t.players.filter(p => p.pos === 'G');
        const skaters = t.players.filter(p => p.pos !== 'G');
        if (!goalies.length) errors.push('Serve almeno un portiere.');
        if (skaters.length < 4) errors.push('Servono almeno 4 giocatori di movimento (una linea completa).');
        if (!String(t.name || '').trim()) errors.push('La squadra non ha il nome.');
        const seen = {};
        t.players.forEach(p => {
            if (!String(p.name || '').trim()) errors.push(`Un giocatore (n. ${esc(p.num)}) non ha il cognome.`);
            const k = p.num + '|' + p.name;
            if (seen[k]) errors.push(`Due giocatori con numero ${esc(p.num)} e cognome ${esc(p.name)}.`);
            seen[k] = true;
        });
        const nums = {};
        t.players.forEach(p => { (nums[p.num] = nums[p.num] || []).push(p); });
        Object.keys(nums).forEach(n => { if (nums[n].length > 1) warnings.push(`Il numero ${esc(n)} è usato da ${nums[n].map(p => esc(p.name)).join(' e ')}.`); });
        const u = usage(t);
        const multi = skaters.filter(p => (u[p.id] || []).length > 1);
        if (multi.length) warnings.push(`Giocano in più linee: ${multi.map(p => esc(p.name)).join(', ')} (pochi giocatori di movimento).`);
        return { errors, warnings };
    }

    // ------------------------------------------------------------------ stato di salvataggio
    function snapshotSaved() {
        state.savedTeams = {};
        state.savedRatings = {};
        state.db.teams.forEach(t => { state.savedTeams[t.id] = JSON.stringify(t); state.savedRatings[t.id] = ratingsOf(t); });
        state.dirty.clear();
    }
    function markDirty() {
        const t = team();
        if (!t) return;
        if (JSON.stringify(t) !== state.savedTeams[t.id]) state.dirty.add(t.id); else state.dirty.delete(t.id);
        updateSaveState();
    }
    function updateSaveState() {
        const el = $('#save-state');
        const n = state.dirty.size;
        el.className = 'save-state ' + (n ? 'dirty' : 'saved');
        el.textContent = n ? `● Modifiche non salvate (${n} ${n === 1 ? 'squadra' : 'squadre'})` : '✓ Tutto salvato';
        $('#btn-save').disabled = !n;
        $('#btn-revert').disabled = !n;
    }

    // dopo ogni modifica: aggiorna quello che dipende dai dati (il modulo resta com'è, salvo form: true)
    function commit(opts) {
        opts = opts || {};
        markDirty();
        renderTeamHead();
        renderTeamListItem(state.teamId);
        if (state.tab === 'players') {
            renderPlayerList();
            renderPreviewCard();
            if (opts.form) renderPlayerForm();
            else updateFormOvr();
            if (opts.preview !== false) schedulePreview();
        } else if (state.tab === 'lineup' && opts.lineup !== false) renderLineup();
    }

    // ------------------------------------------------------------------ elenco squadre
    function renderLeagueFilter() {
        const sel = $('#league-filter');
        sel.innerHTML = `<option value="ALL">Tutti i campionati (${state.db.teams.length})</option>` +
            state.db.leagues.map(l => `<option value="${esc(l.id)}">${esc(l.badge || l.name)} (${state.db.teams.filter(t => t.league === l.id).length})</option>`).join('');
        sel.value = state.league;
    }
    function teamListItemHtml(t) {
        const r = ratingsOf(t);
        return `<img src="/assets/logos/${encodeURI(t.logo || t.id + '.png')}" alt="" loading="lazy">
            <div><div class="t-name">${esc(t.shortName || t.name)}${state.dirty.has(t.id) ? '<span class="t-dot" title="Modifiche non salvate"></span>' : ''}</div>
            <div class="t-league">${esc(leagueOf(t.league).name)} · ${t.players.length} giocatori</div></div>
            <span class="ovr-chip" title="Media di attacco, difesa e portiere">${avgRating(r)}</span>`;
    }
    function renderTeamList() {
        const q = state.search.trim().toLowerCase();
        const list = state.db.teams.filter(t => (state.league === 'ALL' || t.league === state.league) &&
            (!q || (t.name + ' ' + (t.shortName || '') + ' ' + t.id).toLowerCase().includes(q) ||
                t.players.some(p => fullName(p).toLowerCase().includes(q))));
        $('#team-list').innerHTML = list.map(t => `<li data-team="${esc(t.id)}" class="${t.id === state.teamId ? 'is-active' : ''}">${teamListItemHtml(t)}</li>`).join('')
            || '<li class="empty">Nessuna squadra trovata</li>';
    }
    function renderTeamListItem(id) {
        const li = document.querySelector(`#team-list li[data-team="${CSS.escape(id)}"]`);
        const t = state.db.teams.find(x => x.id === id);
        if (li && t) li.innerHTML = teamListItemHtml(t);
    }

    // ------------------------------------------------------------------ intestazione della squadra
    function renderTeamHead() {
        const t = team();
        if (!t) return;
        const c = t.colors || {};
        document.documentElement.style.setProperty('--team1', c.primary || '#1e3a8a');
        document.documentElement.style.setProperty('--team2', c.secondary || '#dc2626');
        const r = ratingsOf(t), r0 = state.savedRatings[t.id] || r;
        const tile = k => {
            const d = r[k] - r0[k];
            return `<div class="rating" title="${RATING_LABEL[k]}: calcolato dai valori dei giocatori in formazione"><span>${RATING_LABEL[k]}</span><b>${r[k]}</b>
                <i class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d ? (d > 0 ? '▲ +' : '▼ ') + d : ''}</i></div>`;
        };
        const pr = teamProblems(t);
        $('#team-head').innerHTML = `
            <img src="/assets/logos/${encodeURI(t.logo || t.id + '.png')}" alt="">
            <div>
                <h1>${esc(t.name)}</h1>
                <div class="sub">${flag(teamCountry(t))} ${esc(leagueOf(t.league).badge || t.league)} · ${t.players.filter(p => p.pos !== 'G').length} giocatori di movimento, ${t.players.filter(p => p.pos === 'G').length} portieri</div>
            </div>
            <div class="ratings">${['off', 'def', 'goa'].map(tile).join('')}</div>
            ${pr.errors.length || pr.warnings.length ? `<div class="issues">${pr.errors.map(e => `<div class="issue err">⛔ ${e}</div>`).join('')}${pr.warnings.map(w => `<div class="issue warn">⚠️ ${w}</div>`).join('')}</div>` : ''}`;
    }

    // ------------------------------------------------------------------ elenco giocatori
    function renderPlayerList() {
        const t = team();
        const u = usage(t);
        const groups = [
            ['Portieri', t.players.filter(p => p.pos === 'G')],
            ['Attaccanti', t.players.filter(p => ['C', 'LW', 'RW'].includes(p.pos))],
            ['Difensori', t.players.filter(p => p.pos === 'D')]
        ];
        $('#player-list').innerHTML = groups.map(([title, ps]) => `
            <div class="group-title"><span>${title}</span><span>${ps.length}</span></div>
            ${ps.slice().sort(numSort).map(p => {
                const where = u[p.id] || [];
                const tags = where.length ? where.map(w => `<span class="tag line">${esc(w)}</span>`).join('') : `<span class="tag res">${p.pos === 'G' ? 'Terzo portiere' : 'Non schierato'}</span>`;
                return `<div class="p-item ${p.id === state.playerId ? 'is-active' : ''}" data-player="${esc(p.id)}">
                    <div class="p-num">${esc(p.num)}</div>
                    <div><div class="p-name"><span class="first">${esc(p.first)}</span> ${esc(p.name)}</div>
                    <div class="p-meta">${flag(p.nat || teamCountry(t))} ${POS_LABEL[p.pos] || p.pos} ${tags}</div></div>
                    ${ovrBadge(S.overall(p))}
                </div>`;
            }).join('') || '<div class="ro" style="padding:6px 10px">Nessuno</div>'}`).join('');
    }

    // ------------------------------------------------------------------ scheda del giocatore
    function renderPreviewCard() {
        const t = team(), p = player();
        const el = $('#preview-card');
        if (!p) { el.innerHTML = ''; return; }
        const st = S.statsOf(p);
        el.innerHTML = `<div class="pc-top">
                <div class="p-num">${esc(p.num)}</div>
                <div><div class="pc-name">${esc(p.first)} ${esc(p.name)}</div>
                <div class="pc-sub">${flag(p.nat || teamCountry(t))} ${POS_LABEL[p.pos]} · ${p.height} cm · ${p.weight} kg</div></div>
                ${ovrBadge(S.overall(p))}
            </div>
            <div class="mini-bars">${S.defsFor(p.pos).map(d => `<div class="mini-bar">${d.label} <b style="color:${statColor(st[d.key])}">${st[d.key]}</b>
                <div><span style="width:${st[d.key]}%;background:${statColor(st[d.key])}"></span></div></div>`).join('')}</div>`;
    }

    function buildNote(p) {
        const bmi = p.weight / Math.pow(p.height / 100, 2);
        const b = bmi < 20.5 ? 'snella' : bmi < 24.5 ? 'atletica' : bmi < 28 ? 'robusta' : 'massiccia';
        return `Corporatura <b>${b}</b> (indice ${bmi.toFixed(1)})`;
    }

    function facesHtml(p) {
        const sex = String(p.gender || 'M').toUpperCase() === 'F' ? 'f' : 'm';
        if (!H()) return '<p class="ro">Volti non disponibili</p>';
        const order = { young: 0, middle: 1, old: 2 };
        const list = [];
        for (let i = 0; i < H().count; i++) {
            const v = H().variantInfo(i);
            if (v.sex === sex) list.push(v);
        }
        list.sort((a, b) => order[a.age] - order[b.age]);
        return list.map((v, n) => {
            const th = state.faces && state.faces.find(f => f.id === v.id);
            const skin = '#' + (v.skin >>> 0).toString(16).padStart(6, '0');
            return `<button type="button" class="face ${p.face === v.id ? 'is-on' : ''}" data-face="${esc(v.id)}" title="Volto ${n + 1} (${AGE_LABEL[v.age] || v.age})">
                ${th ? `<img src="${th.url}" alt="">` : `<div style="aspect-ratio:1;border-radius:9px;background:${skin}"></div>`}
                <span class="age">${AGE_LABEL[v.age] || ''}</span><span class="skin" style="background:${skin}"></span></button>`;
        }).join('');
    }

    function natOptions(sel) {
        const codes = (window.HIL_FLAGS ? HIL_FLAGS.codes : ['IT']).slice();
        const name = c => (window.HIL_FLAGS ? HIL_FLAGS.name(c) : c);
        const first = ['IT', 'FR', 'ES'];
        codes.sort((a, b) => (first.indexOf(a) + 1 || 99) - (first.indexOf(b) + 1 || 99) || name(a).localeCompare(name(b), 'it'));
        if (sel && !codes.includes(sel)) codes.unshift(sel);
        return codes.map(c => `<option value="${c}" ${c === sel ? 'selected' : ''}>${esc(name(c))} (${c})</option>`).join('');
    }

    function rangeRow(field, value, min, max, unit) {
        return `<div class="range-row"><input type="range" min="${min}" max="${max}" step="1" value="${value}" data-range="${field}">
            <div class="unit-input"><input type="number" min="${min}" max="${max}" value="${value}" data-rnum="${field}"><span>${unit}</span></div></div>`;
    }

    function renderPlayerForm() {
        const t = team(), p = player();
        const form = $('#player-form');
        $('#player-edit').style.display = p ? '' : 'none';
        if (!p) { form.innerHTML = ''; return; }
        const female = String(p.gender).toUpperCase() === 'F';
        const goalies = t.players.filter(x => x.pos === 'G').length, skaters = t.players.length - goalies;
        const canDelete = p.pos === 'G' ? goalies > 1 : skaters > 4;
        const st = S.statsOf(p);
        const customHair = !HAIR.some(([h]) => h.toLowerCase() === String(p.hairColor || '').toLowerCase());
        form.innerHTML = `
        <div class="card">
            <h3>🪪 Chi è</h3>
            <div class="grid3">
                <div class="field"><label for="f-first">Nome</label><input id="f-first" class="input" data-f="first" value="${esc(p.first)}" autocomplete="off"></div>
                <div class="field"><label for="f-name">Cognome</label><input id="f-name" class="input" data-f="name" value="${esc(p.name)}" style="text-transform:uppercase" autocomplete="off"></div>
                <div class="field"><label for="f-num">Numero di maglia</label><input id="f-num" class="input num" data-f="num" value="${esc(p.num)}" inputmode="numeric" maxlength="2"></div>
                <div class="field full"><span class="lbl">Ruolo</span>
                    <div class="seg" data-seg="pos">${Object.keys(POS_LABEL).map(k => `<button type="button" data-v="${k}" class="${p.pos === k ? 'is-on' : ''}">${POS_LABEL[k]}</button>`).join('')}</div></div>
                <div class="field"><label for="f-nat">Nazionalità</label>
                    <div class="nat-row"><span id="nat-flag">${flag(p.nat || teamCountry(t))}</span><select id="f-nat" class="select" data-f="nat">${natOptions(p.nat || teamCountry(t))}</select></div></div>
                <div class="field"><span class="lbl">Sesso</span>
                    <div class="seg" data-seg="gender"><button type="button" data-v="M" class="${!female ? 'is-on' : ''}">Uomo</button><button type="button" data-v="F" class="${female ? 'is-on' : ''}">Donna</button></div></div>
            </div>
        </div>

        <div class="card">
            <h3>🧍 Aspetto fisico <small>— si vede subito nell'anteprima</small></h3>
            <div class="grid2">
                <div class="field"><span class="lbl">Altezza</span>${rangeRow('height', p.height, 150, 210, 'cm')}</div>
                <div class="field"><span class="lbl">Peso</span>${rangeRow('weight', p.weight, 45, 130, 'kg')}</div>
                <div class="field full build-note" id="build-note">${buildNote(p)}</div>
                <div class="field full"><span class="lbl">Volto e carnagione</span><div class="faces" id="faces">${facesHtml(p)}</div></div>
                <div class="field full"><span class="lbl">Colore dei capelli</span>
                    <div class="swatches">${HAIR.map(([h, n]) => `<button type="button" class="swatch ${String(p.hairColor).toLowerCase() === h ? 'is-on' : ''}" data-hair="${h}" style="background:${h}" title="${n}" aria-label="${n}"></button>`).join('')}
                    <label class="swatch-custom">Altro <input type="color" id="hair-custom" value="${esc(p.hairColor || '#2a1d14')}" class="${customHair ? 'is-on' : ''}"></label></div></div>
                <div class="field full"><span class="lbl">Barba e baffi</span>
                    <div class="seg" data-seg="facialHair">${FACIAL.map(([k, n]) => `<button type="button" data-v="${k}" class="${(p.facialHair || 'none') === k ? 'is-on' : ''}" ${female && k !== 'none' ? 'disabled' : ''}>${n}</button>`).join('')}</div>
                    ${p.pos === 'G' ? '<span class="help">Il portiere gioca con la maschera: in partita la barba non si vede.</span>' : ''}</div>
                ${p.pos !== 'G' ? `${female ? '<div class="field full"><span class="help">Le giocatrici hanno un loro modello, con coda di cavallo, e giocano sempre con la griglia.</span></div>' : `<div class="field full"><span class="lbl">Tipo di giocatore</span>
                    <div class="seg" data-seg="model"><button type="button" data-v="1" class="${+p.model !== 2 ? 'is-on' : ''}">1 · Maniche lunghe</button><button type="button" data-v="2" class="${+p.model === 2 ? 'is-on' : ''}">2 · Maniche arrotolate, nastro alle caviglie</button></div></div>
                <div class="field full"><span class="lbl">Casco</span>
                    <div class="seg" data-seg="helmet"><button type="button" data-v="visor" class="${p.helmet !== 'cage' ? 'is-on' : ''}">Con visiera</button><button type="button" data-v="cage" class="${p.helmet === 'cage' ? 'is-on' : ''}">Con griglia</button></div></div>`}
                <div class="field full"><span class="lbl">Stecca in pattinata</span>
                    <div class="seg" data-seg="skating"><button type="button" data-v="two" class="${p.skating !== 'one' ? 'is-on' : ''}">A due mani</button><button type="button" data-v="one" class="${p.skating === 'one' ? 'is-on' : ''}">A una mano</button></div>
                    <span class="help">Vale quando corre senza disco: col disco, nel tiro e da fermo la tiene sempre a due mani.</span></div>` : ''}
            </div>
        </div>

        <div class="card">
            <h3>⚡ Valori tecnici <small>— da 1 a 99, la media è 70</small><span id="form-ovr">${ovrBadge(S.overall(p))}</span></h3>
            ${S.defsFor(p.pos).map(d => `<div class="stat">
                <div><div class="s-label">${d.label}</div><div class="s-desc">${d.desc}</div></div>
                <input type="range" min="${S.MIN}" max="${S.MAX}" value="${st[d.key]}" data-stat="${d.key}" style="accent-color:${statColor(st[d.key])}">
                <input type="number" min="${S.MIN}" max="${S.MAX}" value="${st[d.key]}" data-statnum="${d.key}" style="color:${statColor(st[d.key])}">
            </div>`).join('')}
            <div class="stat-legend"><span style="--c:#ef4444">scarso</span><span style="--c:#f59e0b">sotto la media</span><span style="--c:#a3e635">nella media</span><span style="--c:#22c55e">buono</span><span style="--c:#38bdf8">campione</span></div>
        </div>

        ${p.pos !== 'G' ? `<div class="card">
            <h3>📊 Statistiche della stagione <small>— compaiono nella schermata della formazione</small></h3>
            <div class="grid3">
                <div class="field"><label for="f-g">Gol</label><input id="f-g" type="number" min="0" max="999" class="input num" data-fnum="g" value="${+p.g || 0}"></div>
                <div class="field"><label for="f-a">Assist</label><input id="f-a" type="number" min="0" max="999" class="input num" data-fnum="a" value="${+p.a || 0}"></div>
                <div class="field"><span class="lbl">Punti</span><div class="ro" style="padding-top:8px"><b id="f-pts">${(+p.g || 0) + (+p.a || 0)}</b> (gol + assist)</div></div>
            </div>
        </div>` : ''}

        <div class="card danger-zone">
            <p>${canDelete ? 'Il giocatore verrà tolto dalla squadra e dalla formazione.' : p.pos === 'G' ? 'È l\'unico portiere: aggiungine un altro prima di eliminarlo.' : 'Servono almeno 4 giocatori di movimento: aggiungine un altro prima di eliminarlo.'}</p>
            <button type="button" class="btn danger" id="btn-delete" ${canDelete ? '' : 'disabled'}>🗑 Elimina giocatore</button>
        </div>`;
        bindPlayerForm(form, p);
    }

    function updateFormOvr() {
        const p = player();
        const el = $('#form-ovr');
        if (p && el) el.innerHTML = ovrBadge(S.overall(p));
    }

    function bindPlayerForm(form, p) {
        form.querySelectorAll('[data-f]').forEach(el => {
            const f = el.dataset.f;
            const ev = el.tagName === 'SELECT' ? 'change' : 'input';
            el.addEventListener(ev, () => {
                let v = el.value;
                if (f === 'name') v = v.toUpperCase().replace(/\s+/g, ' ').trimStart();
                if (f === 'first') v = v.replace(/\s+/g, ' ').trimStart();
                if (f === 'num') { v = v.replace(/\D/g, '').slice(0, 2); if (el.value !== v) el.value = v; }
                p[f] = v;
                if (f === 'nat') $('#nat-flag').innerHTML = flag(v);
                commit();
            });
            if (f === 'name' || f === 'first') el.addEventListener('blur', () => { p[f] = String(p[f] || '').trim(); el.value = p[f]; commit({ preview: false }); });
        });
        form.querySelectorAll('[data-fnum]').forEach(el => el.addEventListener('input', () => {
            p[el.dataset.fnum] = clamp(parseInt(el.value, 10) || 0, 0, 999);
            const pts = $('#f-pts');
            if (pts) pts.textContent = (+p.g || 0) + (+p.a || 0);
            commit({ preview: false });
        }));
        // altezza e peso: cursore e casella sincronizzati
        const setBody = (field, raw, from) => {
            const lim = field === 'height' ? [150, 210] : [45, 130];
            const v = clamp(Math.round(+raw || 0), lim[0], lim[1]);
            p[field] = v;
            if (from !== 'range') form.querySelector(`[data-range="${field}"]`).value = v;
            if (from !== 'num') form.querySelector(`[data-rnum="${field}"]`).value = v;
            $('#build-note').innerHTML = buildNote(p);
            commit();
        };
        form.querySelectorAll('[data-range]').forEach(el => el.addEventListener('input', () => setBody(el.dataset.range, el.value, 'range')));
        form.querySelectorAll('[data-rnum]').forEach(el => el.addEventListener('change', () => setBody(el.dataset.rnum, el.value, 'num')));
        // valori tecnici
        const setStat = (key, raw, from) => {
            const v = S.clampStat(raw);
            p.stats = Object.assign(S.statsOf(p), p.stats || {});
            p.stats[key] = v;
            const r = form.querySelector(`[data-stat="${key}"]`), n = form.querySelector(`[data-statnum="${key}"]`);
            if (from !== 'range') r.value = v;
            if (from !== 'num') n.value = v;
            r.style.accentColor = statColor(v);
            n.style.color = statColor(v);
            commit({ preview: false });
        };
        form.querySelectorAll('[data-stat]').forEach(el => el.addEventListener('input', () => setStat(el.dataset.stat, el.value, 'range')));
        form.querySelectorAll('[data-statnum]').forEach(el => el.addEventListener('change', () => setStat(el.dataset.statnum, el.value, 'num')));
        // pulsanti a scelta
        form.querySelectorAll('[data-seg]').forEach(seg => seg.addEventListener('click', e => {
            const b = e.target.closest('button[data-v]');
            if (!b || b.disabled) return;
            const k = seg.dataset.seg, v = b.dataset.v;
            if (k === 'pos') return changePos(p, v);
            if (k === 'gender') return changeGender(p, v);
            if (k === 'model') { if (+v === 2) p.model = 2; else delete p.model; }     // 1 è il valore di serie: non si scrive nel file
            else if (k === 'skating') {                                                // a due mani: valore di serie
                if (v === 'one') p.skating = 'one'; else delete p.skating;
                const b3 = $('#pose-seg [data-pose="skate"]');                          // si vede subito nell'anteprima
                if (b3 && !b3.classList.contains('is-on')) b3.click();
            } else p[k] = v;
            seg.querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x === b));
            commit();
        }));
        form.querySelector('#faces').addEventListener('click', e => {
            const b = e.target.closest('[data-face]');
            if (!b) return;
            p.face = b.dataset.face;
            form.querySelectorAll('[data-face]').forEach(x => x.classList.toggle('is-on', x === b));
            commit();
        });
        const setHair = h => {
            p.hairColor = h.toLowerCase();
            form.querySelectorAll('[data-hair]').forEach(x => x.classList.toggle('is-on', x.dataset.hair === p.hairColor));
            commit();
        };
        form.querySelectorAll('[data-hair]').forEach(el => el.addEventListener('click', () => { setHair(el.dataset.hair); $('#hair-custom').value = el.dataset.hair; }));
        $('#hair-custom').addEventListener('input', e => setHair(e.target.value));
        $('#btn-delete').addEventListener('click', () => deletePlayer(p));
    }

    // ------------------------------------------------------------------ modifiche strutturali
    function changePos(p, pos) {
        const t = team();
        if (p.pos === pos) return;
        const wasG = p.pos === 'G', isG = pos === 'G';
        const goalies = t.players.filter(x => x.pos === 'G').length, skaters = t.players.length - goalies;
        if (wasG && !isG && goalies <= 1) return toast('È l\'unico portiere della squadra: aggiungine un altro prima di cambiargli ruolo.', 'err');
        if (!wasG && isG && skaters <= 4) return toast('Servono almeno 4 giocatori di movimento: aggiungine un altro prima.', 'err');
        if (wasG !== isG) {
            // i valori cambiano tipo (portiere ↔ movimento): si riparte dalla valutazione attuale
            const o = S.overall(p);
            p.stats = {};
            S.defsFor(pos).forEach(d => { p.stats[d.key] = o; });
            if (!isG && p.g == null) { p.g = 0; p.a = 0; }
            toast(`I valori tecnici sono stati reimpostati per il ruolo di ${POS_LABEL[pos].toLowerCase()}: controllali.`);
        }
        p.pos = pos;
        if (wasG !== isG) normalizeLineup(t);
        commit({ form: true });
    }
    function changeGender(p, g) {
        p.gender = g;
        const sex = g === 'F' ? 'f' : 'm';
        if (H()) {
            const cur = H().variantInfo(Math.max(0, H().findVariant(p.face)));
            if (cur.sex !== sex) {
                // stesso tipo di carnagione e stessa età, se c'è
                let best = null;
                for (let i = 0; i < H().count; i++) {
                    const v = H().variantInfo(i);
                    if (v.sex !== sex) continue;
                    const score = (v.eth === cur.eth ? 2 : 0) + (v.age === cur.age ? 1 : 0);
                    if (!best || score > best.score) best = { v, score };
                }
                if (best) p.face = best.v.id;
            }
        }
        if (g === 'F') p.facialHair = 'none';
        commit({ form: true });
    }

    function newPlayerId(t, base) {
        const ids = new Set(t.players.map(p => p.id));
        let id = slug(base) || 'giocatore';
        while (ids.has(id)) id = slug(base) + '-' + Math.random().toString(36).slice(2, 6);
        return id;
    }
    function addPlayer(goalie) {
        const t = team();
        const used = new Set(t.players.map(p => String(p.num)));
        const prefs = goalie ? [1, 30, 31, 35, 33, 29, 40, 50, 60, 70, 80, 90] : [];
        for (let n = 2; n <= 99; n++) prefs.push(n);
        const num = String(prefs.find(n => !used.has(String(n))) || 99);
        const pos = goalie ? 'G' : 'C';
        const p = {
            id: newPlayerId(t, 'nuovo-' + num), num, first: '', name: 'NUOVO', pos,
            nat: teamCountry(t), gender: 'M', height: 181, weight: 80, facialHair: 'none', face: 'm_cau_y1', hairColor: '#2a1d14'
        };
        if (!goalie) { p.g = 0; p.a = 0; }
        p.stats = {};
        S.defsFor(pos).forEach(d => { p.stats[d.key] = 65; });
        t.players.push(p);
        normalizeLineup(t);
        state.playerId = p.id;
        commit({ form: true });
        const where = (usage(t)[p.id] || []);
        toast(goalie
            ? `Nuovo portiere aggiunto${where.length ? ' come ' + where[0].toLowerCase() : ''}. Scrivi nome e cognome.`
            : 'Nuovo giocatore aggiunto tra i <b>non schierati</b>. Per farlo giocare mettilo in una linea in <b>Formazione</b>.', 'ok', 6000);
        const f = $('#f-first');
        if (f) { f.focus(); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }

    async function deletePlayer(p) {
        const t = team();
        const where = usage(t)[p.id] || [];
        const ok = await ask('Eliminare il giocatore?',
            `<p><b>${esc(fullName(p))}</b> (n. ${esc(p.num)}, ${POS_LABEL[p.pos].toLowerCase()}) verrà tolto dalla squadra.</p>
            ${where.length ? `<p>Oggi gioca in: ${where.map(esc).join(', ')}. Il suo posto verrà preso da un altro giocatore della rosa.</p>` : ''}
            <p class="ro">Potrai sempre tornare indietro con «Annulla modifiche» finché non salvi.</p>`,
            [{ label: 'No, tienilo', value: 'no' }, { label: 'Sì, elimina', value: 'yes', cls: 'danger' }]);
        if (ok !== 'yes') return;
        const before = JSON.parse(JSON.stringify(t.lineup));
        t.players = t.players.filter(x => x !== p);
        normalizeLineup(t);
        // chi ha preso il suo posto
        const byId = id => t.players.find(x => x.id === id);
        const repl = [];
        if (before.goalie === p.id && byId(t.lineup.goalie)) repl.push(`portiere titolare: ${esc(byId(t.lineup.goalie).name)}`);
        (before.lines || []).forEach((line, i) => S.LINE_ROLES.forEach(r => {
            if (line[r] === p.id && byId(t.lineup.lines[i][r])) repl.push(`linea ${i + 1} ${POS_SHORT[r]}: ${esc(byId(t.lineup.lines[i][r]).name)}`);
        }));
        state.playerId = (t.players.slice().sort(numSort)[0] || {}).id || null;
        commit({ form: true });
        toast(`${esc(fullName(p))} eliminato.${repl.length ? '<br>Al suo posto — ' + repl.join('; ') : ''}`, 'ok', 7000);
    }

    // ------------------------------------------------------------------ anteprima 3D
    let previewTimer = 0;
    function schedulePreview() {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => { if (preview) preview.update(player(), team(), state.kit); showKitPhoto(); }, 40);
    }
    // la foto della maglia accanto al modello, per confrontarle a colpo d'occhio
    function showKitPhoto() {
        const t = team(), src = ((t && t.jerseys) || [])[Object.keys((t && t.kits) || {}).indexOf(state.kit)], box = $('#kit-photo');
        box.hidden = !src;
        if (!src) return;
        box.querySelector('img').src = '/' + encodeURI(src);
        box.querySelector('figcaption').textContent = src.split('/').pop();
    }
    function renderKitSelect() {
        const t = team();
        const keys = Object.keys(t.kits || {});
        if (!keys.includes(state.kit)) state.kit = keys[0];
        $('#kit-select').innerHTML = keys.map(k => `<option value="${esc(k)}" ${k === state.kit ? 'selected' : ''}>${esc(t.kits[k].label || k)}</option>`).join('');
    }

    // ------------------------------------------------------------------ formazione
    function playerOption(p, selected, role) {
        const off = role && p.pos !== role && !(['LW', 'RW', 'C'].includes(role) && ['LW', 'RW', 'C'].includes(p.pos));
        return `<option value="${esc(p.id)}" ${selected ? 'selected' : ''}>#${esc(p.num)} ${esc(p.name)} ${esc(p.first)} · ${POS_SHORT[p.pos]} · ${S.overall(p)}${off ? ' (fuori ruolo)' : ''}</option>`;
    }
    function renderLineup() {
        const t = team();
        normalizeLineup(t);
        const L = t.lineup;
        const byId = id => t.players.find(p => p.id === id);
        const goalies = t.players.filter(p => p.pos === 'G').sort(numSort);
        const skaters = t.players.filter(p => p.pos !== 'G').sort((a, b) => S.overall(b) - S.overall(a));
        const u = usage(t);
        const reserves = skaters.filter(p => !(u[p.id] || []).length);
        const lineRating = line => {
            const ps = S.LINE_ROLES.map(r => byId(line[r])).filter(Boolean);
            return ps.length ? Math.round(ps.reduce((a, p) => a + S.overall(p), 0) / ps.length) : 0;
        };
        $('#tab-lineup').innerHTML = `
            <p class="explain">In partita ogni squadra schiera <b>3 linee da 4 giocatori</b> (centro, due ali e un difensore) più il portiere.
            La prima linea gioca di più e pesa di più sui valori della squadra (42%, poi 33% e 25%). Se scegli un giocatore che è già
            nella stessa linea, i due si scambiano di posto.</p>
            <div class="goalies">
                <div class="card"><h3>🥅 Portiere titolare</h3>
                    <select class="select" data-goalie="goalie">${goalies.map(p => playerOption(p, p.id === L.goalie)).join('')}</select></div>
                <div class="card"><h3>🪑 Portiere di riserva <small>— entra dal menu del cambio</small></h3>
                    ${goalies.length > 1 ? `<select class="select" data-goalie="backupGoalie">${goalies.filter(p => p.id !== L.goalie).map(p => playerOption(p, p.id === L.backupGoalie)).join('')}</select>`
                : '<p class="ro">Nessun secondo portiere in rosa: aggiungilo dalla scheda Giocatori.</p>'}</div>
            </div>
            <div class="lineup-grid">${L.lines.map((line, i) => `
                <div class="card line-card"><h3><span>Linea ${i + 1}</span>${ovrBadge(lineRating(line))}</h3>
                ${S.LINE_ROLES.map(r => {
                    const p = byId(line[r]);
                    const times = p ? (u[p.id] || []).length : 0;
                    const offRole = p && p.pos !== r && !(r !== 'D' && p.pos !== 'D');
                    return `<div class="slot"><span class="role">${POS_LABEL[r]}</span>
                        <select class="select" data-line="${i}" data-role="${r}">${skaters.map(x => playerOption(x, p && x.id === p.id, r)).join('')}</select>
                        ${offRole ? `<span class="warnmsg">⚠️ ${p.pos === 'D' ? 'È un difensore' : 'È un attaccante'}: gioca fuori ruolo</span>` : ''}
                        ${times > 1 ? `<span class="warnmsg">↻ Gioca anche in un'altra linea</span>` : ''}</div>`;
                }).join('')}</div>`).join('')}
            </div>
            <div class="card" style="margin-top:14px"><h3>📋 Non schierati <small>— in rosa ma fuori dalle linee</small></h3>
                <div class="reserves">${reserves.map(p => `<span class="tag">#${esc(p.num)} ${esc(p.name)} · ${POS_SHORT[p.pos]} · ${S.overall(p)}</span>`).join('') || '<span class="ro">Nessuno: tutti i giocatori sono in formazione.</span>'}</div></div>`;
        $('#tab-lineup').querySelectorAll('select[data-line]').forEach(sel => sel.addEventListener('change', () => {
            const line = t.lineup.lines[+sel.dataset.line];
            const role = sel.dataset.role, id = sel.value;
            const prev = line[role];
            const other = S.LINE_ROLES.find(r => r !== role && line[r] === id);
            line[role] = id;
            if (other) line[other] = prev;          // già nella stessa linea: si scambiano
            normalizeLineup(t);
            commit();
        }));
        $('#tab-lineup').querySelectorAll('select[data-goalie]').forEach(sel => sel.addEventListener('change', () => {
            const k = sel.dataset.goalie;
            if (k === 'goalie' && sel.value === t.lineup.backupGoalie) t.lineup.backupGoalie = t.lineup.goalie;
            t.lineup[k] = sel.value;
            normalizeLineup(t);
            commit();
        }));
    }

    // ------------------------------------------------------------------ dati della squadra
    const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
    function setPath(o, path, v) {
        const ks = path.split('.');
        let cur = o;
        ks.slice(0, -1).forEach(k => { if (cur[k] == null) cur[k] = {}; cur = cur[k]; });
        cur[ks[ks.length - 1]] = v;
    }
    // tipo di allenatore: miniature del corpo vero coi colori della squadra (campo coachModel; senza, sceglie il gioco)
    const COACHES = [['', 'Automatico'], ['coach_1', '1 · Tuta'], ['coach_2', '2 · Giacca e berretto'], ['coach_3', '3 · Giacca e fischietto'], ['coach_4', '4 · Giacca e felpa'], ['coach_5', '5 · Mauro Pierobon'], ['coach_6', '6 · Barba e giacca'], ['coach_7', '7 · Tuta e jeans'], ['coach_woman_1', 'Allenatrice']];
    let coachShots = {}, coachTimer = 0;
    const coachKey = t => [t.id, (t.colors || {}).coachJacket, (t.colors || {}).staffJacket].join('|');
    function coachesHtml(t) {
        const shots = coachShots.key === coachKey(t) ? coachShots.urls : {};
        return COACHES.map(([v, n]) => `<button type="button" class="coach ${(t.coachModel || '') === v ? 'is-on' : ''}" data-coach="${v}" aria-pressed="${(t.coachModel || '') === v}">${v ? (shots[v] ? `<img src="${shots[v]}" alt="">` : '<i></i>') : '<i>🎲</i>'}<span>${n}</span></button>`).join('');
    }
    function shootCoaches() {
        clearTimeout(coachTimer);
        coachTimer = setTimeout(async () => {
            const t = team(), key = coachKey(t);
            if (coachShots.key === key || !window.PlayerPreview) return;
            let list = [];
            try { list = await window.PlayerPreview.coachThumbnails(t, 150, 210); } catch (e) { return; }      // senza WebGL restano i nomi
            if (coachKey(team()) !== key) return shootCoaches();
            coachShots = { key, urls: Object.fromEntries(list.map(s => [s.id, s.url])) };
            const box = $('#coaches');
            if (box) box.innerHTML = coachesHtml(t);
        }, 250);
    }
    // pantaloni: stile (src/game/PantsStyles.js) e colori, per ogni divisa. Il primo colore è kit.pants, gli altri kit.pantsColors
    const PANTS = window.HIL_PANTS_STYLES || { tinta: { label: 'Tinta unita', colors: [] } };
    const pantsMemo = {}, kitShots = {}, kitBusy = {};
    const pantsStyleOf = kit => (PANTS[kit.pantsStyle] ? kit.pantsStyle : 'tinta');
    const far = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16)), 0);
    // i colori mancanti vengono da maglia e squadra, purché si distinguano da quelli già usati
    function pantsColorsOf(t, k) {
        const kit = t.kits[k], c = t.colors || {}, out = Object.assign([], pantsMemo[t.id + '|' + k], kit.pantsColors), used = [kit.pants || '#18181a'];
        const pool = [kit.primary, c.primary, c.secondary, '#f2f2f2', '#18181a', '#9ca3af', '#c8102e'].filter(x => /^#[0-9a-f]{6}$/i.test(x || ''));
        for (let i = 0; i < 3; i++) { if (!out[i]) out[i] = pool.find(x => used.every(u => far(u, x) > 120)) || '#f2f2f2'; used.push(out[i]); }
        return out;
    }
    function kitLooks(t, k) {
        const kit = t.kits[k], base = { pants: kit.pants, glove: kit.glove, helmet: kit.helmet, sock: kit.socks || kit.primary }, more = pantsColorsOf(t, k);
        const look = (id, style) => ({ id, colors: Object.assign({ pantsStyle: style, pantsColors: more }, base) });
        return [look('all', pantsStyleOf(kit))].concat(Object.keys(PANTS).map(s => look(s, s)));
    }
    function pantsHtml(t, k) {
        const kit = t.kits[k], on = pantsStyleOf(kit), more = pantsColorsOf(t, k), shots = kitShots[t.id + '|' + k] || {};
        const dye = (i, v, n) => `<label class="dye"><input type="color" data-dye="${i}" value="${esc(v || '#18181a')}"><span>${esc(n)}</span></label>`;
        return `<div class="pants-tiles">${Object.keys(PANTS).map(s => `<button type="button" class="pants ${s === on ? 'is-on' : ''}" data-pants="${s}" aria-pressed="${s === on}">${shots[s] ? `<img src="${shots[s]}" alt="">` : '<i></i>'}<span>${esc(PANTS[s].label)}</span></button>`).join('')}</div>
            <div class="dyes">${dye(-1, kit.pants, 'Colore principale')}${PANTS[on].colors.map((n, i) => dye(i, more[i], n)).join('')}</div>`;
    }
    // foto della divisa e degli stili: una alla volta per divisa, l'ultima richiesta vince
    async function shootKit(k) {
        const t = team(), id = t.id + '|' + k, kit = t.kits[k], API = window.PlayerPreview;
        if (!kit || !API || !API.kitThumbnails) return;
        const looks = kitLooks(t, k), key = JSON.stringify(looks);
        if ((kitShots[id] || {}).key === key) return;
        if (kitBusy[id]) { kitBusy[id] = 2; return; }
        kitBusy[id] = 1;
        try {
            kitShots[id] = Object.assign({ key }, await API.kitThumbnails(t, k, looks));
            const card = state.teamId === t.id && document.querySelector(`[data-kit="${CSS.escape(k)}"]`), s = kitShots[id];
            if (card) {
                if (s.all) card.querySelector('.kit-shot').src = s.all;
                card.querySelectorAll('[data-pants]').forEach(b => { if (s[b.dataset.pants]) b.firstElementChild.outerHTML = `<img src="${s[b.dataset.pants]}" alt="">`; });
            }
        } catch (e) { console.warn('[divise]', e); }          // senza WebGL restano i nomi
        const again = kitBusy[id] === 2; delete kitBusy[id];
        if (again && state.teamId === t.id) shootKit(k);
    }
    const shootKits = () => Object.keys(team().kits || {}).forEach(shootKit);
    function renderTeamForm() {
        const t = team();
        const txt = (path, label, extra) => `<div class="field"><label>${label}</label><input class="input" data-tpath="${path}" value="${esc(getPath(t, path) || '')}" ${extra || ''}></div>`;
        const col = (path, label) => `<label class="color-field"><input type="color" data-tpath="${path}" value="${esc(getPath(t, path) || '#000000')}"> ${label}</label>`;
        const kits = Object.keys(t.kits || {});
        $('#tab-team').innerHTML = `
            <div class="card"><h3>🛡️ Nomi</h3>
                <div class="grid3">
                    ${txt('name', 'Nome completo')}
                    ${txt('shortName', 'Nome breve')}
                    ${txt('abbr', 'Sigla (3 lettere, tabellone)', 'maxlength="3" style="text-transform:uppercase;max-width:120px"')}
                    <div class="field"><label>Palazzetto di casa</label><select class="select" data-tpath="homeArena">${state.arenas.map(a => `<option value="${esc(a)}" ${a === t.homeArena ? 'selected' : ''}>${esc(a.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))}</option>`).join('')}</select></div>
                    <div class="field"><span class="lbl">Campionato</span><div class="ro" style="padding-top:8px"><b>${esc(leagueOf(t.league).badge || t.league)}</b></div></div>
                    <div class="field"><span class="lbl">Codice squadra</span><div class="ro" style="padding-top:8px"><b>${esc(t.id)}</b> (non modificabile)</div></div>
                </div>
            </div>
            <div class="card" style="margin-top:14px"><h3>🎨 Colori</h3>
                <div class="grid2">
                    ${col('colors.primary', 'Colore principale (schermate)')}
                    ${col('colors.secondary', 'Colore secondario (schermate)')}
                    ${col('colors.staffJacket', 'Giacca del magazziniere')}
                    ${col('colors.coachJacket', 'Giacca dell\'allenatore')}
                </div>
            </div>
            <div class="card" style="margin-top:14px"><h3>🧑‍🏫 Allenatore</h3>
                ${t.coach ? `<div class="grid2">
                    ${txt('coach.first', 'Nome')}${txt('coach.last', 'Cognome')}
                    ${txt('coach.role', 'Ruolo')}${txt('coach.note', 'Nota (es. assistenti)')}
                </div><button type="button" class="btn ghost" id="btn-coach-del" style="margin-top:10px">Togli allenatore</button>`
                : '<p class="ro">Nessun allenatore indicato.</p><button type="button" class="btn" id="btn-coach-add">＋ Aggiungi allenatore</button>'}
                <div class="field" style="margin-top:14px"><span class="lbl">Aspetto in panchina</span>
                    <div class="coaches" id="coaches">${coachesHtml(t)}</div>
                    <span class="help">I colori sono quelli scelti sopra per le giacche. Con «Automatico» il gioco usa il tipo 1 in casa e il tipo 2 in trasferta, o il modello donna se il ruolo è «Allenatrice». Mauro Pierobon tiene sempre i suoi vestiti.</span></div>
            </div>
            <div class="card" style="margin-top:14px"><h3>👕 Divise <small>— colori di casco, pantaloni, guanti e calzettoni in partita</small></h3>
                <div class="kits">${kits.map((k, i) => {
                    const autoSocks = !t.kits[k].socks;
                    const shot = (kitShots[t.id + '|' + k] || {}).all || (t.jerseys && t.jerseys[i] ? '/' + encodeURI(t.jerseys[i]) : '');
                    return `<div class="kit-card" data-kit="${esc(k)}">
                    ${shot ? `<img class="kit-shot" src="${shot}" alt="" title="La maglia è quella dell'immagine">` : '<div></div>'}
                    <div class="field" style="gap:12px">
                        <input class="input" data-tpath="kits.${k}.label" value="${esc(t.kits[k].label)}">
                        <div class="kit-row">${col(`kits.${k}.helmet`, 'Casco')}
                        ${col(`kits.${k}.glove`, 'Guanti')}
                        <label class="color-field"><input type="color" data-socks="${esc(k)}" value="${esc(t.kits[k].socks || t.kits[k].primary || '#ffffff')}" ${autoSocks ? 'disabled' : ''}> Calzettoni</label>
                        <label class="check" style="font-size:12px"><input type="checkbox" data-socks-auto="${esc(k)}" ${autoSocks ? 'checked' : ''}> automatici (dai colori della maglia)</label></div>
                        <div class="field"><span class="lbl">Pantaloni</span><div data-pants-box>${pantsHtml(t, k)}</div></div>
                    </div></div>`;
                }).join('')}</div>
                <p class="ro" style="margin-top:10px">La <b>maglia</b> non si colora qui: è l'immagine in <b>assets/jerseys/</b>, come il logo in <b>assets/logos/</b>. Per cambiarle serve sostituire le immagini. I <b>portieri</b> usano solo il colore principale dei pantaloni.</p>
            </div>`;
        const root = $('#tab-team');
        root.querySelectorAll('[data-tpath]').forEach(el => {
            el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
                let v = el.value;
                if (el.dataset.tpath === 'abbr') v = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
                setPath(t, el.dataset.tpath, v);
                if (el.dataset.tpath === 'name') renderTeamList();
                if (/Jacket$/.test(el.dataset.tpath)) shootCoaches();
                commit();
                if (/^kits\./.test(el.dataset.tpath)) shootKit(el.closest('[data-kit]').dataset.kit);
            });
        });
        // pantaloni
        root.querySelectorAll('[data-pants-box]').forEach(box => {
            const k = box.closest('[data-kit]').dataset.kit, kit = t.kits[k];
            box.addEventListener('click', e => {
                const b = e.target.closest('[data-pants]');
                if (!b) return;
                const n = PANTS[b.dataset.pants].colors.length, all = pantsMemo[t.id + '|' + k] = pantsColorsOf(t, k);
                if (n) { kit.pantsStyle = b.dataset.pants; kit.pantsColors = all.slice(0, n); } else { delete kit.pantsStyle; delete kit.pantsColors; }
                box.innerHTML = pantsHtml(t, k);
                commit(); shootKit(k);
            });
            box.addEventListener('input', e => {
                const i = +e.target.dataset.dye;
                if (i < 0) kit.pants = e.target.value; else kit.pantsColors[i] = e.target.value;
                commit(); shootKit(k);
            });
        });
        // calzettoni: colore scelto oppure automatici (il gioco li ricava dall'immagine della maglia)
        root.querySelectorAll('[data-socks]').forEach(el => el.addEventListener('input', () => {
            t.kits[el.dataset.socks].socks = el.value;
            commit(); shootKit(el.dataset.socks);
        }));
        root.querySelectorAll('[data-socks-auto]').forEach(el => el.addEventListener('change', () => {
            const kit = t.kits[el.dataset.socksAuto];
            if (el.checked) delete kit.socks;
            else kit.socks = root.querySelector(`[data-socks="${CSS.escape(el.dataset.socksAuto)}"]`).value;
            commit();
            renderTeamForm();
        }));
        $('#coaches').addEventListener('click', e => {
            const b = e.target.closest('[data-coach]');
            if (!b) return;
            if (b.dataset.coach) t.coachModel = b.dataset.coach; else delete t.coachModel;
            $('#coaches').innerHTML = coachesHtml(t);
            commit();
        });
        if (state.tab === 'team') { shootCoaches(); shootKits(); }
        const add = $('#btn-coach-add'), del = $('#btn-coach-del');
        if (add) add.addEventListener('click', () => { t.coach = { first: '', last: '', role: 'Head Coach', note: '' }; commit(); renderTeamForm(); });
        if (del) del.addEventListener('click', () => { t.coach = null; commit(); renderTeamForm(); });
    }

    // ------------------------------------------------------------------ navigazione
    function selectTeam(id) {
        state.teamId = id;
        const t = team();
        const ps = t.players.slice().sort(numSort);
        const g = ps.find(p => p.id === (t.lineup || {}).goalie);
        state.playerId = (ps.find(p => p.pos !== 'G') || g || ps[0] || {}).id || null;
        state.kit = null;
        document.querySelectorAll('#team-list li').forEach(li => li.classList.toggle('is-active', li.dataset.team === id));
        renderAll();
    }
    function selectPlayer(id) {
        state.playerId = id;
        renderPlayerList();
        renderPlayerForm();
        renderPreviewCard();
        schedulePreview();
    }
    function setTab(tab) {
        state.tab = tab;
        if (tab === 'team') { shootCoaches(); shootKits(); }
        document.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
        ['players', 'lineup', 'team'].forEach(k => { $('#tab-' + k).hidden = k !== tab; });
        if (preview) preview.visible = tab === 'players';
        if (tab === 'lineup') renderLineup();
        if (tab === 'team') renderTeamForm();
        if (tab === 'players') { renderPlayerList(); renderPlayerForm(); renderPreviewCard(); schedulePreview(); }
    }
    function renderAll() {
        renderTeamHead();
        renderKitSelect();
        setTab(state.tab);
        updateSaveState();
    }

    // ------------------------------------------------------------------ salvataggio
    async function save() {
        const bad = state.db.teams.map(t => ({ t, pr: teamProblems(t) })).filter(x => x.pr.errors.length);
        if (bad.length) {
            const r = await ask('Prima di salvare sistema questi problemi',
                `<ul>${bad.map(x => `<li><b>${esc(x.t.name)}</b>: ${x.pr.errors.join(' ')}</li>`).join('')}</ul>`,
                [{ label: 'Vai alla squadra', value: 'go', cls: 'primary' }, { label: 'Chiudi', value: 'close' }]);
            if (r === 'go') selectTeam(bad[0].t.id);
            return false;
        }
        const btn = $('#btn-save');
        btn.disabled = true;
        btn.textContent = 'Salvataggio…';
        try {
            const res = await fetch('/api/db', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state.db) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) {
                await ask('Salvataggio non riuscito', `<ul>${(out.errors || ['Errore sconosciuto']).map(e => `<li>${esc(e)}</li>`).join('')}</ul>`, [{ label: 'Ok', value: 'ok', cls: 'primary' }]);
                return false;
            }
            state.db = out.db;
            snapshotSaved();
            renderTeamList();
            renderAll();
            toast('✅ Salvato! Il gioco userà i nuovi dati dalla prossima partita (se è già aperto, ricarica la pagina).', 'ok', 6000);
            return true;
        } catch (e) {
            toast('Impossibile salvare: l\'editor è ancora acceso? (' + esc(e.message) + ')', 'err', 8000);
            return false;
        } finally {
            btn.textContent = '💾 Salva';
            updateSaveState();
        }
    }
    async function revert() {
        const r = await ask('Annullare le modifiche?', '<p>Tutte le modifiche non salvate verranno perse e tornerai all\'ultima versione salvata.</p>',
            [{ label: 'No', value: 'no' }, { label: 'Sì, annulla', value: 'yes', cls: 'danger' }]);
        if (r !== 'yes') return;
        await loadDb();
        renderTeamList();
        if (!team()) state.teamId = state.db.teams[0].id;
        selectTeam(state.teamId);
        toast('Modifiche annullate.');
    }
    async function openGame() {
        if (state.dirty.size) {
            const r = await ask('Ci sono modifiche non salvate', '<p>Il gioco legge solo i dati salvati. Vuoi salvare prima di aprirlo?</p>',
                [{ label: 'Annulla', value: 'no' }, { label: 'Apri senza salvare', value: 'open' }, { label: 'Salva e apri', value: 'save', cls: 'primary' }]);
            if (r === 'no' || !r) return;
            if (r === 'save' && !(await save())) return;
        }
        window.open('/gioco/', 'hil-gioco');
    }

    // ------------------------------------------------------------------ avvio
    async function loadDb() {
        const res = await fetch('/api/db', { cache: 'no-store' });
        state.db = await res.json();
        state.db.teams.forEach(t => {
            if (!Array.isArray(t.players)) throw new Error('teams.json non è nel formato con i giocatori (versione 2)');
            normalizeLineup(t);
        });
        snapshotSaved();
    }

    async function init() {
        try {
            await loadDb();
            state.arenas = await (await fetch('/api/arenas')).json();
        } catch (e) {
            $('#loading').textContent = 'Impossibile leggere i dati: ' + e.message;
            return;
        }
        state.teamId = state.db.teams[0].id;
        renderLeagueFilter();
        renderTeamList();
        try {
            preview = new window.PlayerPreview($('#preview3d'));
            preview.onDrag = () => document.querySelectorAll('#turn-seg button').forEach(b => b.classList.remove('is-on'));
            preview.onViewChange = v => document.querySelectorAll('#view-seg button').forEach(b => b.classList.toggle('is-on', b.dataset.view === v));
        } catch (e) {
            $('#preview3d').innerHTML = '<p class="empty">Anteprima 3D non disponibile su questo computer.</p>';
        }
        selectTeam(state.teamId);
        $('#loading').remove();
        window.HIL_EDITOR = { state, preview, selectTeam, selectPlayer, setTab };     // per le prove dalla console

        // miniature dei volti (servono le texture: arrivano poco dopo)
        if (window.PlayerPreview && H()) {
            window.PlayerPreview.faceThumbnails(112).then(f => {
                state.faces = f;
                const box = $('#faces'), p = player();
                if (box && p) box.innerHTML = facesHtml(p);
                schedulePreview();
            });
        }

        $('#team-list').addEventListener('click', e => { const li = e.target.closest('li[data-team]'); if (li) selectTeam(li.dataset.team); });
        $('#team-search').addEventListener('input', e => { state.search = e.target.value; renderTeamList(); });
        $('#league-filter').addEventListener('change', e => { state.league = e.target.value; renderTeamList(); });
        $('#player-list').addEventListener('click', e => { const it = e.target.closest('[data-player]'); if (it) selectPlayer(it.dataset.player); });
        document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
        $('#btn-add-skater').addEventListener('click', () => addPlayer(false));
        $('#btn-add-goalie').addEventListener('click', () => addPlayer(true));
        $('#btn-save').addEventListener('click', save);
        $('#btn-revert').addEventListener('click', revert);
        $('#btn-game').addEventListener('click', openGame);
        $('#view-seg').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b && preview) preview.setView(b.dataset.view); });
        $('#opt-helmet').addEventListener('change', e => { if (preview) { preview.helmet = e.target.checked; schedulePreview(); } });
        const choose = (box, key, fn) => $(box).addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !preview) return;
            fn(b.dataset[key]); $(box).querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x === b));
        });
        choose('#turn-seg', 'turn', v => preview.turn(v));
        choose('#pose-seg', 'pose', v => { preview.pose = v; schedulePreview(); });
        $('#kit-select').addEventListener('change', e => { state.kit = e.target.value; schedulePreview(); });
        document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (state.dirty.size) save(); } });
        window.addEventListener('beforeunload', e => { if (state.dirty.size) { e.preventDefault(); e.returnValue = ''; } });
    }
    init();
})();
