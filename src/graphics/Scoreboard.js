// --- src/graphics/Scoreboard.js ---
// Tabelloni segnapunti elettronici dei palazzetti, disegnati su canvas come quelli veri.
//   HIL_SCOREBOARD.styleFor(arenaId)            -> stile del tabellone di quell'impianto
//   HIL_SCOREBOARD.STYLES[id]                   -> { canvas: [w, h], size: [larghezza, altezza] in metri, draw }
//   style.draw(ctx, state)                      -> ridisegna tutto (state: vedi updateScoreboardVisuals)
// Le cifre sono a 7 segmenti fatti di LED a puntini, con i segmenti spenti appena visibili (come i
// tabelloni a LED quando si guardano da vicino). Ogni cifra si disegna una volta sola per colore e
// misura e poi si copia (il tabellone si ridisegna a ogni secondo di gioco).
// Script classico, nessuna dipendenza.
(function () {
    'use strict';

    // ---------------------------------------------------------------- cifre a 7 segmenti
    //   a
    // f   b
    //   g
    // e   c
    //   d
    const SEGS = {
        ' ': '', '-': 'g',
        0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
    };
    // segmenti come esagoni allungati, in un riquadro w x h con spessore t
    function segPolys(w, h, t) {
        const g = t * 0.12, hh = h / 2;
        const hor = (y) => [[t / 2 + g, y], [t + g, y - t / 2], [w - t - g, y - t / 2], [w - t / 2 - g, y], [w - t - g, y + t / 2], [t + g, y + t / 2]];
        const ver = (x, y0, y1) => [[x, y0 + g], [x + t / 2, y0 + t / 2 + g], [x + t / 2, y1 - t / 2 - g], [x, y1 - g], [x - t / 2, y1 - t / 2 - g], [x - t / 2, y0 + t / 2 + g]];
        return {
            a: hor(t / 2), g: hor(hh), d: hor(h - t / 2),
            f: ver(t / 2, t / 2, hh), b: ver(w - t / 2, t / 2, hh),
            e: ver(t / 2, hh, h - t / 2), c: ver(w - t / 2, hh, h - t / 2)
        };
    }
    function poly(ctx, pts) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
    }
    // LED a puntini dentro il segmento: griglia regolare ritagliata sulla sagoma
    function ledFill(ctx, pts, pitch, r, color, glow) {
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        ctx.save();
        poly(ctx, pts);
        ctx.clip();
        ctx.fillStyle = color;
        if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
        for (let y = y0 + pitch / 2; y < y1; y += pitch) {
            for (let x = x0 + pitch / 2; x < x1; x += pitch) {
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
    function rgba(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }

    const digitCache = {};
    // canvas di una cifra (con margine per il bagliore). mode: 'led' (segmenti a LED a puntini) oppure
    // 'solid' (segmenti pieni e sottili dietro il diffusore, come i tabelloni modulari)
    function digitSprite(ch, color, w, h, mode) {
        const key = [ch, color, w, h, mode || 'led'].join('|');
        if (digitCache[key]) return digitCache[key];
        const pad = Math.ceil(w * 0.12);
        const c = document.createElement('canvas');
        c.width = w + pad * 2; c.height = h + pad * 2;
        const ctx = c.getContext('2d');
        ctx.translate(pad, pad);
        if (mode === 'solid') {
            const P2 = segPolys(w, h, w * 0.15);
            const on2 = SEGS[ch] || '';
            Object.keys(P2).forEach(s => {
                ctx.save();
                const lit = on2.includes(s);
                ctx.fillStyle = lit ? color : rgba(color, 0.018);
                if (lit) { ctx.shadowColor = color; ctx.shadowBlur = w * 0.09; }
                poly(ctx, P2[s]); ctx.fill();
                ctx.restore();
            });
            digitCache[key] = { canvas: c, pad };
            return digitCache[key];
        }
        const t = w * 0.2;
        const P = segPolys(w, h, t);
        const pitch = t / 2.6, r = pitch * 0.38;
        const on = SEGS[ch] || '';
        // segmenti spenti: LED quasi invisibili (si intuiscono solo da vicino)
        Object.keys(P).forEach(s => { if (!on.includes(s)) ledFill(ctx, P[s], pitch, r, rgba(color, 0.045), 0); });
        // segmenti accesi: base piena tenue sotto i LED, poi i LED con un po' di bagliore
        on.split('').forEach(s => {
            ctx.fillStyle = rgba(color, 0.22);
            poly(ctx, P[s]); ctx.fill();
            ledFill(ctx, P[s], pitch, r * 1.08, color, pitch * 0.9);
        });
        digitCache[key] = { canvas: c, pad };
        return digitCache[key];
    }
    // testo di cifre allineato a destra (le cifre mancanti restano spente, come sui tabelloni)
    function drawDigits(ctx, str, slots, xRight, y, w, h, gap, color, mode) {
        const s = String(str).slice(-slots).padStart(slots, ' ');
        for (let i = 0; i < slots; i++) {
            const sp = digitSprite(s[i], color, w, h, mode);
            const x = xRight - (slots - i) * (w + gap) + gap;
            ctx.drawImage(sp.canvas, x - sp.pad, y - sp.pad);
        }
    }
    function drawColon(ctx, x, y, h, color, size, square) {
        [0.32, 0.68].forEach(k => {
            ctx.save();
            ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = size;
            ctx.beginPath();
            if (square) ctx.rect(x - size * 0.5, y + h * k - size * 0.5, size, size);
            else ctx.arc(x, y + h * k, size * 0.62, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }
    // LED tondo con anello (timeout): acceso o spento
    function ringLed(ctx, x, y, r, color, lit) {
        ctx.save();
        ctx.strokeStyle = lit ? color : rgba(color, 0.18);
        ctx.lineWidth = r * 0.42;
        if (lit) { ctx.shadowColor = color; ctx.shadowBlur = r * 1.2; }
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = lit ? color : rgba(color, 0.15);
        ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
    // freccia del possesso fatta di LED (dir -1 verso sinistra, +1 verso destra)
    function arrowLed(ctx, x, y, s, dir, color, lit) {
        ctx.save();
        ctx.fillStyle = lit ? color : rgba(color, 0.12);
        if (lit) { ctx.shadowColor = color; ctx.shadowBlur = s * 0.4; }
        const pts = [[0, 0], [1, -0.55], [1, -0.22], [1.9, -0.22], [1.9, 0.22], [1, 0.22], [1, 0.55]];
        ctx.beginPath();
        pts.forEach(([px, py], i) => { const X = x + px * s * -dir, Y = y + py * s; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        ctx.closePath(); ctx.fill();
        ctx.restore();
    }
    function label(ctx, text, x, y, size, color, align, weight) {
        ctx.fillStyle = color || '#f4f4f5';
        ctx.font = weight ? `${weight} ${size}px "Arial", "Helvetica", sans-serif` : `900 ${size}px "Arial Black", "Arial", sans-serif`;
        ctx.textAlign = align || 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
    }

    // ---------------------------------------------------------------- stile 1: multisport a LED
    // Come la foto: HOME e GUEST con il punteggio rosso a tre cifre e la B del bonus, periodo verde al
    // centro; T.OUT con i due LED verdi e la freccia del possesso ai lati del tempo giallo; FOULS SET
    // in basso a sinistra e a destra (per l'hockey: le penalità del periodo).
    const RED = '#ff2a1f', GREEN = '#39ff3a', YELLOW = '#ffd21a', AMBER = '#ffb000';
    const multisport = {
        id: 'multisport',
        canvas: [768, 680],
        size: [3.0, 2.66],
        draw(ctx, s) {
            const W = 768, H = 680;
            // pannello: blu notte quasi nero, cornice sottile
            ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#0b1324'); bg.addColorStop(1, '#070b16');
            ctx.fillStyle = bg; ctx.fillRect(10, 10, W - 20, H - 20);
            ctx.strokeStyle = '#2b3242'; ctx.lineWidth = 6; ctx.strokeRect(13, 13, W - 26, H - 26);

            // riga 1: HOME / GUEST e punteggi
            label(ctx, 'HOME', 170, 52, 44);
            label(ctx, 'GUEST', 600, 52, 44);
            const dW = 74, dH = 132, gap = 12;
            drawDigits(ctx, s.home, 3, 300, 92, dW, dH, gap, RED);
            drawDigits(ctx, s.guest, 3, 712, 92, dW, dH, gap, RED);
            label(ctx, 'B', 318, 112, 30, s.bonusHome ? RED : rgba(RED, 0.16));
            label(ctx, 'B', 730, 112, 30, s.bonusGuest ? RED : rgba(RED, 0.16));
            ringLed(ctx, 734, 196, 11, AMBER, !!s.serve);
            drawDigits(ctx, s.period, 1, 425, 92, 66, 118, 0, GREEN);
            label(ctx, 'PERIOD', 384, 252, 34);

            // riga 2: timeout, freccia del possesso e tempo
            label(ctx, 'T.OUT', 86, 296, 30);
            label(ctx, 'T.OUT', 682, 296, 30);
            [0, 1].forEach(i => {
                ringLed(ctx, 86, 340 + i * 42, 14, GREEN, i < (s.toHome == null ? 2 : s.toHome));
                ringLed(ctx, 682, 340 + i * 42, 14, GREEN, i < (s.toGuest == null ? 2 : s.toGuest));
            });
            arrowLed(ctx, 132, 362, 34, -1, RED, s.possession === 'home');
            arrowLed(ctx, 636, 362, 34, 1, RED, s.possession === 'guest');
            const tW = 70, tH = 130, tGap = 12;
            const [mm, ss] = String(s.time).split(':');
            drawDigits(ctx, mm, 2, 372, 298, tW, tH, tGap, YELLOW);
            drawColon(ctx, 386, 298, tH, YELLOW, 11);
            drawDigits(ctx, ss, 2, 566, 298, tW, tH, tGap, YELLOW);

            // riga 3: FOULS SET e i due numeri rossi
            label(ctx, 'FOULS', 92, 470, 30);
            label(ctx, 'SET', 92, 504, 30);
            label(ctx, 'FOULS', 676, 470, 30);
            label(ctx, 'SET', 676, 504, 30);
            drawDigits(ctx, s.foulsHome, 1, 150, 530, 82, 128, 0, RED);
            drawDigits(ctx, s.foulsGuest, 1, 720, 530, 82, 128, 0, RED);
        }
    };


    // ---------------------------------------------------------------- stile 2: modulare per l'hockey
    // Come la foto (2060 x 1635 mm): due moduli separati. Sopra il tempo grande, HOME e GUEST, i tre LED dei
    // timeout con la scritta 10', il periodo al centro, i punteggi e il marchio; sotto il modulo delle
    // penalità: per ogni squadra i primi due penalizzati, numero di maglia e tempo che resta.
    // Cifre a segmenti pieni e sottili, tutte rosse. Scala: 0,4 px per millimetro.
    const BRED = '#ff2a1c';
    const modular = {
        id: 'modular',
        canvas: [824, 654],
        size: [2.06, 1.635],
        // moduli (righe di canvas): la fessura fra i due resta vuota e lascia vedere la parete
        panels: [[0, 396], [410, 654]],
        draw(ctx, s) {
            const W = 824;
            ctx.clearRect(0, 0, W, 654);
            [[0, 396], [410, 654]].forEach(([y0, y1]) => {
                ctx.fillStyle = '#060607'; ctx.fillRect(0, y0, W, y1 - y0);
                ctx.strokeStyle = '#26272b'; ctx.lineWidth = 4; ctx.strokeRect(2, y0 + 2, W - 4, y1 - y0 - 4);
            });
            const mode = 'solid';
            // tempo: quattro cifre grandi con i due punti quadrati, LED della sirena a destra
            const [mm, ss] = String(s.time).split(':');
            const tw = 74, th = 116, tg = 14;
            drawDigits(ctx, mm, 2, 404, 14, tw, th, tg, BRED, mode);
            drawColon(ctx, 416, 14, th, BRED, 16, true);
            drawDigits(ctx, ss, 2, 586, 14, tw, th, tg, BRED, mode);
            ctx.save(); ctx.fillStyle = s.horn ? BRED : rgba(BRED, 0.85); ctx.shadowColor = BRED; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.arc(618, 50, 9, 0, Math.PI * 2); ctx.fill(); ctx.restore();
            // squadre
            label(ctx, 'HOME', 206, 176, 48, '#f5f5f5', 'center', 500);
            label(ctx, 'GUEST', 588, 176, 48, '#f5f5f5', 'center', 500);
            // timeout: tre LED e la scritta 10' con la parentesi sotto
            [[132, s.toHome], [608, s.toGuest]].forEach(([x0, used]) => {
                for (let i = 0; i < 3; i++) {
                    const lit = i < (used || 0);
                    ctx.save(); ctx.fillStyle = lit ? BRED : rgba(BRED, 0.55);
                    if (lit) { ctx.shadowColor = BRED; ctx.shadowBlur = 8; }
                    ctx.beginPath(); ctx.arc(x0 + i * 32, 232, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
                }
                label(ctx, "10'", x0 + 128, 228, 22, '#f5f5f5', 'center', 600);
                ctx.strokeStyle = '#d4d4d4'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x0 - 4, 244); ctx.lineTo(x0 + 6, 250); ctx.lineTo(x0 + 150, 250); ctx.stroke();
            });
            // periodo al centro e punteggi
            drawDigits(ctx, s.period, 1, 426, 208, 50, 78, 0, BRED, mode);
            drawDigits(ctx, s.home, 2, 290, 294, 50, 90, 12, BRED, mode);
            drawDigits(ctx, s.guest, 2, 652, 294, 50, 90, 12, BRED, mode);
            // marchio del costruttore, bianco in corsivo
            ctx.save();
            ctx.fillStyle = '#f5f5f5';
            ctx.font = 'italic 800 38px "Arial", "Helvetica", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(s.maker || 'Bodet', 424, 346);
            ctx.restore();
            // modulo penalità: numero e tempo, due righe per squadra
            const pw = 40, ph = 66, pg = 10;
            const pen = (list, xNum, xTime, i) => {
                const p = (list || [])[i];
                const y = 432 + i * 114;
                drawDigits(ctx, p ? p.num : '', 2, xNum, y, pw, ph, pg, BRED, mode);
                const [m, sec] = p ? String(p.time).split(':') : ['', ''];
                drawDigits(ctx, m, 1, xTime, y, pw, ph, pg, BRED, mode);
                if (p) drawColon(ctx, xTime + 13, y, ph, BRED, 10, true);
                drawDigits(ctx, sec, 2, xTime + 26 + 2 * (pw + pg) - pg, y, pw, ph, pg, BRED, mode);
            };
            [0, 1].forEach(i => {
                pen(s.penHome, 104, 186, i);
                pen(s.penGuest, 566, 652, i);
            });
        }
    };

    // ---------------------------------------------------------------- stile 3: Quanta Club di Milano
    // Dalla foto: a sinistra il modulo grande (LOCALI, OSPITI, periodo verde, tempo giallo), a destra, più basso, quello delle
    // penalità. La cassa è il pezzo mi_tabellone di src/graphics/Milano3DModel.js.
    const quanta = {
        id: 'quanta', own: 'mi_tabellone', cut: true,
        canvas: [1280, 290],
        size: [6.4, 1.45],
        draw(ctx, s) {
            const W = 1280, H = 290, GW = 660, PX = 672, PY = 70, back = (x, y, w, h) => { ctx.fillStyle = '#0b0c10'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#14161b'; ctx.fillRect(x + 5, y + 5, w - 10, h - 10); };
            ctx.clearRect(0, 0, W, H);
            back(0, 0, GW, H); back(PX, PY, W - PX, H - PY);
            const t = (x, y, a, size, al) => label(ctx, x, y, a, size || 22, '#c9ccd2', al, 700);
            t('LOCALI', 138, 26, 27); t('OSPITI', 524, 26, 27); t('PERIODO', 330, 146, 20); t('T.OUT', 52, 172, 20); t('T.OUT', 608, 172, 20);
            drawDigits(ctx, s.home, 2, 204, 46, 54, 92, 12, RED); drawDigits(ctx, s.guest, 2, 590, 46, 54, 92, 12, RED);
            drawDigits(ctx, s.period, 1, 354, 40, 48, 88, 0, GREEN);
            [0, 1].forEach(i => { ringLed(ctx, 34 + i * 36, 206, 9, GREEN, i < (s.toHome == null ? 2 : s.toHome)); ringLed(ctx, 590 + i * 36, 206, 9, GREEN, i < (s.toGuest == null ? 2 : s.toGuest)); });
            const [mm, ss] = String(s.time).split(':');
            drawDigits(ctx, mm, 2, 316, 166, 60, 104, 12, YELLOW); drawColon(ctx, 331, 166, 104, YELLOW, 9); drawDigits(ctx, ss, 2, 478, 166, 60, 104, 12, YELLOW);
            // penalità: maglia e tempo, due righe per squadra
            [[s.penHome, PX], [s.penGuest, PX + 304]].forEach(([list, x]) => {
                t('PLAYER', x + 66, PY + 24, 18); t('PENALTY', x + 200, PY + 24, 18);
                [0, 1].forEach(i => {
                    const p = (list || [])[i], y = PY + 44 + i * 86, [m, sec] = p ? String(p.time).split(':') : ['', ''];
                    drawDigits(ctx, p ? p.num : '', 2, x + 106, y, 36, 66, 8, GREEN); drawDigits(ctx, m, 1, x + 176, y, 36, 66, 8, RED); if (p) drawColon(ctx, x + 187, y, 66, RED, 6); drawDigits(ctx, sec, 2, x + 278, y, 36, 66, 8, RED);
                });
            });
        }
    };

    // ---------------------------------------------------------------- stile 4: Pattinodromo di Forlì
    // Dalle foto: due tabelloni uno sopra l'altro. Sopra il pannello blu (qui periodo e penalità), sotto quello nero con LOCALI,
    // OSPITI e tempo. La cassa è il pezzo fo_tabellone di src/graphics/Forli3DModel.js.
    const pattinodromo = {
        id: 'pattinodromo', own: 'fo_tabellone', cut: true,
        canvas: [768, 930],
        size: [3.1, 3.75],
        draw(ctx, s) {
            const W = 768, H = 930, B = 453;
            ctx.clearRect(0, 0, W, H);
            ctx.fillStyle = '#0d3f9e'; ctx.fillRect(12, 0, W - 24, 403); ctx.fillStyle = '#1550bd'; ctx.fillRect(20, 8, W - 40, 387);
            ctx.fillStyle = '#0a0b0e'; ctx.fillRect(0, B, W, H - B); ctx.fillStyle = '#15171b'; ctx.fillRect(8, B + 8, W - 16, H - B - 16);
            const t = (x, y, a, size, al, c) => label(ctx, x, y, a, size, c || '#dfe3ea', al, 700);
            const well = (x, y, w, h, c) => { ctx.fillStyle = c || '#050608'; ctx.fillRect(x, y, w, h); };
            // blu: periodo in mezzo, due penalità per parte
            well(W / 2 - 62, 26, 124, 132, '#06112c'); drawDigits(ctx, s.period, 1, W / 2 + 32, 40, 62, 104, 0, RED);
            t('PERIODO', W / 2, 180, 24, 'center', '#ffffff');
            [[s.penHome, 30], [s.penGuest, 420]].forEach(([list, x]) => {
                t('PENALITÀ', x + 159, 232, 24, 'center', '#ffffff');
                [0, 1].forEach(i => {
                    const p = (list || [])[i], y = 252 + i * 70, [m, sec] = p ? String(p.time).split(':') : ['', ''];
                    well(x, y, 318, 62, '#06112c');
                    drawDigits(ctx, p ? p.num : '', 2, x + 96, y + 7, 36, 48, 8, YELLOW);
                    drawDigits(ctx, m, 1, x + 186, y + 7, 36, 48, 8, RED); if (p) drawColon(ctx, x + 204, y + 7, 48, RED, 6); drawDigits(ctx, sec, 2, x + 300, y + 7, 36, 48, 8, RED);
                });
            });
            [0, 1].forEach(i => { ringLed(ctx, 110 + i * 44, 100, 13, GREEN, i < (s.toHome == null ? 2 : s.toHome)); ringLed(ctx, W - 154 + i * 44, 100, 13, GREEN, i < (s.toGuest == null ? 2 : s.toGuest)); });
            t('T.OUT', 132, 150, 22, 'center', '#ffffff'); t('T.OUT', W - 132, 150, 22, 'center', '#ffffff');
            // nero: punteggi in alto, tempo in mezzo
            t('LOCALI', 168, B + 40, 42, 'center'); t('OSPITI', W - 168, B + 40, 42, 'center');
            well(56, B + 70, 224, 168); well(W - 280, B + 70, 224, 168);
            drawDigits(ctx, s.home, 2, 262, B + 86, 82, 136, 16, RED); drawDigits(ctx, s.guest, 2, W - 74, B + 86, 82, 136, 16, RED);
            well(142, B + 276, 484, 172);
            const [mm, ss] = String(s.time).split(':');
            drawDigits(ctx, mm, 2, 362, B + 292, 88, 140, 16, YELLOW); drawColon(ctx, 384, B + 292, 140, YELLOW, 13); drawDigits(ctx, ss, 2, 602, B + 292, 88, 140, 16, YELLOW);
        }
    };

    // ---------------------------------------------------------------- stile 5: Palasport Pikelc di Trieste
    // Dal video: schermo nero uguale sulle due testate, scritte gialle, stemmi, punteggi grandi ai lati del tempo, sotto il periodo
    // e due penalità per squadra. La cassa è il pezzo pk_tabellone di src/graphics/Pikelc3DModel.js.
    const crests = {};
    function crest(ctx, club, x, y, r) {
        const file = typeof TEAM_DATA !== 'undefined' && TEAM_DATA.logos && TEAM_DATA.logos[club];
        if (!file) return;
        const im = crests[file] || (crests[file] = Object.assign(new Image(), { src: 'assets/logos/' + file }));
        if (!im.complete || !im.naturalWidth) { im.onload = () => { if (typeof updateScoreboardVisuals === 'function') updateScoreboardVisuals(); }; return; }
        const k = 2 * r / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
    }
    const pikelc = {
        id: 'pikelc', own: 'pk_tabellone',
        canvas: [1024, 640],
        size: [3.2, 2.0],
        draw(ctx, s) {
            const W = 1024, H = 640, Y = '#f4ec2a';
            ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, H);
            const t = (x, y, a, size, c) => label(ctx, x, y, a, size, c || Y, 'center', 700);
            t('EDERA TRIESTE', W / 2, 26, 34, '#a8a46a');
            t('Home', 214, 70, 46); t('Away', W - 214, 70, 46);
            crest(ctx, matchConfig.homeClub, 214, 160, 62); crest(ctx, matchConfig.guestClub, W - 214, 160, 62);
            [[40, 1, s.possession === 'home'], [W - 40, -1, s.possession === 'guest']].forEach(([x, k, on]) => { ctx.fillStyle = on ? Y : '#4a4812'; ctx.beginPath(); ctx.moveTo(x - 16 * k, 138); ctx.lineTo(x + 18 * k, 160); ctx.lineTo(x - 16 * k, 182); ctx.fill(); });
            const [mm, ss] = String(s.time).split(':');
            drawDigits(ctx, mm, 2, 494, 110, 54, 104, 12, Y); drawColon(ctx, 512, 110, 104, Y, 9); drawDigits(ctx, ss, 2, 650, 110, 54, 104, 12, Y);
            drawDigits(ctx, s.home, 2, 296, 268, 78, 142, 14, Y); drawDigits(ctx, s.guest, 2, W - 128, 268, 78, 142, 14, Y);
            t('TIME OUT', W / 2, 268, 24, '#c9c9c0');
            drawDigits(ctx, String(s.toHome == null ? 0 : s.toHome), 1, 454, 300, 44, 84, 0, Y); drawDigits(ctx, String(s.toGuest == null ? 0 : s.toGuest), 1, 614, 300, 44, 84, 0, Y);
            ringLed(ctx, W / 2, 436, 14, RED, true); drawDigits(ctx, s.period, 1, W / 2 + 22, 508, 44, 84, 0, Y);
            [[s.penHome, 40], [s.penGuest, 656]].forEach(([list, x]) => {
                ctx.strokeStyle = '#8d8a3a'; ctx.lineWidth = 3; ctx.strokeRect(x, 458, 328, 164);
                [0, 1].forEach(i => {
                    const p = (list || [])[i], y = 474 + i * 74, [m, sec] = p ? String(p.time).split(':') : ['0', '00'];
                    drawDigits(ctx, p ? p.num : '00', 2, x + 100, y, 34, 60, 8, Y); drawDigits(ctx, m, 1, x + 196, y, 34, 60, 8, Y); drawColon(ctx, x + 212, y, 60, Y, 6); drawDigits(ctx, sec, 2, x + 306, y, 34, 60, 8, Y);
                });
            });
        }
    };

    const STYLES = { multisport, modular, quanta, pattinodromo, pikelc };
    // impianto -> stile. Il modulare (marchio francese) negli impianti francesi e in una parte degli altri;
    // per cambiare il tabellone di un impianto basta scriverlo qui.
    const ARENA_STYLE = {
        milano: 'quanta', forli: 'pattinodromo', edera_trieste: 'pikelc',
        angers: 'modular', anglet: 'modular', caen: 'modular', epernay: 'modular', grenoble: 'modular',
        metz: 'modular', rethel: 'modular', valence: 'modular', vierzon: 'modular', villeneuve: 'modular',
        vicenza: 'modular', asiago: 'modular', padova: 'modular', treviso: 'modular', ferrara: 'modular',
        novi: 'modular', empoli: 'modular', castellon: 'modular', sagunto: 'modular', espanya: 'modular',
        valladolid: 'modular', samb: 'modular', time42: 'modular'
    };
    function styleFor(arenaId) {
        return STYLES[ARENA_STYLE[arenaId]] || multisport;
    }

    window.HIL_SCOREBOARD = { STYLES, ARENA_STYLE, styleFor };
})();
