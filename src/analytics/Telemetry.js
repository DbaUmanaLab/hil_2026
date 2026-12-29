// --- src/analytics/Telemetry.js ---
// Statistiche di gioco e rapporti sugli errori (Firebase Analytics + Crashlytics), solo col consenso del giocatore.
//
// window.HILTelemetry:
//   event(name, params)     evento di gioco (Firebase Analytics); anche traccia (breadcrumb) per Crashlytics
//   screen(name)            schermata aperta (evento screen_view)
//   setUserProperty(k, v)   proprietà dell'utente (es. lingua, grafica, partite giocate)
//   setContext(k, v)        chiave personalizzata di Crashlytics (stato al momento di un crash: modalità, partita, ...)
//   log(msg)                traccia testuale per Crashlytics
//   error(err, context)     errore non fatale (Crashlytics) — window.onerror e le promise rifiutate arrivano qui da sole
//   consent                 { state(): 'on' | 'off' | null (non ancora chiesto), set(bool), ask() }
//
// Dove finiscono gli eventi:
//   - app Android: window.HILTelemetryNative (deploy/android/.../Telemetry.java) → SDK Firebase nativo
//   - app iOS: window.webkit.messageHandlers.hilTelemetry (deploy/ios/HIL2026/Telemetry.swift) → SDK Firebase nativo
//   - browser: Firebase JS SDK (solo Analytics: Crashlytics non esiste per il web; gli errori diventano l'evento
//     js_error), se src/analytics/firebase-config.js contiene la configurazione del progetto Firebase
//   - senza nessuno dei tre (o senza consenso): niente rete; con localStorage hil_telemetry_debug = 1 gli eventi
//     si vedono nella console
// Eventi registrati (parametri principali):
//   session_begin        piattaforma, versione, lingua, grafica, TV, schermo, touch
//   session_pause        tempo attivo della sessione e totale (app in background o chiusa)
//   telemetry_consent    il giocatore ha acconsentito
//   mode_select          modalità scelta nel menu iniziale (play, quick, competition, manager) + screen_view
//   match_start          modalità, squadre (casa/ospite, dell'utente/avversaria, leghe), palazzetto, giorno/sera,
//                        livello CPU, divise, competizione e turno, grafica, telecamera   (index.html)
//   match_end            esito per l'utente, punteggio, regolamentari/supplementare/rigori, tiri, parate, penalità,
//                        periodi, durata reale, partite giocate in totale
//   match_abandon        uscita prima della fine: periodo, punteggio, durata
//   setting_change       lingua, grafica, telecamera
//   competition_start / competition_resume / competition_end    modalità torneo (src/competition/competition.js)
//   manager_career_start / manager_season_end                   Hockey Manager (src/manager/*.js)
//   js_error             (solo web) errore JavaScript; nelle app gli errori vanno a Crashlytics come non fatali
// Nomi e parametri seguono i limiti di Firebase: nomi [a-z0-9_] fino a 40 caratteri, al massimo 25 parametri,
// valori di testo fino a 100 caratteri. Niente dati personali: solo squadre, modalità, risultati e impostazioni.
(function () {
    const KEY = 'hil_telemetry';                // 'on' | 'off' (assente = non ancora chiesto)
    const DEBUG = (() => { try { return localStorage.getItem('hil_telemetry_debug') === '1'; } catch (e) { return false; } })();
    const APP_VERSION = '1.0.0';
    // SDK web di Firebase in copia locale (src/vendor/firebase/, versione 11.0.2): niente script da rete.
    // Firebase Analytics poi carica comunque gtag.js da Google quando la telemetria è attiva (solo col consenso).
    const WEB_SDK = new URL('../vendor/firebase/', document.currentScript ? document.currentScript.src : location.href).href;

    const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    const write = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };

    // ------------------------------------------------------------------ piattaforma e canale
    const android = () => window.HILTelemetryNative || null;
    const ios = () => (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hilTelemetry) || null;
    const platform = android() ? 'android' : ios() ? 'ios' : 'web';
    let web = null;                             // { logEvent, setUserProperties, setEnabled } dopo il caricamento del JS SDK
    let webLoading = null;

    function loadWebSdk() {
        if (platform !== 'web' || webLoading) return webLoading;
        const cfg = window.HIL_FIREBASE_CONFIG;
        // dentro le app (Android: window.HILApp, iOS: schema hil:) senza Firebase nativo non si scarica nulla
        if (!cfg || !cfg.apiKey || !cfg.measurementId || window.HILApp || location.protocol === 'file:' || location.protocol === 'hil:' || !navigator.onLine) return null;
        webLoading = Promise.all([import(WEB_SDK + 'firebase-app.js'), import(WEB_SDK + 'firebase-analytics.js')])
            .then(([appMod, an]) => {
                const app = appMod.initializeApp(cfg);
                const analytics = an.getAnalytics(app);
                web = {
                    logEvent: (n, p) => an.logEvent(analytics, n, p),
                    setUserProperties: p => an.setUserProperties(analytics, p),
                    setEnabled: on => an.setAnalyticsCollectionEnabled(analytics, on)
                };
                web.setEnabled(true);
                return web;
            })
            .catch(e => { if (DEBUG) console.warn('[telemetry] Firebase web non disponibile', e); return null; });
        return webLoading;
    }

    // invio al canale nativo (Android: interfaccia Java sincrona; iOS: messaggio asincrono)
    function native(cmd, a, b) {
        try {
            const A = android();
            if (A) {
                if (cmd === 'event') A.event(a, JSON.stringify(b || {}));
                else if (cmd === 'prop') A.setUserProperty(a, b == null ? '' : String(b));
                else if (cmd === 'key') A.setCustomKey(a, b == null ? '' : String(b));
                else if (cmd === 'log') A.log(a);
                else if (cmd === 'error') A.recordError(a, b || '');
                else if (cmd === 'enabled') A.setEnabled(!!a);
                return true;
            }
            const I = ios();
            if (I) { I.postMessage({ cmd, a, b: b == null ? null : b }); return true; }
        } catch (e) { if (DEBUG) console.warn('[telemetry] canale nativo', e); }
        return false;
    }

    // ------------------------------------------------------------------ pulizia di nomi e valori (limiti di Firebase)
    const cleanName = n => String(n || 'event').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^[^a-z]+/, '').slice(0, 40) || 'event';
    function cleanParams(p) {
        const out = {};
        Object.keys(p || {}).slice(0, 25).forEach(k => {
            let v = p[k];
            if (v === undefined || v === null || v === '') return;
            if (typeof v === 'boolean') v = v ? 1 : 0;
            else if (typeof v === 'number') v = Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
            else v = String(v).slice(0, 100);
            out[cleanName(k)] = v;
        });
        return out;
    }

    // ------------------------------------------------------------------ consenso e coda
    let state = read();                         // 'on' | 'off' | null
    const queue = [];                           // eventi in attesa della scelta del giocatore (max 200)
    const enabled = () => state === 'on';

    function dispatch(item) {
        const [cmd, a, b] = item;
        if (DEBUG) console.log('[telemetry]', cmd, a, b === undefined ? '' : b);
        if (!enabled()) return;
        if (native(cmd, a, b)) return;
        // browser: solo Analytics; gli errori come evento js_error, le chiavi e le tracce restano locali
        const send = w => {
            if (!w) return;
            if (cmd === 'event') w.logEvent(a, b);
            else if (cmd === 'prop') w.setUserProperties({ [a]: b });
            else if (cmd === 'error') w.logEvent('js_error', cleanParams({ message: a, where: String(b || '').split('\n')[0] }));
        };
        if (web) send(web);
        else { const p = loadWebSdk(); if (p) p.then(send); }
    }
    function push(item) {
        if (state === null) { if (queue.length < 200) queue.push(item); if (DEBUG) console.log('[telemetry] in coda', item[0], item[1]); return; }
        dispatch(item);
    }
    function setConsent(on) {
        state = on ? 'on' : 'off';
        write(state);
        native('enabled', on);
        if (web) web.setEnabled(on);
        if (on) { queue.splice(0).forEach(dispatch); event('telemetry_consent', { value: 1 }); }
        else queue.length = 0;
        document.dispatchEvent(new CustomEvent('hil:telemetry-consent', { detail: { on } }));
    }

    // ------------------------------------------------------------------ API
    // traccia delle ultime azioni: inviata a Crashlytics (log) e tenuta qui per i rapporti degli errori sul web
    const crumbs = [];
    function log(msg) {
        msg = String(msg).slice(0, 200);
        crumbs.push(msg); if (crumbs.length > 30) crumbs.shift();
        push(['log', msg]);
    }
    function event(name, params) {
        const n = cleanName(name), p = cleanParams(params);
        log(n + ' ' + JSON.stringify(p));
        push(['event', n, p]);
    }
    const screen = name => event('screen_view', { screen_name: name, screen_class: name });
    const setUserProperty = (k, v) => push(['prop', cleanName(k).slice(0, 24), v == null ? '' : String(v).slice(0, 36)]);
    const setContext = (k, v) => push(['key', cleanName(k), v == null ? '' : String(v).slice(0, 100)]);
    function error(err, context) {
        const msg = (err && (err.message || err.reason)) || String(err);
        const stack = (err && err.stack) || '';
        push(['error', String(context ? context + ': ' + msg : msg).slice(0, 300), String(stack).slice(0, 4000)]);
    }

    // errori JavaScript non gestiti → non fatali (con un tetto, per non inondare in caso di errore a ogni fotogramma)
    let errCount = 0;
    const seen = new Set();
    function onError(err, where) {
        const k = String((err && err.message) || err).slice(0, 120) + '|' + where;
        if (seen.has(k) || ++errCount > 25) return;
        seen.add(k);
        error(err, where);
    }
    window.addEventListener('error', e => { if (e.error || e.message) onError(e.error || new Error(e.message + ' @' + e.filename + ':' + e.lineno), 'window.onerror'); });
    window.addEventListener('unhandledrejection', e => onError(e.reason instanceof Error ? e.reason : new Error(String(e.reason)), 'unhandledrejection'));

    // ------------------------------------------------------------------ sessione e tempo di gioco
    // tempo attivo (pagina visibile): inviato quando l'app va in background e accumulato fra le sessioni
    let activeMs = 0, since = document.hidden ? 0 : performance.now();
    const totalKey = 'hil_play_seconds';
    function flushActive(reason) {
        if (since) { activeMs += performance.now() - since; since = 0; }
        const s = Math.round(activeMs / 1000);
        if (s < 5) return;
        let total = 0;
        try { total = (parseInt(localStorage.getItem(totalKey), 10) || 0) + s; localStorage.setItem(totalKey, String(total)); } catch (e) {}
        event('session_pause', { active_s: s, total_play_s: total, reason });
        setUserProperty('play_hours', Math.floor(total / 3600));
        activeMs = 0;
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) flushActive('hidden');
        else since = performance.now();
    });
    window.addEventListener('pagehide', () => flushActive('pagehide'));
    function sessionStart() {
        const lang = (window.I18N && I18N.lang) || document.documentElement.lang || 'it';
        const gfx = (typeof gfxQuality !== 'undefined' && gfxQuality.current) || '';
        setUserProperty('platform', platform);
        setUserProperty('app_language', lang);
        if (gfx) setUserProperty('gfx_level', gfx);
        setContext('platform', platform);
        event('session_begin', { platform, app_version: APP_VERSION, language: lang, gfx, tv: !!(window.HILApp && window.HILApp.isTv && window.HILApp.isTv()),
            screen_w: window.screen ? window.screen.width : 0, screen_h: window.screen ? window.screen.height : 0, touch: 'ontouchstart' in window });
    }

    // ------------------------------------------------------------------ richiesta del consenso (una volta sola)
    const L = s => (typeof _t === 'function' ? _t(s) : s);
    function ask() {
        if (document.getElementById('telemetry-consent')) return;
        const o = document.createElement('div');
        o.id = 'telemetry-consent';
        o.setAttribute('role', 'dialog');
        o.setAttribute('aria-modal', 'true');
        o.innerHTML = `<style>
            #telemetry-consent { position: fixed; inset: 0; z-index: 96; display: grid; place-items: center; padding: 16px; background: rgba(6,8,14,.78); font-family: var(--c-font, system-ui, 'Segoe UI', sans-serif); color: #fff; }
            #telemetry-consent .tc-box { width: min(620px, 100%); max-height: 100%; overflow-y: auto; display: grid; gap: 6px; }
            #telemetry-consent .tc-txt { padding: 22px 24px; background: #10131c; }
            #telemetry-consent h2 { margin: 0 0 10px; font-weight: 800; font-size: clamp(20px, 2.6vw, 26px); line-height: 1.12; text-wrap: balance; }
            #telemetry-consent p { margin: 0 0 10px; font-size: 16px; line-height: 1.5; color: rgba(255,255,255,.9); }
            #telemetry-consent small { display: block; font-size: 14px; line-height: 1.45; color: rgba(255,255,255,.78); }
            #telemetry-consent .tc-act { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
            #telemetry-consent button { appearance: none; border: 0; border-radius: 0; margin: 0; min-height: 60px; padding: 8px 18px; text-align: left; font: 800 17px/1.15 var(--c-font, system-ui, 'Segoe UI', sans-serif); color: #fff; background: #262a36; cursor: pointer; touch-action: manipulation; transition: background .15s; }
            #telemetry-consent button:hover { background: #3a3f50; }
            #telemetry-consent button.is-yes { background: #c9560f; } #telemetry-consent button.is-yes:hover { background: #d9641a; }
            #telemetry-consent button:is(:focus-visible, .uk-focus) { outline: 3px solid #fff !important; outline-offset: -3px !important; box-shadow: none !important; }
            @media (max-height: 420px) { #telemetry-consent .tc-txt { padding: 14px 18px; } #telemetry-consent p { font-size: 14px; } #telemetry-consent small { font-size: 13px; } #telemetry-consent button { min-height: 50px; } }
        </style>
        <div class="tc-box">
            <div class="tc-txt">
            <h2>${L('Aiutaci a migliorare HIL 2026')}</h2>
            <p>${L('Vuoi inviare statistiche di gioco anonime (modalità, squadre, risultati, tempo di gioco) e i rapporti sugli errori? Ci aiutano a capire cosa piace e a correggere i problemi.')}</p>
            <small>${L('Nessun dato personale. Puoi cambiare idea quando vuoi in Opzioni › Lingua e privacy.')}</small>
            </div>
            <div class="tc-act"><button type="button" data-tc="no" data-keyback>${L('No, grazie')}</button><button type="button" class="is-yes" data-tc="yes">${L('Sì, partecipo')}</button></div>
        </div>`;
        document.body.appendChild(o);
        const done = on => { o.remove(); setConsent(on); if (window.focusSplashTile) window.focusSplashTile(); };
        o.querySelector('[data-tc="yes"]').onclick = () => done(true);
        o.querySelector('[data-tc="no"]').onclick = () => done(false);
        setTimeout(() => { const b = o.querySelector('[data-tc="yes"]'); if (window.UIKit) window.UIKit.focus(b); else b.focus(); }, 50);
    }
    // dopo l'avviso iniziale, l'eventuale test delle prestazioni e la scelta del ritmo di gioco, se il giocatore non ha ancora scelto
    function askWhenReady() {
        if (state !== null) return;
        const t = setInterval(() => {
            if (window.disclaimerOpen || window.perfBenchOpen || window.paceAskPending) return;
            clearInterval(t);
            if (state === null) ask();
        }, 400);
    }
    window.addEventListener('hil:disclaimer-closed', askWhenReady);

    window.HILTelemetry = {
        platform, event, screen, setUserProperty, setContext, log, error,
        consent: { state: () => state, set: setConsent, ask }
    };
    // canale nativo: stato del consenso allineato a ogni avvio (il nativo parte con la raccolta spenta)
    if (state !== null) native('enabled', state === 'on');
    sessionStart();
})();
