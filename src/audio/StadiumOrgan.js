/**
 * src/audio/StadiumOrgan.js
 *
 * Organo da palazzetto, stile hockey americano, sintetizzato con Web Audio (nessun file).
 * Ogni nota è un organo a registri (sinusoidi su armoniche come i "drawbar"), con il clic di
 * percussione all'attacco, vibrato e tremolo da cassa rotante e l'eco lunga di un palazzetto.
 * I riff sono originali nello stile (salite cromatiche, boogie, valzerino, "let's go"), più la
 * chiamata di tromba "Charge!", tradizionale.
 *
 * Modi (setMode):
 *   'off'   silenzio (menu, riprese cinematiche, pausa: lì suona la colonna sonora MP3)
 *   'play'  gioco in corso: un riff ogni tanto, basso
 *   'break' gioco fermo (ingaggio, presa del portiere, penalità, esultanza): riff più fitti e più forti
 * cue(name): riff immediato per un evento ('goal', 'penalty', 'charge').
 */

const NOTE_IDX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** 'C5' → numero MIDI */
const m = name => { const [, n, o] = name.match(/^([A-G][b#]?)(-?\d)$/); return 12 * (+o + 1) + NOTE_IDX[n]; };
const chord = (...names) => names.map(m);
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

// Riff: { bpm, steps: [inizio in battiti, durata in battiti, note (nome o elenco), velocità opzionale] }
const PHRASES = {
    // chiamata di tromba tradizionale, poi il pubblico grida "Charge!"
    charge: { bpm: 132, steps: [
        [0, 0.3, 'G4'], [0.33, 0.3, 'C5'], [0.67, 0.3, 'E5'], [1, 0.7, ['G5', 'E5', 'C5']],
        [1.75, 0.22, 'E5'], [2, 1.6, ['G5', 'E5', 'C5', 'C4']]
    ] },
    // salita cromatica che accelera e due accordi secchi
    climb: { bpm: 160, steps: (() => {
        const s = []; let t = 0;
        for (let i = 0; i < 13; i++) { const d = i < 6 ? 0.5 : 0.25; s.push([t, d * 0.9, [`G3`, 'Ab3', 'A3', 'Bb3', 'B3', 'C4', 'C#4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4'][i]]); t += d; }
        s.push([t + 0.5, 0.35, ['C4', 'E4', 'G4', 'C5'], 1], [t + 1.5, 0.6, ['C4', 'E4', 'G4', 'C5'], 1]);
        return s;
    })() },
    // ritmo da battere le mani "1, 2, 1-2-3" e la risposta "let's go!"
    letsgo: { bpm: 128, steps: (() => {
        const s = [], hit = ['C5', 'E5', 'G4'];
        [0, 6].forEach(o => {
            [[0, 0.4], [1, 0.4], [2, 0.22], [2.5, 0.22], [3, 0.45]].forEach(([b, d]) => s.push([o + b, d, hit]));
            s.push([o + 4.25, 0.4, ['D5', 'F5', 'B4']], [o + 4.75, 0.9, ['E5', 'G5', 'C5']]);
        });
        return s;
    })() },
    // basso boogie con gli accordi in levare (do, fa, do)
    boogie: { bpm: 150, steps: (() => {
        const s = [];
        const bar = (root, o) => {
            const r = m(root);
            [0, 4, 7, 9, 10, 9, 7, 4].forEach((iv, i) => s.push([o + i * 0.5, 0.42, [r + iv]]));
            [0.5, 1.5, 2.5, 3.5].forEach(b => s.push([o + b, 0.2, [r + 12, r + 16, r + 22], 0.6]));
        };
        bar('C3', 0); bar('F3', 4); bar('C3', 8);
        s.push([12, 1.2, chord('C3', 'C4', 'E4', 'G4', 'Bb4')]);
        return s;
    })() },
    // valzerino saltellante: tum-pa-pa con la melodia sopra
    waltz: { bpm: 176, steps: (() => {
        const s = [];
        const harm = [['C3', 'C4', 'E4', 'G4'], ['C3', 'C4', 'E4', 'G4'], ['G2', 'F4', 'G4', 'B4'], ['C3', 'C4', 'E4', 'G4'],
                      ['F2', 'C4', 'F4', 'A4'], ['D3', 'C4', 'F#4', 'A4'], ['G2', 'F4', 'G4', 'B4'], ['C3', 'C4', 'E4', 'G4']];
        const mel = [[['E5', 2], ['G5', 1]], [['C6', 3]], [['B5', 1], ['A5', 1], ['G5', 1]], [['E5', 3]],
                     [['F5', 2], ['A5', 1]], [['D6', 3]], [['C6', 1], ['B5', 1], ['A5', 1]], [['G5', 2.5]]];
        harm.forEach((h, b) => {
            const o = b * 3;
            s.push([o, 0.6, [h[0]], 0.8], [o + 1, 0.35, h.slice(1), 0.45], [o + 2, 0.35, h.slice(1), 0.45]);
            let t = o; mel[b].forEach(([n, d]) => { s.push([t, d * 0.92, n, 0.9]); t += d; });
        });
        return s;
    })() },
    // fanfara del gol: arpeggio che sale, accordo tenuto, ripresa
    goal: { bpm: 140, steps: [
        [0, 0.25, 'C5'], [0.25, 0.25, 'E5'], [0.5, 0.25, 'G5'], [0.75, 1.2, ['C6', 'G5', 'E5', 'C4']],
        [2.5, 0.3, ['A5', 'F5', 'C5']], [3, 0.3, ['B5', 'G5', 'D5']], [3.5, 2.2, ['C6', 'G5', 'E5', 'C5', 'C3']]
    ] },
    // penalità: "uh-oh" cromatico che scende
    penalty: { bpm: 92, steps: [
        [0, 0.8, ['G4', 'Bb3']], [1, 0.8, ['F#4', 'A3']], [2, 0.8, ['F4', 'Ab3']], [3, 2.2, ['E4', 'G3', 'C3']]
    ] },
    // riff minore da "difesa!", pestato
    stomp: { bpm: 120, steps: (() => {
        const s = [];
        [0, 4].forEach(o => [['E3', 0], ['E3', 0.75], ['G3', 1.5], ['E3', 2], ['D3', 2.75], ['B2', 3]].forEach(([n, b]) => s.push([o + b, 0.4, [n, n.replace(/\d/, d => +d + 1)]])));
        s.push([8, 1.5, chord('E3', 'B3', 'E4', 'G4')]);
        return s;
    })() }
};
const POOL = {
    play:  ['climb', 'boogie', 'waltz', 'stomp', 'letsgo'],
    break: ['charge', 'letsgo', 'climb', 'boogie', 'waltz', 'stomp']
};
// registri dell'organo: [moltiplicatore di frequenza, volume]
const DRAWBARS = [[0.5, 0.32], [1, 1], [2, 0.55], [3, 0.28], [4, 0.2], [6, 0.07]];

export class StadiumOrgan {
    constructor(ctx, dest) {
        this.ctx = ctx;
        this.mode = 'off';
        this._live = [];               // oscillatori programmati (per zittirli al cambio di modo)
        this._nextAt = 0;
        this._last = null;
        this._busyUntil = 0;

        // catena: note → bus (tremolo) → passa-basso → secco + eco del palazzetto → uscita
        this.out = ctx.createGain();
        this.out.gain.value = 0;
        this.out.connect(dest);
        this.bus = ctx.createGain();
        this.bus.gain.value = 0.9;
        const tone = ctx.createBiquadFilter();
        tone.type = 'lowpass'; tone.frequency.value = 4200; tone.Q.value = 0.4;
        this.bus.connect(tone);
        tone.connect(this.out);
        // eco: due linee di ritardo con ritorno filtrato (sala grande, coda di ~1,5 s)
        const wet = ctx.createGain();
        wet.gain.value = 0.34;
        wet.connect(this.out);
        [[0.137, 0.42], [0.211, 0.38], [0.067, 0.18]].forEach(([dt, fb]) => {
            const d = ctx.createDelay(1); d.delayTime.value = dt;
            const f = ctx.createGain(); f.gain.value = fb;
            const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
            tone.connect(d); d.connect(lp); lp.connect(f); f.connect(d); lp.connect(wet);
        });
        // cassa rotante: vibrato (intonazione) e tremolo (volume) a ~6,4 Hz
        this.lfo = ctx.createOscillator();
        this.lfo.frequency.value = 6.4;
        this.vib = ctx.createGain();
        this.vib.gain.value = 9;               // ±9 cent
        this.lfo.connect(this.vib);
        const trem = ctx.createGain();
        trem.gain.value = 0.1;
        this.lfo.connect(trem);
        trem.connect(this.bus.gain);
        this.lfo.start();

        this._timer = setInterval(() => this._tick(), 200);
    }

    /** 'off' | 'play' | 'break' */
    setMode(mode) {
        if (mode === this.mode) return;
        const prev = this.mode;
        this.mode = mode;
        const t = this.ctx.currentTime, g = this.out.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        if (mode === 'off') {
            g.linearRampToValueAtTime(0, t + 0.5);
            setTimeout(() => { if (this.mode === 'off') this._silence(); }, 600);
        } else {
            g.linearRampToValueAtTime(mode === 'break' ? 0.85 : 0.5, t + 0.4);
            // all'ingresso in partita un primo riff a breve; a gioco fermo il prossimo arriva presto
            if (prev === 'off') this._nextAt = t + (mode === 'break' ? 0.8 : 3 + Math.random() * 3);
            else if (mode === 'break') this._nextAt = Math.min(this._nextAt, Math.max(this._busyUntil, t) + 0.6 + Math.random() * 1.2);
        }
    }

    /** Riff legato a un evento: interrompe quello in corso */
    cue(name) {
        if (!PHRASES[name] || this.mode === 'off') return;
        this._silence();
        const end = this._playPhrase(PHRASES[name], this.mode === 'break' ? 1.05 : 1.6);   // sopra il volume del modo
        this._last = name;
        this._nextAt = end + 3 + Math.random() * 3;
    }

    _tick() {
        if (this.mode === 'off' || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime;
        if (t < this._nextAt || t < this._busyUntil) return;
        const pool = POOL[this.mode].filter(n => n !== this._last);
        const name = pool[Math.floor(Math.random() * pool.length)];
        this._last = name;
        const end = this._playPhrase(PHRASES[name], this.mode === 'break' ? 1 : 0.8);
        // pause fra un riff e l'altro: lunghe col gioco in corso, brevi a gioco fermo
        this._nextAt = end + (this.mode === 'break' ? 2 + Math.random() * 3 : 7 + Math.random() * 8);
    }

    _playPhrase(ph, vel) {
        const beat = 60 / ph.bpm, t0 = this.ctx.currentTime + 0.06;
        let end = t0;
        ph.steps.forEach(([b, d, notes, v = 1]) => {
            const list = Array.isArray(notes) ? notes : [notes];
            const start = t0 + b * beat, dur = d * beat;
            const amp = vel * v * 0.16 / Math.sqrt(Math.max(1, list.length));
            list.forEach(n => this._note(typeof n === 'number' ? n : m(n), start, dur, amp));
            end = Math.max(end, start + dur);
        });
        this._busyUntil = end + 0.3;
        return end;
    }

    _note(midi, t, dur, amp) {
        const ctx = this.ctx, f = hz(midi);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(amp, t + 0.008);
        env.gain.setValueAtTime(amp, t + dur);
        env.gain.linearRampToValueAtTime(0, t + dur + 0.06);
        env.connect(this.bus);
        const stopAt = t + dur + 0.1;
        DRAWBARS.forEach(([mul, lvl]) => {
            if (f * mul > 9000) return;
            const o = ctx.createOscillator();
            o.frequency.value = f * mul;
            this.vib.connect(o.detune);
            const g = ctx.createGain(); g.gain.value = lvl;
            o.connect(g); g.connect(env);
            o.start(t); o.stop(stopAt);
            this._track(o, stopAt);
        });
        // percussione: terza armonica che si spegne subito, il "clic" dell'attacco
        if (f * 3 < 9000) {
            const p = ctx.createOscillator(); p.frequency.value = f * 3;
            const pg = ctx.createGain();
            pg.gain.setValueAtTime(0.5, t);
            pg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            p.connect(pg); pg.connect(env);
            p.start(t); p.stop(Math.min(stopAt, t + 0.25));
            this._track(p, stopAt);
        }
    }

    _track(o, stopAt) {
        this._live.push([o, stopAt]);
        o.onended = () => { try { this.vib.disconnect(o.detune); } catch (e) {} };
        if (this._live.length > 400) {
            const now = this.ctx.currentTime;
            this._live = this._live.filter(([, s]) => s > now);
        }
    }

    _silence() {
        const now = this.ctx.currentTime;
        this._live.forEach(([o, s]) => { if (s > now) { try { o.stop(now + 0.02); } catch (e) {} } });
        this._live = [];
        this._busyUntil = 0;
    }
}
