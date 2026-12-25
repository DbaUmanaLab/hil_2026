// Maglia, guanti e nastro dei giocatori di movimento modellati (dati in src/game/PlayerModels.js, generato da
// tools/generate_player_models.py): "Hockey Mammoth Jersey" di hobbesinaboxinsta e "Kari Kinnunen's Ice Hockey
// Glove" di urheilumuseo, entrambi CC BY 4.0.
//
// Maglia: SkinnedMesh sui perni del pattinatore (createSkater in index.html). Ossa: 0 busto (bodyPivot),
// 1 spalla sinistra, 2 gomito sinistro, 3 spalla destra, 4 gomito destro, 5 bacino (hipGroup).
// Grafica: il PNG della divisa proiettato davanti e (specchiato) dietro; nome e numero sul retro sono una
// sovrapposizione per giocatore sopra l'atlante condiviso della divisa.
// Guanti: scansione con la foto del cuoio usata come maschera per i due colori della squadra.
(function () {
    const DATA = window.HIL_PLAYER_MODEL_DATA;
    let D = null;                                 // funzioni del gioco (init)
    const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    function decode(b64, Type) {
        const bin = atob(b64);
        const buf = new ArrayBuffer(bin.length);
        const u8 = new Uint8Array(buf);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new Type(buf);
    }
    function positions(M, P) {
        const q = decode(P.pos, Int16Array), lo = M.range[0], hi = M.range[1], out = new Float32Array(q.length);
        for (let i = 0; i < q.length; i += 3)
            for (let k = 0; k < 3; k++) out[i + k] = lo[k] + (q[i + k] + 32768) / 65535 * (hi[k] - lo[k]);
        return out;
    }

    // proporzioni del braccio del modello nuovo: omero 29 cm, mano (ancora della stecca) 35 cm sotto il gomito
    const ELBOW_DROP = 0.29, HAND_Y = -0.35, GLOVE_LEN = 0.36;
    // arbitri (mano nuda), misurati sulla foto di riferimento in posa a T: dalla spalla al polso 41% dell'altezza
    const REF_ELBOW_DROP = 0.315, REF_FORE = 0.28;
    // pattini al 125%, scalati attorno al fondo delle ruote (y -0,17 nel sistema del pattino)
    const SKATE_K = 1.25;
    // (+4,5 cm: coscia, stinco e pattino del rig sono più lunghi dell'altezza dell'anca, le ruote finivano sotto il
    // pavimento)
    const SKATE_LIFT = 0.17 * (SKATE_K - 1) + 0.045;
    const BOOT_TOP = -0.37 + SKATE_LIFT + 0.079 * SKATE_K;        // bordo dello scarpone nel sistema del ginocchio

    // ---------------------------------------------------------------- maglia: geometria con pelle
    const FIT = { s: 0.53, oy: 0.205, sz: 1.0 };
    const GOALIE_BULK = { x: 1.17, z: 1.3, hem: 1.12 }, GOALIE_ELBOW_DROP = 0.26;
    const jerseyGeo = {};
    // rig in posa di riposo (rotazioni a zero, braccia giù): shoulderX, shoulderY, elbowY, wristY, armpitY
    // tucked: variante con la maglia dentro i pantaloncini
    // bulk (portiere): { x, z, hem } taglio largo sopra pettorina e parabraccia, applicato alla fine
    function jerseyGeometry(lod, rig, tucked, bulk) {
        lod = lod === 'lo' ? 'lo' : 'hi';
        const gk = lod + (tucked ? '|in' : '') + (bulk ? '|g' : '') + (rig.ref ? '|r' : '');
        if (jerseyGeo[gk]) return jerseyGeo[gk];
        const M = DATA.jersey, L = M.lods[lod];
        const wp = positions(M, L), I = decode(L.index, Uint16Array), V = wp.length / 3;
        let xmin = 1e9, xmax = -1e9, ymin = 1e9, ymax = -1e9;
        for (let i = 0; i < V; i++) { xmin = Math.min(xmin, wp[i * 3]); xmax = Math.max(xmax, wp[i * 3]); ymin = Math.min(ymin, wp[i * 3 + 1]); ymax = Math.max(ymax, wp[i * 3 + 1]); }
        // posizioni nel sistema del busto
        const P0 = new Float32Array(V * 3);
        for (let i = 0; i < V; i++) { P0[i * 3] = wp[i * 3] * FIT.s; P0[i * 3 + 1] = wp[i * 3 + 1] * FIT.s + FIT.oy; P0[i * 3 + 2] = wp[i * 3 + 2] * FIT.s * FIT.sz; }
        // maniche: dove toccano il busto la superficie è fusa, quindi niente separazione per connettività.
        // Per ogni quota l'asse della manica si ricava dal bordo esterno (raggio noto).
        const Y_ARM = rig.armpitY, BIN = 0.01, axis = {};
        [-1, 1].forEach(sd => {
            let cy = 1e9;
            // fondo della manica: punti ben fuori dal busto
            for (let i = 0; i < V; i++) if (sd * P0[i * 3] > 0.3) cy = Math.min(cy, P0[i * 3 + 1]);
            const nb = Math.ceil((Y_ARM + 0.1 - cy) / BIN) + 1, xo = new Float32Array(nb).fill(-1);
            for (let i = 0; i < V; i++) { const x = sd * P0[i * 3], y = P0[i * 3 + 1]; if (x > 0 && y >= cy && y < Y_ARM + 0.1) { const k = ((y - cy) / BIN) | 0; xo[k] = Math.max(xo[k], x); } }
            for (let k = 1; k < nb; k++) if (xo[k] < 0) xo[k] = xo[k - 1];
            const zl = new Float32Array(nb).fill(1e9), zh = new Float32Array(nb).fill(-1e9);
            for (let i = 0; i < V; i++) { const x = sd * P0[i * 3], y = P0[i * 3 + 1]; if (x > 0 && y >= cy && y < Y_ARM + 0.1) { const k = ((y - cy) / BIN) | 0; if (x > xo[k] - 0.05) { zl[k] = Math.min(zl[k], P0[i * 3 + 2]); zh[k] = Math.max(zh[k], P0[i * 3 + 2]); } } }
            for (let k = 1; k < nb; k++) if (zl[k] > zh[k]) { zl[k] = zl[k - 1]; zh[k] = zh[k - 1]; }
            // fette di 1 cm con pochi vertici (modello ridotto): asse levigato su più fette, poi interpolato
            const xm = new Float32Array(nb), xs = new Float32Array(nb), zm = new Float32Array(nb);
            for (let k = 0; k < nb; k++) { let m = -1; for (let j = Math.max(0, k - 2); j <= Math.min(nb - 1, k + 2); j++) m = Math.max(m, xo[j]); xm[k] = m; }
            for (let k = 0; k < nb; k++) {
                let a = 0, b = 0, n = 0;
                for (let j = Math.max(0, k - 4); j <= Math.min(nb - 1, k + 4); j++) { a += xm[j]; b += (zl[j] + zh[j]) / 2; n++; }
                xs[k] = a / n; zm[k] = b / n;
            }
            axis[sd] = { cy, nb, xs, zm };
        });
        const axisAt = (A, y) => {
            const f = Math.min(A.nb - 1, Math.max(0, (y - A.cy) / BIN - 0.5)), k = Math.min(A.nb - 2, f | 0), t = f - k;
            return [A.xs[k] + (A.xs[k + 1] - A.xs[k]) * t, A.zm[k] + (A.zm[k + 1] - A.zm[k]) * t];
        };
        // due versioni di ogni vertice: "busto" (com'è) e "manica" (accorciata fino al polso del rig, stretta per
        // entrare nel polsino del guanto, asse portato sull'osso del braccio). Sopra l'ascella i pesi sono un campo
        // continuo condiviso (giro spalla senza strappi); sotto, ogni triangolo va per intero alla manica o al busto.
        const CUT = Y_ARM - 0.02, GK_TOP = Y_ARM + 0.1;      // (portiere: sopra GK_TOP solo la calotta della spalla)
        // portiere (bulk): busto rigido, niente pesi sulle braccia (le maniche sono pezzi a parte, index.html)
        // arbitri (braccia alzate di lato nei gesti): la calotta della spalla segue quasi tutta il braccio e il passaggio
        // busto-manica è stretto, all'ascella; altrimenti la stoffa sotto il braccio alzato si allunga come una tenda
        const RW = [0.95, 0.13, 0.26, 0.08, 0.04, 0.001];
        const shoulderW = (x, y) => bulk ? 0 : rig.ref ? RW[0] * ss(RW[1], RW[2], Math.abs(x)) * ss(Y_ARM - RW[3], Y_ARM + RW[4], y)
            : 0.7 * ss(0.15, 0.3, Math.abs(x)) * ss(Y_ARM - 0.12, Y_ARM + 0.06, y);
        const sleeveBlend = rig.ref ? RW[5] : 0.12;
        const Pt = new Float32Array(P0), Ps = new Float32Array(V * 3), SIv = new Uint16Array(V * 4), SWt = new Float32Array(V * 4), SWs = new Float32Array(V * 4);
        const dist = new Float32Array(V), Rv = new Float32Array(V), inner = new Float32Array(V), CX = new Float32Array(V), CZ = new Float32Array(V);
        for (let i = 0; i < V; i++) {
            const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2];
            const sd = x < 0 ? -1 : 1, A = axis[sd], Lb = sd < 0 ? 1 : 3;
            const u = Math.max(0, (Y_ARM - y) / (Y_ARM - A.cy));
            const R = 0.074 + 0.016 * Math.max(0, 1 - u);
            const [axo, azm] = axisAt(A, y), cx = sd * (axo - R), cz = azm;
            dist[i] = Math.hypot(x - cx, z - cz); Rv[i] = R; inner[i] = (Math.abs(cx) - Math.abs(x)) / R; CX[i] = cx; CZ[i] = cz;
            const ny = y > Y_ARM ? y : Y_ARM - u * (Y_ARM - rig.wristY);
            // (arbitri: mano nuda, l'avambraccio resta pieno fino al polsino)
            const bl = ss(0.0, 0.12, u), kf = rig.ref ? 1 : 1 - 0.16 * ss(rig.elbowY - 0.02, rig.elbowY - 0.07, ny);
            const sh = ss(0.1, 0.6, u);
            const ox = sh * (sd * rig.shoulderX - cx), oz = sh * (0 - cz);
            const sy = y + bl * (ny - y);
            Ps[i * 3] = x + bl * (cx + (x - cx) * kf - x) + ox; Ps[i * 3 + 1] = sy; Ps[i * 3 + 2] = z + bl * (cz + (z - cz) * kf - z) + oz;
            const sw = shoulderW(x, y);
            SIv.set([0, Lb, Lb + 1, 5], i * 4);
            const hip = 0.85 * ss(0.02, -0.26, y);                  // l'orlo segue il bacino
            SWt.set([(1 - sw) * (1 - hip), sw, 0, (1 - sw) * hip], i * 4);
            const a = sw + (1 - sw) * ss(CUT, CUT - sleeveBlend, y);
            const e = ss(rig.elbowY + 0.07, rig.elbowY - 0.07, sy);
            SWs.set([1 - a, a * (1 - e), a * e, 0], i * 4);
        }
        // fianco del busto sotto la manica. Nel modello sotto l'ascella il busto passa direttamente nella manica:
        // tolta la manica resterebbe una fessura. Il piano del fianco si misura dove la manica è di sicuro attaccata
        // al busto (appena sotto l'ascella: mediana della parete in comune) e scende dritto, allargato come l'orlo.
        // - parete interna della manica oltre quel piano: è stoffa della manica staccata dal busto (va con la manica);
        // - versione "busto" dei vertici della manica: schiacciata sul piano (la parete esterna 6 mm più dentro, così
        //   i pezzi schiacciati non si sovrappongono alla pari); i triangoli della manica sotto l'ascella sono emessi
        //   anche così, come pannello del fianco che chiude la fessura
        const sidePlane = {}, free = new Uint8Array(V), zone = new Float32Array(V);
        [-1, 1].forEach(sd => {
            const l = [];
            for (let i = 0; i < V; i++) {
                const y = P0[i * 3 + 1];
                if ((P0[i * 3] < 0 ? -1 : 1) === sd && inner[i] >= 0.62 && dist[i] < Rv[i] + 0.03 && y > CUT - 0.15 && y < CUT - 0.05) l.push(Math.abs(P0[i * 3]));
            }
            l.sort((a, b) => a - b);
            sidePlane[sd] = l.length ? l[l.length >> 1] : 0.25;
        });
        const sideAt = sd => sidePlane[sd];
        for (let i = 0; i < V; i++) {
            const x = P0[i * 3], y = P0[i * 3 + 1], sd = x < 0 ? -1 : 1;
            if (dist[i] > Rv[i] + 0.04 || y > CUT - 0.03) continue;
            const fx = sideAt(sd);
            if (inner[i] >= 0.62 && Math.abs(x) > fx + 0.012 && y < CUT - 0.05) free[i] = 1;
            const th = Math.abs(Math.atan2(P0[i * 3 + 2] - CZ[i], sd * (x - CX[i])));       // 0 verso l'esterno
            const target = fx + 0.004 - 0.006 * (1 - ss(0.4 * Math.PI, 0.55 * Math.PI, th));
            zone[i] = ss(CUT - 0.03, CUT - 0.08, y);
            if (Math.abs(x) > target) Pt[i * 3] = x + zone[i] * (sd * target - x);
        }
        // maglia dentro i pantaloncini (vita a y 0,05 nel sistema del busto): sotto TUCK_Y la stoffa si accorcia
        // e si stringe fino a finire dentro la vita, sopra fa un piccolo sbuffo; quella parte segue il bacino
        const TUCK_Y = 0.13, HEM_IN = -0.05;
        const tuckY = y => y < TUCK_Y ? TUCK_Y - (TUCK_Y - y) / (TUCK_Y + 0.3) * (TUCK_Y - HEM_IN) : y;
        const tuckPoint = (x0, y, z0) => {
            const ny = tuckY(y);
            const puff = 1 + 0.05 * ss(0.24, 0.14, ny) * ss(0.05, 0.12, ny);
            let x = x0 * puff, z = z0 * puff;
            // dentro la vita: ellisse 2 cm più stretta della vita dei pantaloncini (index.html, modelShortsGeometry)
            const e = ss(0.1, 0.04, ny);
            if (e > 0) {
                const an = Math.atan2(z, x), rz = z < 0 ? 0.146 : 0.140;
                x += (Math.cos(an) * 0.186 - x) * e; z += (Math.sin(an) * rz - z) * e;
            }
            return [x, ny, z];
        };
        const normalsOf = Parr => {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(Parr, 3));
            g.setIndex(new THREE.BufferAttribute(I, 1));
            g.computeVertexNormals();
            return g.attributes.normal.array;
        };
        if (!tucked) {
            // versione "busto" più ampia in basso: l'orlo copre la vita dei pantaloncini e le loro pieghe
            for (let i = 0; i < V; i++) {
                const t = Math.min(1, Math.max(0, -Pt[i * 3 + 1] / 0.28));
                Pt[i * 3] *= 1 + 0.12 * t * t; Pt[i * 3 + 2] *= 1 + 0.08 * t * t;
            }
        } else {
            // maglia dentro i pantaloncini (tuckPoint, sopra)
            for (let i = 0; i < V; i++) {
                const [x, ny, z] = tuckPoint(Pt[i * 3], Pt[i * 3 + 1], Pt[i * 3 + 2]);
                Pt[i * 3] = x; Pt[i * 3 + 2] = z; Pt[i * 3 + 1] = ny;
                const hip = ss(0.17, 0.06, ny), sw = SWt[i * 4 + 1];
                SWt[i * 4] = (1 - sw) * (1 - hip); SWt[i * 4 + 3] = (1 - sw) * hip;
            }
        }
        const Nt = normalsOf(Pt), Ns = normalsOf(Ps);
        for (let i = 0; i < V; i++) if (zone[i] > 0) {                // pannello del fianco: normale verso l'esterno
            const sd = P0[i * 3] < 0 ? -1 : 1, k = zone[i];
            const nx = Nt[i * 3] + k * (sd - Nt[i * 3]), ny = Nt[i * 3 + 1] * (1 - k), nz = Nt[i * 3 + 2] * (1 - k), l = Math.hypot(nx, ny, nz) || 1;
            Nt[i * 3] = nx / l; Nt[i * 3 + 1] = ny / l; Nt[i * 3 + 2] = nz / l;
        }
        // triangoli separati davanti/dietro, UV proiettate dalle posizioni ORIGINALI (la grafica non si deforma)
        const GX = 24, GY = 32, zlo = new Float32Array(GX * GY).fill(1e9), zhi = new Float32Array(GX * GY).fill(-1e9);
        const cell = (x, y) => Math.min(GX - 1, ((x - xmin) / (xmax - xmin) * GX) | 0) + Math.min(GY - 1, ((y - ymin) / (ymax - ymin) * GY) | 0) * GX;
        for (let i = 0; i < V; i++) { const c = cell(wp[i * 3], wp[i * 3 + 1]); zlo[c] = Math.min(zlo[c], wp[i * 3 + 2]); zhi[c] = Math.max(zhi[c], wp[i * 3 + 2]); }
        const T = I.length / 3;
        // due gruppi: 0 busto (atlante), 1 maniche (tinta unita)
        const bucket = () => ({ P: [], N: [], U: [], SI: [], SW: [] }), out = [bucket(), bucket()];
        const emit = (t, Pv, Nv, Wv, uvOf, g = 0) => {
            const o = out[g];
            for (let k = 0; k < 3; k++) {
                const v = I[t * 3 + k];
                o.P.push(Pv[v * 3], Pv[v * 3 + 1], Pv[v * 3 + 2]); o.N.push(Nv[v * 3], Nv[v * 3 + 1], Nv[v * 3 + 2]);
                o.SI.push(SIv[v * 4], SIv[v * 4 + 1], SIv[v * 4 + 2], SIv[v * 4 + 3]); o.SW.push(Wv[v * 4], Wv[v * 4 + 1], Wv[v * 4 + 2], Wv[v * 4 + 3]);
                o.U.push(...uvOf(v));
            }
        };
        for (let t = 0; t < T; t++) {
            const v0 = I[t * 3], v1 = I[t * 3 + 1], v2 = I[t * 3 + 2];
            const c = cell((wp[v0 * 3] + wp[v1 * 3] + wp[v2 * 3]) / 3, (wp[v0 * 3 + 1] + wp[v1 * 3 + 1] + wp[v2 * 3 + 1]) / 3);
            // davanti o dietro: dalla normale del triangolo (originale), dalla griglia dove è ambigua (spalle, fianchi)
            const ax = wp[v1 * 3] - wp[v0 * 3], ay = wp[v1 * 3 + 1] - wp[v0 * 3 + 1], az = wp[v1 * 3 + 2] - wp[v0 * 3 + 2];
            const bx = wp[v2 * 3] - wp[v0 * 3], by = wp[v2 * 3 + 1] - wp[v0 * 3 + 1], bz = wp[v2 * 3 + 2] - wp[v0 * 3 + 2];
            const fnz = (ax * by - ay * bx) / (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) || 1);
            const front = Math.abs(fnz) > 0.35 ? fnz < 0 : (wp[v0 * 3 + 2] + wp[v1 * 3 + 2] + wp[v2 * 3 + 2]) / 3 < (zlo[c] + zhi[c]) / 2;
            const yc = (P0[v0 * 3 + 1] + P0[v1 * 3 + 1] + P0[v2 * 3 + 1]) / 3;
            const dc = (dist[v0] + dist[v1] + dist[v2]) / 3, Rc = (Rv[v0] + Rv[v1] + Rv[v2]) / 3;
            const inn = (inner[v0] + inner[v1] + inner[v2]) / 3;
            // manica: vicino all'asse, esclusa solo la parete interna fusa con il fianco del busto
            // (niente sotto il fondo della manica: lì c'è solo l'orlo del busto)
            const sd = P0[v0 * 3] + P0[v1 * 3] + P0[v2 * 3] < 0 ? -1 : 1, cyS = axis[sd].cy;
            const isSleeve = dc < Rc + 0.025 && yc > cyS - 0.02 && (inn < 0.62 || free[v0] + free[v1] + free[v2] >= 2) && (yc < CUT || dc < Rc - 0.02);
            const uvOrig = v => { const xn = (wp[v * 3] - xmin) / (xmax - xmin), yn = (wp[v * 3 + 1] - ymin) / (ymax - ymin); return [front ? 0.5 * (1 - xn) : 0.5 + 0.5 * xn, yn]; };
            if (bulk) {
                // portiere: della manica del modello restano solo la calotta della spalla (tinta della manica, ferma
                // sul busto) e il pannello del fianco qui sotto; il resto lo fanno le maniche imbottite
                if (isSleeve && yc >= GK_TOP) emit(t, Pt, Nt, SWt, uvOrig, 1);
                else if (!isSleeve && !(zone[v0] > 0.3 && zone[v1] > 0.3 && zone[v2] > 0.3) && !(dc < Rc + 0.03 && yc < GK_TOP) && !(yc < GK_TOP + 0.04 && Math.abs(P0[v0 * 3] + P0[v1 * 3] + P0[v2 * 3]) / 3 > sideAt(sd) + 0.02)) emit(t, Pt, Nt, SWt, uvOrig);
            } else if (rig.ref) {
                // arbitri: come il portiere, il fianco fuso con la manica lascia il posto a un pannello liscio (sotto)
                if (isSleeve) emit(t, Ps, Ns, SWs, uvOrig, 1);
                else if (!(zone[v0] > 0.3 && zone[v1] > 0.3 && zone[v2] > 0.3)) emit(t, Pt, Nt, SWt, uvOrig);
            } else if (isSleeve) emit(t, Ps, Ns, SWs, uvOrig, 1); else emit(t, Pt, Nt, SWt, uvOrig);
            if (isSleeve && yc < CUT - 0.03 && !bulk && !rig.ref) {
                // pannello del fianco: colore del bordo del busto nella foto (davanti o dietro), alla stessa quota
                // (fascia dentro il bordo, più interna verso il centro del pannello: niente righe né manica della foto)
                const fr = (P0[v0 * 3 + 2] + P0[v1 * 3 + 2] + P0[v2 * 3 + 2]) / 3 < (CZ[v0] + CZ[v1] + CZ[v2]) / 3;
                emit(t, Pt, Nt, SWt, bulk ? v => [0.515, (wp[v * 3 + 1] - ymin) / (ymax - ymin)] : v => {
                    // (portiere, braccia aperte: il fianco si vede, tinta unita del retro)
                    const w = Math.min(1, Math.abs(P0[v * 3 + 2] - CZ[v]) / Rv[v]);
                    const xn = (sd * sideAt(sd) * (0.72 + 0.16 * w) / FIT.s - xmin) / (xmax - xmin);
                    return [fr ? 0.5 * (1 - xn) : 0.5 + 0.5 * xn, (wp[v * 3 + 1] - ymin) / (ymax - ymin)];
                });
            }
        }
        if (bulk || rig.ref) {
            // portiere, braccia aperte: il fianco sotto l'ascella si vede. Al posto dei pezzi fusi manica/busto del
            // modello un pannello liscio sul piano del fianco, tinta del retro, pesi del busto (l'orlo col bacino)
            // (arbitri: dall'ascella; maglia dentro i pantaloni, il pannello rientra nella vita come il busto)
            const NY = 18, NZ = 6, y0 = rig.ref ? CUT - 0.01 : GK_TOP + 0.01, y1 = -0.29, o = out[0];
            [-1, 1].forEach(sd => {
                const A = axis[sd], fx = sideAt(sd) + 0.001, grid = [];
                for (let j = 0; j <= NY; j++) {
                    const y = y0 + (y1 - y0) * j / NY, cz = axisAt(A, Math.max(A.cy, y))[1];
                    const w = 0.074 + 0.016 + 0.035, t = Math.min(1, Math.max(0, -y / 0.28)), hip = 0.85 * ss(0.02, -0.26, y);
                    const row = [];
                    for (let k = 0; k <= NZ; k++) {
                        const z = cz - w + 2 * w * k / NZ;
                        if (rig.ref && tucked) row.push({ p: tuckPoint(sd * fx, y, z), hip: ss(0.17, 0.06, tuckY(y)), v: (y - FIT.oy) / FIT.s });
                        else row.push({ p: [sd * fx * (1 + 0.12 * t * t), y, z * (1 + 0.08 * t * t)], hip, v: (y - FIT.oy) / FIT.s });
                    }
                    grid.push(row);
                }
                const put = q => {
                    o.P.push(...q.p); o.N.push(sd, 0, 0); o.SI.push(0, 0, 0, 5); o.SW.push(1 - q.hip, 0, 0, q.hip);
                    o.U.push(0.515, (q.v - ymin) / (ymax - ymin));
                };
                for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) {
                    const a = grid[j][k], b = grid[j + 1][k], c = grid[j][k + 1], d = grid[j + 1][k + 1];
                    // davanti verso l'esterno (normale ±X): l'ordine dipende dal lato
                    if (sd < 0) { put(a); put(b); put(c); put(c); put(b); put(d); }
                    else { put(a); put(c); put(b); put(c); put(d); put(b); }
                }
            });
        }
        const geo = new THREE.BufferGeometry();
        const cat = k => out[0][k].concat(out[1][k]);
        const PP = cat('P'), NN = cat('N');
        if (bulk) {
            // tutto più largo e profondo (anche le maniche: parabraccia sotto), orlo più lungo; le normali seguono
            for (let i = 0; i < PP.length; i += 3) {
                PP[i] *= bulk.x; PP[i + 2] *= bulk.z;
                if (PP[i + 1] < 0) PP[i + 1] *= bulk.hem;
                const nx = NN[i] / bulk.x, ny = NN[i + 1], nz = NN[i + 2] / bulk.z, l = Math.hypot(nx, ny, nz) || 1;
                NN[i] = nx / l; NN[i + 1] = ny / l; NN[i + 2] = nz / l;
            }
        }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(cat('U'), 2));
        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(cat('SI'), 4));
        geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(cat('SW'), 4));
        const n0 = out[0].P.length / 3, n1 = out[1].P.length / 3;
        geo.addGroup(0, n0, 0); geo.addGroup(n0, n1, 1);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        return (jerseyGeo[gk] = geo);
    }

    // ---------------------------------------------------------------- maglia: atlante della divisa
    // metà sinistra = foto della maglia (davanti), metà destra = foto specchiata (retro: maniche uguali, busto con
    // stemma e numero del davanti coperti dal colore di fondo). Condiviso da tutti i giocatori della divisa.
    const atlases = {};
    // refBack (arbitri): il retro è la foto del davanti specchiata e ripulita da scritte e loghi (righe intatte)
    function kitAtlas(src, fb, lowQ, refBack) {
        const key = src + '|' + (lowQ ? 'lo' : 'hi') + (refBack ? '|ref' : '');
        if (atlases[key]) return atlases[key];
        const AW = lowQ ? 1024 : 2048, AH = lowQ ? 640 : 1280, half = AW / 2;
        const at = document.createElement('canvas'); at.width = AW; at.height = AH;
        const ctx = at.getContext('2d');
        ctx.fillStyle = D.rgbCss(fb.base); ctx.fillRect(0, 0, AW, AH);
        const tex = new THREE.CanvasTexture(at);
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        const A = { tex, AW, AH, ready: false, listeners: [], back: null, base: fb.base, accent: fb.accent, accent2: fb.accent2, sleeveColor: fb.base };
        atlases[key] = A;
        D.analyzeJerseyImage(src).then(info => {
            if (!info || !info.ok) return;
            const img = info.img, W = img.naturalWidth, H = img.naturalHeight;
            const c0 = document.createElement('canvas'); c0.width = W; c0.height = H;
            const x0c = c0.getContext('2d', { willReadFrequently: true }); x0c.drawImage(img, 0, 0);
            const d = x0c.getImageData(0, 0, W, H).data;
            let bx0 = W, bx1 = 0, by0 = H, by1 = 0;
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 100) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
            if (bx1 < bx0) return;
            const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, dl = 6 * AW / 2048;
            // retro: un colore unico, il più frequente del busto (poi nome e numero del giocatore)
            const cr = info.crop, cw = cr.x1 - cr.x0, ch = cr.y1 - cr.y0;
            const toA = (x, y) => [half + (W - 1 - x - bx0) / bw * half, (y - by0) / bh * AH];
            const [ax1, ay0] = toA(cr.x0 + cw * 0.1, cr.y0 + ch * 0.13), [ax0, ay1] = toA(cr.x1 - cw * 0.1, cr.y0 + ch * 0.47);
            const hist = {};
            for (let y = cr.y0 | 0; y < cr.y1; y += 2) for (let x = cr.x0 | 0; x < cr.x1; x += 2) {
                const i = (y * W + x) * 4; if (d[i + 3] < 200) continue;
                const k = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4);
                const h = hist[k] || (hist[k] = [0, 0, 0, 0]); h[0]++; h[1] += d[i]; h[2] += d[i + 1]; h[3] += d[i + 2];
            }
            const top = Object.values(hist).sort((a, b) => b[0] - a[0])[0];
            const baseC = top ? [top[1] / top[0], top[2] / top[0], top[3] / top[0]] : info.base;
            const s = AH / 1280;
            // sotto la foto il colore di fondo del busto (non la media della foto: dove la spalla cade appena fuori
            // dalla sagoma si vedrebbe una tinta sporca); bordi un po' dilatati: niente aloni sulle cuciture
            ctx.fillStyle = D.rgbCss(baseC); ctx.fillRect(0, 0, AW, AH);
            for (const [dx, dy] of [[-dl, 0], [dl, 0], [0, -dl], [0, dl], [0, 0]]) ctx.drawImage(img, bx0, by0, bw, bh, dx, dy, half, AH);
            if (refBack) {
                const clean = cleanedBack(img, bx0, by0, bw, bh);
                ctx.save(); ctx.translate(AW, 0); ctx.scale(-1, 1);
                for (const [dx, dy] of [[-dl, 0], [dl, 0], [0, -dl], [0, dl], [0, 0]]) ctx.drawImage(clean, dx, dy, half, AH);
                ctx.restore();
            }
            tex.needsUpdate = true;
            // maniche: tinta unita, il colore più frequente della manica nella foto (niente tagli fra davanti e retro)
            A.sleeveColor = baseC;
            if (info.sleeve && info.sleeve.getContext) {
                const sc = info.sleeve, sd = sc.getContext('2d').getImageData(0, 0, sc.width, sc.height).data, sh = {};
                let nAll = 0, nBase = 0;
                for (let i = 0; i < sd.length; i += 8) {
                    // solo la parte centrale della striscia: il bordo può uscire dalla manica, sullo sfondo
                    const col = ((i >> 2) % sc.width) / sc.width;
                    if (sd[i + 3] < 200 || col < 0.15 || col > 0.6) continue;
                    nAll++; if (D.rgbDist([sd[i], sd[i + 1], sd[i + 2]], baseC) < 60) nBase++;
                    const k = (sd[i] >> 4) + ',' + (sd[i + 1] >> 4) + ',' + (sd[i + 2] >> 4);
                    const h = sh[k] || (sh[k] = [0, 0, 0, 0]); h[0]++; h[1] += sd[i]; h[2] += sd[i + 1]; h[3] += sd[i + 2];
                }
                const st = Object.values(sh).sort((a, b) => b[0] - a[0])[0];
                if (st && st[0] > 20) A.sleeveColor = [st[1] / st[0], st[2] / st[0], st[3] / st[0]];
                // quasi uguale al busto, o manica in buona parte del colore del busto (ombre e bande sparpagliano la
                // moda su tinte miste): lo stesso del busto
                if (D.rgbDist(A.sleeveColor, baseC) < 60 || nBase > nAll * 0.3) A.sleeveColor = baseC;
            }
            // riquadro di nome e numero (pixel dell'atlante): centrato sul busto, dal nome al fondo del numero
            const cx = (ax0 + ax1) / 2, ny = (cr.y0 + ch * 0.19 - by0) / bh * AH, my = (cr.y0 + ch * 0.4 - by0) / bh * AH;
            const bwid = (ax1 - ax0) * 1.1;
            A.back = { x0: cx - bwid / 2, x1: cx + bwid / 2, y0: ny - 70 * s, y1: my + 230 * s, cx, ny, my, s };
            A.base = baseC; A.accent = info.accent; A.accent2 = info.accent2;
            A.ready = true;
            A.listeners.splice(0).forEach(f => f(A));
        });
        return A;
    }
    function whenReady(A, f) { if (A.ready) f(A); else A.listeners.push(f); }
    // retro dell'arbitro: ogni pixel prende il colore più frequente della sua colonna in una finestra verticale
    // (righe verticali intatte, scritte e loghi, più bassi della finestra, spariscono); colori ridotti alla tavolozza
    // della maglia. Su una copia piccola della foto, poi ingrandita.
    function cleanedBack(img, x0, y0, w, h) {
        const CW = 200, CH = Math.round(CW * h / w);
        const c = document.createElement('canvas'); c.width = CW; c.height = CH;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, x0, y0, w, h, 0, 0, CW, CH);
        const id = x.getImageData(0, 0, CW, CH), d = id.data, N = CW * CH;
        // tavolozza: i colori più frequenti (4 bit per canale), fino a 6
        const hist = {};
        for (let i = 0; i < N; i++) {
            if (d[i * 4 + 3] < 200) continue;
            const k = (d[i * 4] >> 4) << 8 | (d[i * 4 + 1] >> 4) << 4 | (d[i * 4 + 2] >> 4);
            const e = hist[k] || (hist[k] = [0, 0, 0, 0]); e[0]++; e[1] += d[i * 4]; e[2] += d[i * 4 + 1]; e[3] += d[i * 4 + 2];
        }
        const pal = [];
        Object.values(hist).sort((a, b) => b[0] - a[0]).forEach(e => {
            const c3 = [e[1] / e[0], e[2] / e[0], e[3] / e[0]];
            if (pal.length < 6 && e[0] > N * 0.004 && pal.every(p => D.rgbDist(p, c3) > 70)) pal.push(c3);
        });
        if (!pal.length) return c;
        const K = pal.length, idx = new Int8Array(N).fill(-1);
        for (let i = 0; i < N; i++) {
            if (d[i * 4 + 3] < 200) continue;
            let best = 0, bd = 1e9;
            for (let k = 0; k < K; k++) { const q = D.rgbDist(pal[k], [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); if (q < bd) { bd = q; best = k; } }
            idx[i] = best;
        }
        const WIN = Math.round(CH * 0.12), cnt = new Int32Array(K);
        for (let cx = 0; cx < CW; cx++) {
            cnt.fill(0);
            const at = y => idx[y * CW + cx];
            for (let y = 0; y < Math.min(CH, WIN); y++) if (at(y) >= 0) cnt[at(y)]++;
            for (let y = 0; y < CH; y++) {
                const yi = y + WIN, yo = y - WIN - 1;
                if (yi < CH && at(yi) >= 0) cnt[at(yi)]++;
                if (yo >= 0 && at(yo) >= 0) cnt[at(yo)]--;
                const i = y * CW + cx;
                if (idx[i] < 0) continue;
                let m = 0; for (let k = 1; k < K; k++) if (cnt[k] > cnt[m]) m = k;
                d[i * 4] = pal[m][0]; d[i * 4 + 1] = pal[m][1]; d[i * 4 + 2] = pal[m][2];
            }
        }
        x.putImageData(id, 0, 0);
        return c;
    }

    // materiale della maglia di un giocatore: atlante della divisa + nome e numero sovrapposti nello shader
    const jerseyMats = {};
    function jerseyMaterial(src, fb, num, name, lowQ, ref) {
        const key = src + '|' + num + '|' + name + '|' + (lowQ ? 'lo' : 'hi') + (ref ? '|ref' : '');
        if (jerseyMats[key]) return jerseyMats[key];
        const A = kitAtlas(src, fb, lowQ, !!ref);
        const OW = lowQ ? 256 : 512;
        const oc = document.createElement('canvas'); oc.width = OW; oc.height = OW;
        const otex = new THREE.CanvasTexture(oc);
        otex.colorSpace = THREE.SRGBColorSpace; otex.anisotropy = 4;
        const rect = new THREE.Vector4(0, 0, 0, 0);
        const m = new THREE.MeshStandardMaterial({ map: A.tex, normalMap: lowQ ? null : D.getJerseyMeshNormal(), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.74 });
        // arbitri: la foto vista di fronte si stira sui fianchi e sulla calotta delle spalle. Sui fianchi una fascia
        // del retro pulito (righe, sprone e fondo) ripetuta a specchio lungo la profondità; sulle spalle la grafica
        // della manica, con le righe che passano sopra la spalla
        const RU = ref ? Object.assign(refUniforms(ref), { uRefSleeve: { value: ref.sleeveTex }, uRefArmpit: { value: ref.armpitY } }) : null;
        if (ref) m.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, RU);
            sh.vertexShader = 'varying vec3 vRefP, vRefN;\nvarying float vRefArm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefP = position; vRefN = normal; vRefArm = skinWeight.y + skinWeight.z;');
            sh.fragmentShader = 'varying vec3 vRefP, vRefN;\nvarying float vRefArm;\nuniform sampler2D uRefSleeve;\nuniform float uRefArmpit;\n' + REF_GLSL + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `
                vec3 rn = normalize(vRefN);
                vec4 tc = texture2D(map, vMapUv);
                float fl = smoothstep(0.45, 0.8, abs(rn.x));
                if (fl > 0.0) {
                    float pp = abs(fract(vRefP.z / 0.2) * 2.0 - 1.0);
                    float xn = 0.7 - 0.15 * pp;
                    if (vRefP.x < 0.0) xn = 1.0 - xn;
                    tc = mix(tc, texture2D(map, vec2(0.5 + 0.5 * xn, vMapUv.y)), fl);
                }
                // dove la stoffa segue il braccio (peso dell'omero) è manica: confine continuo con le maniche vere
                float sw = smoothstep(0.6, 0.85, vRefArm);
                if (sw > 0.0) {
                    float cap = 0.0;
                    tc = mix(tc, texture2D(uRefSleeve, refSleeveUv(vRefP, cap)), sw);
                }
                diffuseColor *= tc;`);
        };
        else m.onBeforeCompile = sh => {
            sh.uniforms.uNum = { value: otex };
            sh.uniforms.uNumRect = { value: rect };
            sh.fragmentShader = 'uniform sampler2D uNum;\nuniform vec4 uNumRect;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                vec2 nq = (vMapUv - uNumRect.xy) / max(uNumRect.zw - uNumRect.xy, vec2(1e-5));
                if (nq.x >= 0.0 && nq.x <= 1.0 && nq.y >= 0.0 && nq.y <= 1.0) {
                    vec4 nc = texture2D(uNum, nq);
                    diffuseColor.rgb = mix(diffuseColor.rgb, nc.rgb, nc.a);
                }`);
        };
        m.customProgramCacheKey = () => ref ? 'hilRefJersey' : 'hilJerseyNum';
        jerseyMats[key] = [m, ref ? refSleeveMaterial(ref, lowQ) : sleeveMaterial(src, fb, lowQ)];
        if (num !== '' && num != null) whenReady(A, () => {
            const b = A.back, x = oc.getContext('2d');
            const sx = OW / (b.x1 - b.x0), sy = OW / (b.y1 - b.y0);
            x.clearRect(0, 0, OW, OW);
            x.save(); x.scale(sx, sy); x.translate(-b.x0, -b.y0);
            const base = A.base;
            const fill = D.rgbDist(A.accent, base) > 90 ? A.accent : (D.rgbLum(base) > 140 ? [18, 22, 34] : [255, 255, 255]);
            const outline = D.rgbLum(fill) < 110 ? (D.rgbDist(A.accent2, fill) > 90 && D.rgbLum(A.accent2) > 150 ? A.accent2 : [255, 255, 255]) : [18, 22, 34];
            x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
            x.strokeStyle = D.rgbCss(outline); x.fillStyle = D.rgbCss(fill);
            const label = String(name || '').toUpperCase();
            if (label) {
                x.font = `900 ${86 * b.s}px "Arial Black", Impact, sans-serif`; x.lineWidth = 12 * b.s;
                const w = x.measureText(label).width, maxW = (b.x1 - b.x0) * 0.92;
                if (w > maxW) x.font = `900 ${86 * b.s * maxW / w}px "Arial Black", Impact, sans-serif`;
                x.strokeText(label, b.cx, b.ny); x.fillText(label, b.cx, b.ny);
            }
            x.font = `900 ${400 * b.s}px "Arial Black", Impact, sans-serif`; x.lineWidth = 22 * b.s;
            x.strokeText(String(num), b.cx, b.my); x.fillText(String(num), b.cx, b.my);
            x.restore();
            otex.needsUpdate = true;
            rect.set(b.x0 / A.AW, 1 - b.y1 / A.AH, b.x1 / A.AW, 1 - b.y0 / A.AH);
        });
        return jerseyMats[key];
    }
    // maniche in tinta unita (colore dalla foto appena analizzata), stessa trama del tessuto
    const sleeveMats = {};
    function sleeveMaterial(src, fb, lowQ) {
        const key = src + '|' + (lowQ ? 'lo' : 'hi');
        if (sleeveMats[key]) return sleeveMats[key];
        const c = fb.base, m = new THREE.MeshStandardMaterial({ normalMap: lowQ ? null : D.getJerseyMeshNormal(), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.74 });
        m.color.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
        whenReady(kitAtlas(src, fb, lowQ), A => { const s = A.sleeveColor; m.color.setRGB(s[0] / 255, s[1] / 255, s[2] / 255, THREE.SRGBColorSpace); });
        return (sleeveMats[key] = m);
    }
    // maniche dell'arbitro: la grafica della manica (righe lungo il braccio, fascia della federazione, polsino)
    // avvolta attorno al braccio. ref: { sleeveTex, shoulderX, shoulderY, wristY } (posa di legame, braccia giù):
    // u = angolo attorno all'asse del braccio (0 all'esterno), v = 1 in cima alla spalla, 0 al polso
    // coordinate della grafica della manica: u attorno al braccio (0.5 all'esterno, taglio all'interno), v 0 polso, 0.5 gomito, 1 spalla;
    // sulla calotta della spalla (asse indefinito) u segue la profondità: le righe passano sopra la spalla
    const REF_GLSL = `
        uniform float uRefSX, uRefTop, uRefElbow, uRefWrist, uRefPit;
        vec2 refSleeveUv(vec3 p, float cap) {
            // sopra il gomito l'asse rientra verso la spalla: in cima alla spalla l'angolo resta definito
            vec2 rq = vec2(abs(p.x) - uRefSX + 0.08 * smoothstep(uRefElbow, uRefElbow + 0.18, p.y), p.z);
            float u = mix(atan(rq.y, -rq.x) / 6.2831853, 0.5 - p.z / (6.2831853 * 0.085), cap);
            // v: 0 polso, 0.5 gomito, 0.75 ascella, 1 spalla (la fascia, v 0.6-0.71, sta sul braccio sotto l'ascella)
            float v = p.y < uRefElbow ? 0.5 * (p.y - uRefWrist) / (uRefElbow - uRefWrist)
                : p.y < uRefPit ? 0.5 + 0.25 * (p.y - uRefElbow) / (uRefPit - uRefElbow) : 0.75 + 0.25 * (p.y - uRefPit) / (uRefTop - uRefPit);
            return vec2(fract(u + 1.0), clamp(v, 0.0, 1.0));
        }`;
    const refUniforms = ref => ({ uRefSX: { value: ref.shoulderX }, uRefTop: { value: ref.shoulderY + 0.06 }, uRefElbow: { value: ref.elbowY }, uRefWrist: { value: ref.wristY }, uRefPit: { value: ref.armpitY - 0.02 } });
    function refSleeveMaterial(ref, lowQ) {
        const m = new THREE.MeshStandardMaterial({ map: ref.sleeveTex, normalMap: lowQ ? null : D.getJerseyMeshNormal(), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.74 });
        const U = refUniforms(ref);
        m.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, U);
            sh.vertexShader = 'varying vec3 vRefP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefP = position;');
            sh.fragmentShader = 'varying vec3 vRefP;\n' + REF_GLSL + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `
                diffuseColor *= texture2D(map, refSleeveUv(vRefP, 0.0));`);
        };
        m.customProgramCacheKey = () => 'hilRefSleeve';
        return m;
    }
    // maglia sul pattinatore in posa di riposo; restituisce { jersey, bones }. Il modello è un solido chiuso con lo
    // spessore del tessuto (parete esterna e interna): basta il lato davanti, dentro lo scollo si vede la parete interna
    function buildJersey(sk, opts) {
        const pivots = [sk.bodyPivot, sk.leftArmPivot, sk.leftElbowPivot, sk.rightArmPivot, sk.rightElbowPivot, sk.hipGroup];
        const SY = sk.leftArmPivot.position.y, drop = opts.goalie ? GOALIE_ELBOW_DROP : opts.referee ? REF_ELBOW_DROP : ELBOW_DROP;
        const bulk = opts.goalie ? GOALIE_BULK : null;
        // con il taglio largo la geometria si calcola sul rig "stretto" e poi si allarga (spalle comprese)
        // arbitri: niente guanto, la manica arriva al polso (avambraccio più lungo)
        const fore = opts.referee ? REF_FORE : 0.17;
        const rig = { shoulderY: SY, elbowY: SY - drop, wristY: SY - drop - fore, armpitY: 0.37, shoulderX: Math.abs(sk.leftArmPivot.position.x) / (bulk ? bulk.x : 1), ref: !!opts.referee };
        const geo = jerseyGeometry('hi', rig, !!opts.tucked, bulk);          // il livello ridotto lascia troppe schegge sulle maniche
        const bones = pivots.map(p => { const b = new THREE.Bone(); p.add(b); return b; });
        sk.mesh.updateMatrixWorld(true);
        const skeleton = new THREE.Skeleton(bones);
        const ref = opts.referee ? Object.assign({ shoulderX: rig.shoulderX, shoulderY: SY, elbowY: rig.elbowY, wristY: rig.wristY, armpitY: rig.armpitY }, opts.referee) : null;
        const jersey = new THREE.SkinnedMesh(geo, jerseyMaterial(opts.src, opts.fb, opts.num, opts.name, opts.lowQ, ref));
        jersey.frustumCulled = false;
        jersey.castShadow = true;
        // arbitri: cambio di divisa (tipo di gara) sulla stessa maglia
        if (ref) jersey.userData.setRefereeKit = (src, sleeveTex) => {
            jersey.material = jerseyMaterial(src, opts.fb, '', '', opts.lowQ, Object.assign({}, ref, { sleeveTex }));
        };
        sk.bodyPivot.add(jersey);
        sk.mesh.updateMatrixWorld(true);
        jersey.bind(skeleton, jersey.matrixWorld);
        return { jersey, bones };
    }

    // ---------------------------------------------------------------- guanti
    // geometria nel sistema del gomito: dita in basso (-Y), pollice in avanti (-Z), dorso verso l'esterno.
    // side +1 destro, -1 sinistro (specchiato). Origine al centro dell'apertura del polsino; userData.fist = pugno.
    const gloveGeo = {};
    function gloveGeometry(side, lod) {
        lod = lod === 'lo' ? 'lo' : 'hi';
        const gk = side + '|' + lod;
        if (gloveGeo[gk]) return gloveGeo[gk];
        const M = DATA.glove, Lg = M.lods[lod];
        const P = positions(M, Lg), n8 = decode(Lg.nrm, Int8Array), c8 = decode(Lg.col, Uint8Array);
        let xmin = 1e9, xmax = -1e9, ylo = 1e9, yhi = -1e9, zlo = 1e9, zhi = -1e9;
        for (let i = 0; i < P.length; i += 3) { xmin = Math.min(xmin, P[i]); xmax = Math.max(xmax, P[i]); }
        const lip = (xmax - xmin) * 0.04;
        for (let i = 0; i < P.length; i += 3) if (P[i] < xmin + lip) { ylo = Math.min(ylo, P[i + 1]); yhi = Math.max(yhi, P[i + 1]); zlo = Math.min(zlo, P[i + 2]); zhi = Math.max(zhi, P[i + 2]); }
        const c = [xmin, (ylo + yhi) / 2, (zlo + zhi) / 2], s = GLOVE_LEN / (xmax - xmin);
        const pos = new Float32Array(P.length), nor = new Float32Array(P.length), col = new Float32Array(c8.length);
        for (let i = 0; i < c8.length; i++) col[i] = c8[i] / 255;
        for (let i = 0; i < P.length; i += 3) {
            const x = (P[i] - c[0]) * s, y = (P[i + 1] - c[1]) * s, z = (P[i + 2] - c[2]) * s;
            // modello X -> -Y, modello Y (pollice) -> -Z, modello Z (dorso) -> +X*side
            pos[i] = z * side; pos[i + 1] = -x; pos[i + 2] = -y;
            const nx = n8[i] / 127, ny = n8[i + 1] / 127, nz = n8[i + 2] / 127;
            nor[i] = nz * side; nor[i + 1] = -nx; nor[i + 2] = -ny;
        }
        // polsino svasato all'apertura: la manica ci entra dentro
        let qx = 0, qz = 0, qn = 0;
        for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < -0.03 && pos[i + 1] > -0.07) { qx += pos[i]; qz += pos[i + 2]; qn++; }
        if (qn) { qx /= qn; qz /= qn; }
        for (let i = 0; i < pos.length; i += 3) {
            const f = 1 + 0.25 * Math.min(1, Math.max(0, (pos[i + 1] + 0.12) / 0.12)) ** 2;
            pos[i] = qx + (pos[i] - qx) * f; pos[i + 2] = qz + (pos[i + 2] - qz) * f;
        }
        const idx = decode(Lg.index, Uint16Array);
        if (side < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        // centro del pugno (dita chiuse): baricentro dell'ultimo 40% della lunghezza
        let fx = 0, fy = 0, fz = 0, fn = 0;
        for (let i = 0; i < P.length; i += 3) if (P[i] > xmin + 0.6 * (xmax - xmin)) { fx += pos[i]; fy += pos[i + 1]; fz += pos[i + 2]; fn++; }
        geo.userData.fist = new THREE.Vector3(fx / fn, fy / fn, fz / fn);
        geo.computeBoundingSphere();
        return (gloveGeo[gk] = geo);
    }
    // colori della squadra al posto del cuoio d'epoca: la foto della scansione, campionata sui vertici dal generatore,
    // è una maschera (r: cuoio chiaro -> colore principale, scuro -> secondario) con il dettaglio fine (g: pieghe)
    // Colori dei guanti veri: pochi (nero, rosso, blu scuro, blu, bianco) con le finiture bianche (nere sul bianco).
    // Il colore del guanto della divisa diventa il più vicino fra questi.
    const GLOVE_COLORS = [0x17171a, 0xc8102e, 0x16224d, 0x1f4fa6, 0xefefef];
    const hexRgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    // (distanza propria, non quella del gioco: i guanti servono anche al riscaldamento e all'editor)
    const rgbDist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    function glovePalette(kitGlove) {
        const k = hexRgb(typeof kitGlove === 'number' ? kitGlove : parseInt(String(kitGlove || '#17171a').replace('#', ''), 16));
        const main = GLOVE_COLORS.reduce((b, c) => (rgbDist2(hexRgb(c), k) < rgbDist2(hexRgb(b), k) ? c : b), GLOVE_COLORS[0]);
        return { main, trim: main === 0xefefef ? 0x17171a : 0xf2f2f2 };
    }
    const gloveMats = {};
    function gloveMaterial(kitGlove) {
        const { main, trim } = glovePalette(kitGlove);
        const key = main + '|' + trim;
        if (gloveMats[key]) return gloveMats[key];
        const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 });
        const uMain = { value: new THREE.Color(main) }, uTrim = { value: new THREE.Color(trim) };
        // finiture: due fasce attorno al polsino, dalla quota lungo il guanto (bordi netti, non per vertice);
        // vColor.g: dettaglio fine della scansione (pieghe, cuciture)
        m.onBeforeCompile = sh => {
            sh.uniforms.uMain = uMain;
            sh.uniforms.uTrim = uTrim;
            sh.vertexShader = 'varying float vGloveY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGloveY = position.y;');
            sh.fragmentShader = 'uniform vec3 uMain;\nuniform vec3 uTrim;\nvarying float vGloveY;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
                float gw = max(fwidth(vGloveY), 1e-4);
                float gb1 = smoothstep(-0.072 - gw, -0.072 + gw, vGloveY) * (1.0 - smoothstep(-0.058 - gw, -0.058 + gw, vGloveY));
                float gb2 = smoothstep(-0.128 - gw, -0.128 + gw, vGloveY) * (1.0 - smoothstep(-0.114 - gw, -0.114 + gw, vGloveY));
                diffuseColor.rgb *= mix(uMain, uTrim, max(gb1, gb2)) * mix(1.0, vColor.g * 1.5, 0.6);`);
        };
        m.customProgramCacheKey = () => 'hilGloveScan';
        return (gloveMats[key] = m);
    }
    // guanto sul gomito con il pugno sull'ancora della mano (dove passa la stecca); il gruppo ruota attorno
    // all'avambraccio (alignGloves)
    function buildGlove(side, elbow, anchor, kitGlove, lowQ) {
        const geo = gloveGeometry(side, lowQ ? 'lo' : 'hi');
        const mesh = new THREE.Mesh(geo, gloveMaterial(kitGlove));
        mesh.castShadow = true;
        mesh.position.copy(geo.userData.fist).negate();
        const grp = new THREE.Group();
        grp.position.copy(anchor.position);
        grp.add(mesh);
        grp.userData.side = side;
        elbow.add(grp);
        return grp;
    }
    // il foro del pugno (asse locale Z del guanto) lungo l'asta: rotazione attorno all'avambraccio, con il dorso
    // in avanti e verso l'esterno
    const _q = new THREE.Quaternion(), _eq = new THREE.Quaternion(), _mq = new THREE.Quaternion();
    const _v = new THREE.Vector3(), _b = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
    // sk.gloveFront(side, out) (facoltativo): verso voluto del dorso nel sistema di sk.mesh; di serie davanti (-Z)
    // e verso l'esterno (destra = +X) come nei giocatori in partita
    function alignGloves(sk) {
        const gloves = sk.modelGloves;
        if (!sk.stickGroup || !gloves || !gloves.length) return;
        sk.mesh.updateMatrixWorld(true);
        sk.stickGroup.getWorldQuaternion(_q);
        const shaft = new THREE.Vector3(0, -1, 0).applyQuaternion(_q);
        sk.mesh.getWorldQuaternion(_mq); _mq.invert();
        const want = new THREE.Vector3();
        gloves.forEach(grp => {
            const side = grp.userData.side;
            grp.parent.getWorldQuaternion(_eq);
            _v.copy(shaft).applyQuaternion(_eq.clone().invert());
            const th0 = Math.atan2(_v.x, _v.z);
            if (sk.gloveFront) sk.gloveFront(side, want); else want.set(side * 0.6, 0, -1);
            want.normalize();
            let best = th0, bestDot = -9;
            [th0, th0 + Math.PI].forEach(th => {
                _b.set(side, 0, 0).applyAxisAngle(_Y, th).applyQuaternion(_eq).applyQuaternion(_mq);
                const dt = _b.dot(want);
                if (dt > bestDot) { bestDot = dt; best = th; }
            });
            grp.rotation.y = best;
        });
    }

    // ---------------------------------------------------------------- gambe: calzettone e nastro
    const sockGeo = {}, tapeGeo = {};
    function sockGeometry(segs, smooth) {
        const k = segs + '|' + smooth;
        if (sockGeo[k]) return sockGeo[k];
        // ginocchiera e parastinchi sotto il tessuto; in alto resta dentro l'orlo dei pantaloncini, in fondo
        // stretto: entra nello scarpone
        return (sockGeo[k] = D.buildEllipticLathe([
            [BOOT_TOP - 0.06, 0.05, 0.058, -0.015], [BOOT_TOP - 0.01, 0.057, 0.066, -0.015], [BOOT_TOP + 0.04, 0.066, 0.076, -0.014],
            [-0.2, 0.074, 0.085, -0.012], [-0.1, 0.084, 0.096, -0.016],
            [-0.03, 0.087, 0.1, -0.018], [0.02, 0.086, 0.096, -0.012], [0.05, 0.08, 0.086, -0.004]
        ], segs, 0, 1, smooth));
    }
    // nastro adesivo avvolto sull'attaccatura calzettone-scarpone
    function tapeGeometry(segs) {
        if (tapeGeo[segs]) return tapeGeo[segs];
        return (tapeGeo[segs] = D.buildEllipticLathe([
            [BOOT_TOP - 0.045, 0.06, 0.07, -0.016], [BOOT_TOP - 0.04, 0.066, 0.076, -0.016], [BOOT_TOP - 0.01, 0.066, 0.076, -0.016],
            [BOOT_TOP + 0.02, 0.068, 0.078, -0.015], [BOOT_TOP + 0.045, 0.071, 0.081, -0.014], [BOOT_TOP + 0.05, 0.066, 0.076, -0.014]
        ], segs, 0, 1, 0));
    }
    // giri sovrapposti con i bordi un po' in rilievo, superficie lucida
    const tapeMats = {};
    function tapeMaterial(color) {
        if (tapeMats[color]) return tapeMats[color];
        const c = document.createElement('canvas'); c.width = 256; c.height = 128;
        const x = c.getContext('2d');
        x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.fillRect(0, 0, 256, 128);
        for (let i = -2; i < 8; i++) {
            x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 2.5;
            x.beginPath(); x.moveTo(0, i * 21 + 4); x.lineTo(256, i * 21 + 16); x.stroke();
            x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1.5;
            x.beginPath(); x.moveTo(0, i * 21 + 6.5); x.lineTo(256, i * 21 + 18.5); x.stroke();
        }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return (tapeMats[color] = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 }));
    }

    window.HIL_PLAYER_KIT = {
        has: () => !!(DATA && D),
        // guanti: bastano i dati del modello (anche nel riscaldamento e nell'editor, senza init)
        hasGloves: () => !!(DATA && DATA.glove),
        GLOVE_COLORS, glovePalette,
        // portiere con la maglia modellata (taglio largo, maniche imbottite a parte): false per tornare al busto vecchio
        GOALIE: true,
        // maglia dentro i pantaloncini: circa un giocatore su tre, sempre lo stesso (da nome e numero)
        tuckedFor(name, num) {
            let h = 7;
            for (const ch of String(name) + '#' + String(num)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
            return h % 3 === 0;
        },
        // funzioni del gioco usate qui (index.html): analyzeJerseyImage, rgbCss, rgbLum, rgbDist,
        // getJerseyMeshNormal, buildEllipticLathe
        init(deps) { D = deps; },
        ELBOW_DROP, HAND_Y, REF_ELBOW_DROP, REF_FORE, SKATE_K, SKATE_LIFT, BOOT_TOP,
        buildJersey, sleeveMaterial, buildGlove, alignGloves, sockGeometry, tapeGeometry, tapeMaterial,
        credits: (DATA && DATA.credits) || []
    };
})();
