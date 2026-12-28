// =====================================================================
// Editor dei palazzetti di HIL 2026 (strumento interno): nomi, località, squadre di casa, capienza, fondo,
// copertura, descrizione e sirena di fine periodo. Legge e salva src/data/arenas.json tramite editor/server.mjs.
// L'anteprima della sirena usa src/audio/Sirens.js, lo stesso suono del gioco.
// =====================================================================
(function () {
    'use strict';
    const $ = sel => document.querySelector(sel);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const SIRENS = window.HIL_SIRENS;
    const FIELDS = [
        { key: 'name', label: 'Nome (maiuscolo, come sui titoli)', max: 80 },
        { key: 'shortTitle', label: 'Titolo breve', max: 80 },
        { key: 'location', label: 'Località', max: 120, full: true },
        { key: 'clubBadge', label: 'Squadre di casa', max: 160, full: true, help: 'Es. "Casa: Edera Trieste"' },
        { key: 'capacity', label: 'Capienza', max: 60 },
        { key: 'surface', label: 'Fondo della pista', max: 80 },
        { key: 'roof', label: 'Copertura', max: 80, full: true },
        { key: 'desc', label: 'Descrizione', max: 1200, full: true, area: true }
    ];

    // mascotte a bordo pista: la mette il modulo del palazzetto (src/arenas/), qui si vede soltanto
    const MASCOTS = { milano: { name: 'Rino', model: 'mascot_1', note: 'Mascotte dell\'HC Milano. Sta a bordo pista e saluta nel primo piano prima della partita.' } }, mascotShots = {};
    async function shootMascot(id) {
        const m = MASCOTS[id];
        if (!m || mascotShots[id] || !window.PlayerPreview || !window.PlayerPreview.mascotThumbnail) return;
        try { mascotShots[id] = await window.PlayerPreview.mascotThumbnail(m.model, 220, 260); } catch (e) { return; }      // senza WebGL resta il nome
        const box = $('#arena-mascot');
        if (box && st.id === id && mascotShots[id]) box.innerHTML = `<img src="${mascotShots[id]}" alt="${esc(m.name)}" width="220" height="260">`;
    }

    const st = { data: null, saved: {}, id: null, search: '', mode: 'teams', loaded: false };
    const arenas = () => (st.data ? st.data.arenas : {});
    const cur = () => arenas()[st.id];
    const isDirty = id => JSON.stringify(arenas()[id]) !== st.saved[id];
    const dirtyIds = () => Object.keys(arenas()).filter(isDirty);
    const thumb = id => `/assets/arenas/thumbs/${encodeURIComponent(id)}.jpg`;
    const sirenLabel = id => (SIRENS && SIRENS.TYPES[id] ? SIRENS.TYPES[id].label : id);

    function toast(msg, kind, ms) {
        const el = document.createElement('div');
        el.className = 'toast ' + (kind || '');
        el.innerHTML = msg;
        $('#toasts').appendChild(el);
        setTimeout(() => el.remove(), ms || 4200);
    }
    function ask(title, bodyHtml, buttons) {
        const d = $('#dialog');
        $('#dialog-title').textContent = title;
        $('#dialog-body').innerHTML = bodyHtml;
        $('#dialog-actions').innerHTML = buttons.map(b => `<button class="btn ${b.cls || ''}" value="${esc(b.value)}">${esc(b.label)}</button>`).join('');
        return new Promise(resolve => {
            d.addEventListener('close', () => resolve(d.returnValue), { once: true });
            d.showModal();
        });
    }

    // ------------------------------------------------------------------ anteprima della sirena
    let audioCtx = null, stopSiren = null, sirenTimer = null, playingType = null;
    function previewSiren(type) {
        if (!SIRENS) { toast('Sirene non disponibili (src/audio/Sirens.js non caricato).', 'err'); return; }
        const wasSame = playingType === type;
        haltSiren();
        if (wasSame) return;                                   // secondo clic sullo stesso: ferma
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        stopSiren = SIRENS.play(audioCtx, audioCtx.destination, type, { duration: 3.6, gain: 0.3 });
        playingType = type;
        sirenTimer = setTimeout(haltSiren, 3700);
        markPlaying();
    }
    function haltSiren() {
        clearTimeout(sirenTimer);
        if (stopSiren) stopSiren();
        stopSiren = null;
        playingType = null;
        markPlaying();
    }
    function markPlaying() {
        document.querySelectorAll('.s-play').forEach(b => {
            const on = b.dataset.play === playingType;
            b.classList.toggle('is-playing', on);
            b.textContent = on ? '■ Ferma' : '▶ Ascolta';
        });
    }

    // ------------------------------------------------------------------ disegno
    function renderList() {
        const q = st.search.trim().toLowerCase();
        const ids = Object.keys(arenas()).filter(id => {
            const a = arenas()[id];
            return !q || [id, a.name, a.shortTitle, a.location, a.clubBadge].some(v => String(v || '').toLowerCase().includes(q));
        }).sort((x, y) => String(arenas()[x].shortTitle || x).localeCompare(String(arenas()[y].shortTitle || y), 'it'));
        $('#arena-list').innerHTML = ids.map(id => {
            const a = arenas()[id];
            return `<li data-arena="${esc(id)}" class="${id === st.id ? 'is-active' : ''}">
                <img class="a-thumb" src="${thumb(id)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
                <div><div class="t-name">${esc(a.shortTitle || a.name || id)}${isDirty(id) ? '<span class="t-dot" title="Modifiche non salvate"></span>' : ''}</div>
                <div class="t-league">${esc(a.location || '')}</div></div></li>`;
        }).join('') || '<li class="empty">Nessun palazzetto trovato</li>';
    }
    function renderHead() {
        const a = cur();
        $('#arena-head').innerHTML = a ? `<img class="arena-head-thumb" src="${thumb(st.id)}" alt="" onerror="this.style.visibility='hidden'">
            <div><h1>${esc(a.name || st.id)}</h1><div class="sub">${esc(a.location || '')}</div><div class="sub">${esc(a.clubBadge || '')}</div>
            <div class="sub" style="color:var(--muted)">Codice: ${esc(st.id)} · file src/arenas/${esc(st.id)}.js</div></div>` : '';
    }
    function renderForm() {
        const a = cur();
        if (!a) { $('#arena-form').innerHTML = ''; return; }
        const used = {};
        Object.values(arenas()).forEach(x => { used[x.siren] = (used[x.siren] || 0) + 1; });
        const fieldHtml = f => {
            const v = a[f.key] == null ? '' : a[f.key];
            const input = f.area
                ? `<textarea class="input" data-akey="${f.key}" maxlength="${f.max}" rows="7">${esc(v)}</textarea><div class="count" data-count="${f.key}">${String(v).length} / ${f.max}</div>`
                : `<input class="input" data-akey="${f.key}" maxlength="${f.max}" value="${esc(v)}">`;
            return `<div class="field ${f.full ? 'full' : ''}"><label>${esc(f.label)}</label>${input}${f.help ? `<div class="help">${esc(f.help)}</div>` : ''}</div>`;
        };
        const sirenIds = (st.data.sirens && st.data.sirens.length ? st.data.sirens : (SIRENS ? SIRENS.ORDER : []));
        $('#arena-form').innerHTML = `<div class="arena-form">
            <div class="card"><h3>🏟️ Dati del palazzetto</h3><div class="grid2">${FIELDS.map(fieldHtml).join('')}</div></div>
            <div><div class="card"><h3>📯 Sirena di fine periodo <small>un tono solo, 3,6 secondi</small></h3>
                <div class="siren-list">${sirenIds.map(id => `
                    <label class="siren-opt ${a.siren === id ? 'is-on' : ''}">
                        <input type="radio" name="siren" value="${esc(id)}" ${a.siren === id ? 'checked' : ''}>
                        <span class="s-name">${esc(sirenLabel(id))}<br><span class="siren-used">usata da ${used[id] || 0} palazzett${(used[id] || 0) === 1 ? 'o' : 'i'}</span></span>
                        <button type="button" class="btn s-play" data-play="${esc(id)}">▶ Ascolta</button>
                    </label>`).join('')}
                </div>
                <p class="help" style="margin:12px 2px 0;font-size:12px;color:var(--muted)">Suona alla fine di ogni periodo e della partita. Nel gioco passa dal volume degli effetti.</p>
            </div>
            ${MASCOTS[st.id] ? `<div class="card" style="margin-top:16px"><h3>🦏 Mascotte <small>${esc(MASCOTS[st.id].name)}</small></h3><div id="arena-mascot" style="min-height:40px">${mascotShots[st.id] ? `<img src="${mascotShots[st.id]}" alt="${esc(MASCOTS[st.id].name)}" width="220" height="260">` : ''}</div><p class="ro">${esc(MASCOTS[st.id].note)}</p></div>` : ''}</div></div>`;
        markPlaying();
        shootMascot(st.id);
    }
    function updateSaveState() {
        const n = dirtyIds().length;
        const el = $('#arena-save-state');
        el.className = 'save-state ' + (n ? 'dirty' : 'saved');
        el.textContent = n ? `${n} palazzett${n === 1 ? 'o' : 'i'} da salvare` : 'Tutto salvato';
        $('#arena-save').disabled = !n;
        $('#arena-revert').disabled = !n;
    }
    function select(id) {
        st.id = id;
        renderList();
        renderHead();
        renderForm();
    }

    // ------------------------------------------------------------------ dati
    function snapshot() {
        st.saved = {};
        Object.keys(arenas()).forEach(id => { st.saved[id] = JSON.stringify(arenas()[id]); });
    }
    async function load() {
        const res = await fetch('/api/arenas-data', { cache: 'no-store' });
        if (!res.ok) throw new Error('src/data/arenas.json non leggibile');
        st.data = await res.json();
        snapshot();
        st.loaded = true;
    }
    async function save() {
        const btn = $('#arena-save');
        btn.disabled = true;
        btn.textContent = 'Salvataggio…';
        try {
            const res = await fetch('/api/arenas-data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ arenas: arenas() }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) {
                await ask('Salvataggio non riuscito', `<ul>${(out.errors || ['Errore sconosciuto']).map(e => `<li>${esc(e)}</li>`).join('')}</ul>`, [{ label: 'Ok', value: 'ok', cls: 'primary' }]);
                return false;
            }
            st.data = out.data;
            snapshot();
            renderList();
            renderHead();
            toast('✅ Palazzetti salvati! Il gioco userà i nuovi dati dalla prossima partita (se è già aperto, ricarica la pagina).', 'ok', 6000);
            return true;
        } catch (e) {
            toast('Impossibile salvare: l\'editor è ancora acceso? (' + esc(e.message) + ')', 'err', 8000);
            return false;
        } finally {
            btn.textContent = '💾 Salva palazzetti';
            updateSaveState();
        }
    }
    async function revert() {
        const r = await ask('Annullare le modifiche ai palazzetti?', '<p>Le modifiche non salvate ai palazzetti verranno perse.</p>',
            [{ label: 'No', value: 'no' }, { label: 'Sì, annulla', value: 'yes', cls: 'danger' }]);
        if (r !== 'yes') return;
        await load();
        select(st.id);
        updateSaveState();
        toast('Modifiche annullate.');
    }

    // ------------------------------------------------------------------ scelta squadre / palazzetti
    async function setMode(mode) {
        if (mode === st.mode) return;
        if (mode === 'arenas' && !st.loaded) {
            try { await load(); } catch (e) { toast(esc(e.message), 'err', 8000); return; }
            st.id = Object.keys(arenas()).sort()[0];
            select(st.id);
            updateSaveState();
        }
        st.mode = mode;
        haltSiren();
        const ar = mode === 'arenas';
        $('#arena-layout').hidden = !ar;
        $('#team-layout').hidden = ar;
        $('#team-actions').hidden = ar;
        $('#save-state').hidden = ar;
        document.querySelectorAll('.mode-switch button').forEach(b => b.classList.toggle('is-on', b.dataset.mode === mode));
        if (window.HIL_EDITOR && window.HIL_EDITOR.preview) window.HIL_EDITOR.preview.visible = !ar && window.HIL_EDITOR.state.tab === 'players';
    }

    // ------------------------------------------------------------------ eventi
    document.querySelector('.mode-switch').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
    $('#arena-list').addEventListener('click', e => { const li = e.target.closest('li[data-arena]'); if (li) select(li.dataset.arena); });
    $('#arena-search').addEventListener('input', e => { st.search = e.target.value; renderList(); });
    $('#arena-save').addEventListener('click', save);
    $('#arena-revert').addEventListener('click', revert);
    $('#arena-form').addEventListener('input', e => {
        const el = e.target.closest('[data-akey]');
        const a = cur();
        if (!el || !a) return;
        const k = el.dataset.akey;
        a[k] = el.value;                          // anche vuoto: un campo tolto tornerebbe al valore scritto in index.html
        const c = document.querySelector(`[data-count="${k}"]`);
        if (c) c.textContent = `${el.value.length} / ${el.maxLength}`;
        if (k === 'name' || k === 'location' || k === 'clubBadge' || k === 'shortTitle') renderHead();
        renderList();
        updateSaveState();
    });
    $('#arena-form').addEventListener('change', e => {
        if (e.target.name !== 'siren' || !cur()) return;
        cur().siren = e.target.value;
        renderForm();
        renderList();
        updateSaveState();
    });
    $('#arena-form').addEventListener('click', e => {
        const b = e.target.closest('[data-play]');
        if (!b) return;
        e.preventDefault();                       // il pulsante sta dentro l'etichetta: non cambiare la scelta
        previewSiren(b.dataset.play);
    });
    // Ctrl+S nella schermata dei palazzetti salva i palazzetti (non le squadre)
    document.addEventListener('keydown', e => {
        if (st.mode !== 'arenas' || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (dirtyIds().length) save();
    }, true);
    window.addEventListener('beforeunload', e => { if (st.loaded && dirtyIds().length) { e.preventDefault(); e.returnValue = ''; } });
})();
