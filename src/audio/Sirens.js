// --- src/audio/Sirens.js ---
// Sirene di fine periodo e fine partita, sintetizzate con Web Audio: un tono solo, prolungato (3-4 s),
// con l'eco del palazzetto. Ogni palazzetto ha la sua (campo "siren" in src/data/arenas.json).
// Script classico (window.HIL_SIRENS): lo usano il gioco (src/audio/AudioManager.js) e l'editor, per
// l'anteprima con lo stesso identico suono.
(function () {
    'use strict';

    // f: frequenza del tono; voices: [forma d'onda, moltiplicatore, volume, scordatura in cent];
    // lp: passa-basso; bp: formante opzionale [frequenza, Q, quantità]; vib: [Hz, cent]; level: volume relativo
    const TYPES = {
        classic: {
            label: 'Classica (buzzer)', f: 220,
            voices: [['sawtooth', 1, 0.5, 0], ['square', 1, 0.35, 4], ['sawtooth', 2, 0.18, -3]],
            lp: 2600
        },
        deep: {
            label: 'Tromba grave', f: 116,
            voices: [['sawtooth', 1, 0.5, -6], ['sawtooth', 1, 0.5, 6], ['sawtooth', 1.5, 0.2, 0], ['square', 2, 0.12, 0]],
            lp: 1500, vib: [4.5, 6]
        },
        brass: {
            label: 'Ottone (clacson)', f: 175,
            voices: [['sawtooth', 1, 0.6, 0], ['sawtooth', 1, 0.4, 9], ['triangle', 3, 0.2, 0]],
            lp: 3200, bp: [760, 2.2, 0.9], vib: [5.5, 4]
        },
        bright: {
            label: 'Acuta (allarme)', f: 523,
            voices: [['triangle', 1, 0.6, 0], ['sawtooth', 1, 0.25, 3], ['sine', 2, 0.15, 0]],
            lp: 4200, level: 1.6
        },
        electronic: {
            label: 'Elettronica', f: 659,
            voices: [['square', 1, 0.45, 0], ['square', 0.5, 0.2, 0]],
            lp: 3600, level: 1.3
        }
    };
    const ORDER = ['classic', 'deep', 'brass', 'bright', 'electronic'];

    /**
     * Suona la sirena `type` su `dest` (nodo di un AudioContext). opts: { duration (s, default 3.6), gain (default 0.4) }.
     * Restituisce una funzione che la ferma in anticipo.
     */
    function play(ctx, dest, type, opts) {
        const T = TYPES[type] || TYPES.classic;
        const o = opts || {};
        // level: pareggia il volume fra i tipi (misurato: tutti attorno a -19 dBFS RMS con gain 0,3)
        const dur = o.duration || 3.6, peak = (o.gain == null ? 0.4 : o.gain) * (T.level || 1);
        const t0 = ctx.currentTime + 0.02;
        const env = ctx.createGain();
        // attacco di 50 ms, piccolo calo dopo lo "strappo" iniziale, coda di 0,35 s
        env.gain.setValueAtTime(0, t0);
        env.gain.linearRampToValueAtTime(peak, t0 + 0.05);
        env.gain.linearRampToValueAtTime(peak * 0.88, t0 + 0.4);
        env.gain.setValueAtTime(peak * 0.88, t0 + dur - 0.35);
        env.gain.linearRampToValueAtTime(0, t0 + dur);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = T.lp; lp.Q.value = 0.7;
        let chainIn = lp;
        if (T.bp) {
            // formante: una parte del suono passa da un passa-banda, il resto dritto
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass'; bp.frequency.value = T.bp[0]; bp.Q.value = T.bp[1];
            const bpG = ctx.createGain(); bpG.gain.value = T.bp[2];
            const mix = ctx.createGain();
            bp.connect(bpG); bpG.connect(lp);
            mix.connect(bp); mix.connect(lp);
            chainIn = mix;
        }
        lp.connect(env);
        // eco del palazzetto: due ritardi con ritorno ovattato
        const out = ctx.createGain(); out.gain.value = 1;
        env.connect(out);
        const wet = ctx.createGain(); wet.gain.value = 0.28;
        [[0.11, 0.35], [0.19, 0.3]].forEach(([dt, fb]) => {
            const d = ctx.createDelay(1); d.delayTime.value = dt;
            const f = ctx.createGain(); f.gain.value = fb;
            const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 1800;
            env.connect(d); d.connect(dl); dl.connect(f); f.connect(d); dl.connect(wet);
        });
        wet.connect(out);
        out.connect(dest);

        let vibG = null, lfo = null;
        if (T.vib) {
            lfo = ctx.createOscillator(); lfo.frequency.value = T.vib[0];
            vibG = ctx.createGain(); vibG.gain.value = T.vib[1];
            lfo.connect(vibG); lfo.start(t0);
        }
        const oscs = T.voices.map(([wave, mul, vol, cents]) => {
            const osc = ctx.createOscillator();
            osc.type = wave;
            const f = T.f * mul;
            // il tono "prende fiato": parte un filo calante e in 0,12 s è intonato, poi resta fermo
            osc.frequency.setValueAtTime(f * 0.96, t0);
            osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.12);
            osc.detune.value = cents;
            if (vibG) vibG.connect(osc.detune);
            const g = ctx.createGain(); g.gain.value = vol;
            osc.connect(g); g.connect(chainIn);
            osc.start(t0);
            osc.stop(t0 + dur + 0.05);
            return osc;
        });
        if (lfo) lfo.stop(t0 + dur + 0.05);
        // la coda dell'eco si spegne da sola; staccare l'uscita dopo, per non lasciare nodi appesi
        setTimeout(() => { try { out.disconnect(); } catch (e) { /* già staccata */ } }, (dur + 1.6) * 1000);
        return function stop() {
            const t = ctx.currentTime;
            env.gain.cancelScheduledValues(t);
            env.gain.setValueAtTime(env.gain.value, t);
            env.gain.linearRampToValueAtTime(0, t + 0.08);
            oscs.forEach(x => { try { x.stop(t + 0.1); } catch (e) { /* già ferma */ } });
        };
    }

    /** Sirena predefinita di un palazzetto senza il campo "siren": sempre la stessa per lo stesso id */
    function defaultFor(arenaId) {
        let h = 0;
        String(arenaId || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
        return ORDER[h % ORDER.length];
    }

    window.HIL_SIRENS = {
        TYPES, ORDER, play, defaultFor,
        list: () => ORDER.map(id => ({ id, label: TYPES[id].label }))
    };
})();
