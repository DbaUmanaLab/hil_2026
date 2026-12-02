// --- src/game/LightsUp.js ---
// ACCENSIONE DEI FARI A INIZIO PARTITA (solo di sera): un piccolo effetto "wow".
//  - dim(): all'inizio della presentazione dei loghi (startLogoIntro) il palazzetto è a luci basse: quando lo
//    sfondo dei loghi svanisce si intravede appena, lampade e aloni spenti;
//  - start(): con la prima inquadratura (startArenaTour) i fari si accendono a banchi, dal fondo della pista
//    verso la telecamera: per ogni banco "clunk", un tremolio e poi il riscaldamento fino alla piena luce
//    (come le lampade agli alogenuri dei palazzetti veri); alla fine il pubblico rumoreggia;
//  - finish(): luci piene subito (panoramica saltata) e valori originali ripristinati esattamente;
//  - abort(): ripristino senza effetto (cambio di palazzetto, uscita dalla partita).
// Cosa si abbassa: tutte le luci della scena; nel gruppo del palazzetto i materiali senza illuminazione
// (MeshBasic: lampade, striscioni, vetri, che al buio "brillerebbero"), gli aloni additivi e i coni dei fari,
// le superfici emissive (al chiuso); la mappa d'ambiente (riflessi, grafica Ultra).
// Script classico: a runtime usa i globali dello script principale di index.html.
(function () {
    'use strict';
    const getters = {};
    const G = name => (getters[name] || (getters[name] = new Function('try { return ' + name + '; } catch (e) { return undefined; }')))();
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };

    // tempi (secondi reali dall'inizio della prima inquadratura)
    const BANKS = 4;
    const FIRST_ON = 0.45, BANK_GAP = 0.42;          // banco k acceso a FIRST_ON + k * BANK_GAP
    const FLICK = [0.05, 0.11];                       // acceso / spento di nuovo / riacceso
    const WARM = 1.3;                                 // riscaldamento dal 60% al 100%
    const LOW = { light: 0.05, ambient: 0.16, lamp: 0.1, unlit: 0.16, env: 0.12 };

    let st = null;   // { phase: 'dim' | 'run', t0, lights, mats, env, sounds }

    // livello di un elemento acceso al tempo tOn
    function bankLevel(t, tOn, low) {
        if (t < tOn) return low;
        const u = t - tOn;
        if (u < FLICK[0]) return 1;
        if (u < FLICK[1]) return low + (1 - low) * 0.25;
        return 0.6 + 0.4 * smooth((u - FLICK[1]) / WARM);
    }
    const bankOf = z => Math.max(0, Math.min(BANKS - 1, Math.floor((z + 36) / 72 * BANKS)));
    const bankOn = k => FIRST_ON + k * BANK_GAP;
    const END = bankOn(BANKS - 1) + FLICK[1] + WARM + 0.1;
    // livello d'insieme (luci globali): media dei banchi
    function globalLevel(t, low) {
        let s = 0;
        for (let k = 0; k < BANKS; k++) s += bankLevel(t, bankOn(k), low);
        return s / BANKS;
    }

    function wanted() {
        const day = G('isDaytimeMatch');
        if (typeof day === 'function' && day()) return false;
        return !!(G('scene') && G('arenaGroup'));
    }

    function capture() {
        const scene = G('scene'), group = G('arenaGroup');
        const outdoor = !!G('currentArenaOutdoor');
        const v = new THREE.Vector3();
        // luci: posizione → banco; ambiente/emisfera/direzionale seguono il livello d'insieme
        const lights = [];
        scene.traverse(o => {
            if (!o.isLight || !(o.intensity > 0)) return;
            const global = o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight;
            o.getWorldPosition(v);
            lights.push({ o, base: o.intensity, global, ambient: o.isAmbientLight || o.isHemisphereLight, bank: bankOf(v.z) });
        });
        // materiali del palazzetto (una volta per materiale; banco dalla posizione media di chi lo usa)
        const mats = new Map();
        const box = new THREE.Box3();
        const add = (m, obj) => {
            if (!m) return;
            let e = mats.get(m);
            if (!e) {
                let kind = null;
                if (m.blending === THREE.AdditiveBlending) kind = 'glow';
                else if (m.isMeshBasicMaterial || m.isSpriteMaterial) {
                    if (m.userData && m.userData.noBoost) return;              // schermi a LED: restano accesi
                    const c = m.color;
                    const lamp = !m.map && ((m.userData && m.userData.fxBoost) || (Math.max(c.r, c.g, c.b) > 0.82 && Math.min(c.r, c.g, c.b) > 0.55));
                    kind = lamp ? 'lamp' : 'unlit';
                } else if (!outdoor && m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) / 3 > 0.25) kind = 'emissive';
                if (!kind) return;
                e = { m, kind, zs: 0, n: 0, color: m.color ? m.color.clone() : null, opacity: m.opacity, emi: m.emissiveIntensity };
                mats.set(m, e);
            }
            box.setFromObject(obj);
            if (!box.isEmpty()) { box.getCenter(v); e.zs += v.z; e.n++; }
        };
        const visit = o => {
            if (!o.material || !(o.isMesh || o.isSprite || o.isPoints)) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => add(m, o));
        };
        group.traverse(visit);
        (G('arenaNightBeams') || []).forEach(b => b && b.traverse && b.traverse(visit));
        mats.forEach(e => { e.bank = bankOf(e.n ? e.zs / e.n : 0); });
        return { lights, mats: [...mats.values()], env: scene.environmentIntensity != null ? scene.environmentIntensity : 1 };
    }

    function apply(t) {
        const scene = G('scene');
        const gl = globalLevel(t, LOW.light), ga = globalLevel(t, LOW.ambient), gu = globalLevel(t, LOW.unlit);
        st.lights.forEach(L => {
            const k = L.global ? (L.ambient ? ga : gl) : bankLevel(t, bankOn(L.bank), LOW.light);
            L.o.intensity = L.base * k;
        });
        st.mats.forEach(e => {
            const m = e.m;
            const k = e.kind === 'unlit' ? gu : bankLevel(t, bankOn(e.bank), LOW.lamp);
            if (e.kind === 'glow') m.opacity = e.opacity * k;
            else if (e.kind === 'emissive') m.emissiveIntensity = e.emi * k;
            else if (e.color) m.color.copy(e.color).multiplyScalar(k);
        });
        if (scene && scene.environmentIntensity != null) scene.environmentIntensity = st.env * globalLevel(t, LOW.env);
    }

    function restore() {
        if (!st) return;
        st.lights.forEach(L => { L.o.intensity = L.base; });
        st.mats.forEach(e => {
            const m = e.m;
            if (e.kind === 'glow') m.opacity = e.opacity;
            else if (e.kind === 'emissive') m.emissiveIntensity = e.emi;
            else if (e.color) m.color.copy(e.color);
        });
        const scene = G('scene');
        if (scene && scene.environmentIntensity != null) scene.environmentIntensity = st.env;
    }

    const now = () => performance.now() / 1000;

    const LU = {
        // luci basse (presentazione dei loghi); niente di giorno
        dim() {
            if (st) restore();
            st = null;
            if (!wanted()) return false;
            try { st = Object.assign(capture(), { phase: 'dim', t0: 0, sounds: 0 }); } catch (e) { console.warn('[luci]', e); st = null; return false; }
            apply(-1);
            return true;
        },
        // prima inquadratura: si accendono
        start() {
            if (!st) return;
            st.phase = 'run';
            st.t0 = now();
            st.sounds = 0;
        },
        update() {
            if (!st) return;
            if (st.phase === 'dim') {
                // uscita dalla presentazione senza arrivare alla prima inquadratura (es. ritorno al menu)
                const gs = G('gameState');
                if (gs !== 'logo_intro' && gs !== 'arena_tour') { LU.abort(); return; }
                apply(-1);
                return;
            }
            const t = (now() - st.t0) * LU.timeScale;
            const audio = window.gameAudio;
            while (st.sounds < BANKS && t >= bankOn(st.sounds)) {
                if (audio && audio.playLightsOn) audio.playLightsOn(0.75 + 0.25 * (st.sounds / (BANKS - 1)));
                st.sounds++;
            }
            if (st.sounds === BANKS && t >= bankOn(BANKS - 1) + 0.5) {
                st.sounds++;
                if (audio && audio.playCrowdOoh) audio.playCrowdOoh(0.9);   // il pubblico saluta la luce
            }
            if (t >= END) { LU.finish(); return; }
            apply(t);
        },
        // luci piene subito e valori originali
        finish() {
            if (!st) return;
            restore();
            st = null;
            // riflessi (grafica Ultra) rifatti con le luci accese: reflectionsCanWait() li ha rimandati
            const sched = G('scheduleArenaReflections'), preset = G('getActiveQualityPreset');
            if (typeof sched === 'function' && typeof preset === 'function' && preset().ultra) sched();
        },
        abort() { if (st) { restore(); st = null; } },
        active: () => !!st,
        timeScale: 1          // velocità dell'effetto (per le prove: 0.1 = dieci volte più lento)
    };
    window.HIL_LIGHTSUP = LU;
})();
