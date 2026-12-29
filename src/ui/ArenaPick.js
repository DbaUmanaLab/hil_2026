// --- src/ui/ArenaPick.js ---
// Scelta del palazzetto (passo 3 dell'amichevole), nello stile della presentazione della partita (src/ui/MatchIntro.js): la foto
// a tutto schermo, i fari nei colori di chi ci gioca, il pannello con i dati e i pulsanti a riquadri. Nessuna scena 3D.
//
//   ArenaPick.open({ onArena(id), onTime('day' | 'night'), onBack, onPlay });  ArenaPick.close();
//      onArena e onTime aggiornano matchConfig. Foto: assets/arenas/screen/<id>.jpg (tools/build_arena_photos.py)
// Usa matchConfig, ARENA_CATALOG, SELECTABLE_ARENA_IDS, HOME_CLUB_ARENAS, CLUB_ROSTERS, ROSTER_THEMES, getArenaHomeClubs, getClubLogoSVG.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s);
    const photo = id => (window.HIL_ARENA_PHOTO ? window.HIL_ARENA_PHOTO(id) : `assets/arenas/screen/${id}.jpg`);
    const ICON = {
        back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M7 4l13 8-13 8z"/>',
        day: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
        night: '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/>'
    };
    const icon = k => `<svg class="mx-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const tile = (cls, attr, ic, label, value) => `<button type="button" class="mx-tile ${cls}" ${attr}><b>${esc(label)}</b><span>${esc(value || '')}</span>${icon(ic)}</button>`;
    const logoOf = id => getClubLogoSVG(id, 'mx-crest');
    const nameOf = id => (CLUB_ROSTERS[id] && (CLUB_ROSTERS[id].shortName || CLUB_ROSTERS[id].name)) || '';
    const focus = b => { if (!b) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(b); else b.focus({ preventScroll: true }); };

    let current = null;
    const isDay = () => matchConfig.timeOfDay === 'day';
    function panelHtml(id) {
        const A = ARENA_CATALOG[id], clubs = getArenaHomeClubs(id), own = (HOME_CLUB_ARENAS[matchConfig.homeClub] || matchConfig.homeClub) === id;
        const cap = tr(A.capacity), n = /^([\d.,]+)\s+(\S.*)$/.exec(cap);
        const fact = (l, v) => `<div><dt>${esc(tr(l))}</dt><dd>${v}</dd></div>`;
        return `${clubs[0] ? `<div class="mx-mark" aria-hidden="true">${logoOf(clubs[0])}</div>` : ''}
            <div class="mx-title"><span class="ap-use">${esc(own ? tr('Impianto di casa') : tr('Campo neutro'))}</span><h2 translate="no">${esc(A.shortTitle)}</h2><p>${esc(tr(A.location))}</p></div>
            <dl class="ap-facts">${fact('Capienza', n ? `<b>${esc(n[1])}</b>${esc(n[2].toLowerCase())}` : esc(cap))}${fact('Superficie', esc(tr(A.surface)))}${fact('Copertura', esc(tr(A.roof)))}</dl>
            <p class="ap-desc">${esc(tr(A.desc))}</p>
            ${clubs.length ? `<div class="ap-clubs"><h3>${esc(tr('Gioca qui in casa'))}</h3>${clubs.map(c => `<span translate="no">${logoOf(c)}${esc(nameOf(c))}</span>`).join('')}</div>` : ''}`;
    }
    // foto a tutto schermo, in dissolvenza quando è caricata. Sfogliando in fretta conta solo l'ultima
    function showPhoto(id) {
        const me = current, im = new Image();
        im.onload = () => {
            if (current !== me || matchConfig.arena !== id) return;
            const box = me.el.querySelector('.ap-live'), n = document.createElement('div');
            n.style.backgroundImage = `url("${im.src}")`; box.append(n); void n.offsetWidth; n.classList.add('is-on');
            setTimeout(() => { while (n.previousElementSibling) n.previousElementSibling.remove(); }, 600);
        };
        im.src = photo(id);
    }
    function showArena(first) {
        const { el } = current, me = current, id = matchConfig.arena, club = getArenaHomeClubs(id)[0] || matchConfig.homeClub, th = ROSTER_THEMES[club] || { primary: '#1e293b', secondary: '#0b1020' };
        const P = window.HIL_PLAYER_STAGE.palette(th.primary, th.secondary), bg = el.querySelectorAll('.mx-bg'), next = bg[me.bg = 1 - (me.bg || 0)];
        window.HIL_PLAYER_STAGE.paint(next, P); bg.forEach(b => b.classList.toggle('is-on', b === next));
        el.style.setProperty('--mx-ink', P.ink); el.style.setProperty('--mx-base', P.base);
        el.querySelector('[data-ap-n]').textContent = tr('{0} di {1}', SELECTABLE_ARENA_IDS.indexOf(id) + 1, SELECTABLE_ARENA_IDS.length);
        const fill = () => { if (current !== me) return; el.querySelector('.ap-panel').innerHTML = panelHtml(matchConfig.arena); el.classList.remove('is-swap'); };
        clearTimeout(me.swap);
        if (first) fill(); else { el.classList.add('is-swap'); me.swap = setTimeout(fill, 170); }
        showPhoto(id);
    }
    function pick(id) { if (!current || id === matchConfig.arena) return; current.opts.onArena(id); showArena(); }
    function step(d) { const L = SELECTABLE_ARENA_IDS; pick(L[(L.indexOf(matchConfig.arena) + d + L.length) % L.length]); }
    function markTime() { current.el.querySelectorAll('[data-ap-time]').forEach(b => { const on = b.dataset.apTime === (isDay() ? 'day' : 'night'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); }
    function setTime(t) { if (matchConfig.timeOfDay === t) return; current.opts.onTime(t); markTime(); }

    function render() {
        const { el, opts } = current, arr = (d, p, l) => `<button type="button" class="ap-arr" data-ap-step="${d}" aria-label="${esc(tr(l))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg></button>`;
        el.innerHTML = `<div class="ap-live"></div><canvas class="mx-bg"></canvas><canvas class="mx-bg"></canvas><div class="ap-shade"></div><div class="mx-grain"></div>
            <header class="mx-top"><p>${esc(tr('Amichevole'))}</p><h1>${esc(tr('Scegli il palazzetto'))}</h1></header>
            <div class="ap-match" translate="no"><span>${esc(nameOf(matchConfig.homeClub))}</span>${logoOf(matchConfig.homeClub)}${logoOf(matchConfig.guestClub)}<span>${esc(nameOf(matchConfig.guestClub))}</span></div>
            <section class="mx-panel ap-panel" aria-live="polite"></section>
            <footer class="mx-tiles ap-tiles">
                ${tile('is-back', 'data-ap-back data-keyback', 'back', tr('Indietro'))}
                <div class="ap-turn">${arr(-1, 'M15 5l-7 7 7 7', 'Palazzetto precedente')}<div><b>${esc(tr('Palazzetto'))}</b><small data-ap-n></small></div>${arr(1, 'M9 5l7 7-7 7', 'Palazzetto successivo')}</div>
                ${tile('ap-pair', 'data-ap-time="day"', 'day', tr('Giorno'))}
                ${tile('', 'data-ap-time="night"', 'night', tr('Sera'))}
                ${tile('is-go', 'data-ap-play data-focus', 'go', tr('Scendi in pista'))}
            </footer>`;
        const $ = s => el.querySelector(s);
        el.querySelectorAll('[data-ap-step]').forEach(b => { b.onclick = () => step(+b.dataset.apStep); });
        el.querySelectorAll('[data-ap-time]').forEach(b => { b.onclick = () => setTime(b.dataset.apTime); });
        $('[data-ap-back]').onclick = () => { close(); opts.onBack(); };
        $('[data-ap-play]').onclick = () => { opts.onPlay(); close(); };
        markTime(); showArena(true); focus($('[data-focus]'));
    }
    function close() {
        if (!current) return; const { el } = current; current = null;
        el.classList.remove('is-in'); setTimeout(() => el.remove(), 240);
    }
    function open(opts) {
        close(); const el = document.createElement('div');
        el.className = 'cp-overlay mi-screen mx-screen ap-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el);
        current = { el, opts };
        render(); requestAnimationFrame(() => el.classList.add('is-in'));
    }
    // cambio lingua con la schermata aperta
    window.addEventListener('hil:lang', () => { if (current) render(); });
    window.ArenaPick = { open, close, isOpen: () => !!current };
})();
