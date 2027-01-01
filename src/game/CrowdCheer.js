// --- src/game/CrowdCheer.js ---
// Esultanze del pubblico. Nessuno salta: i piedi (o il sedile) restano dove sono e si muovono solo braccia, busto e testa.
// Quattro gesti, che ogni persona alterna per conto suo con tempi e ritmo propri:
//   applauso davanti al petto, entrambe le mani al cielo, applauso con le mani sopra alla testa, una mano al cielo.
//   wave(fan, yes, W, timer, dt)  quanto esulta adesso (0..1). Ognuno parte con il suo ritardo, ci mette il suo tempo e smette quando vuole lui:
//                                qualcuno prima della fine, altri ancora un paio di secondi dopo. fan.wave.on: sta esultando
//   pose(fan, time, k, calm)     un fotogramma. k: 0 a riposo .. 1 esultanza piena; calm: questa persona ora non esulta
// fan: { bodyPivot, headGroup, leftArmPivot, rightArmPivot, phase, standing, idleFn, mesh }, rivolto a +X, braccio destro verso +Z
(function () {
    const CLAP = 0, HANDS = 1, HIGH = 2, ONE = 3, ALL = [CLAP, HANDS, HIGH, ONE], HOLDING = [HANDS, ONE];     // con qualcosa in mano non si applaude
    const MIX = 0.38;                                          // s: passaggio da un gesto all'altro
    const ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    const T = new Float64Array(9);                             // braccio sinistro z x y, destro z x y, busto, testa z, testa y
    const arm = (i, z, x, y) => { T[i] = z; T[i + 1] = x; T[i + 2] = y; };

    function rest(f, t) {
        if (f.idleFn) {                                        // ha una posa sua (balaustra, tamburo, trombetta): si parte da lì e lì si torna
            f.idleFn(f, t);
            const L = f.leftArmPivot.rotation, R = f.rightArmPivot.rotation;
            arm(0, L.z, L.x, L.y); arm(3, R.z, R.x, R.y); T[6] = f.bodyPivot.rotation.z; T[7] = f.headGroup.rotation.z; T[8] = f.headGroup.rotation.y; return;
        }
        const idle = Math.sin(t * 1.8 + f.phase), z = f.standing ? 0.12 : 0.26, x = f.standing ? 0.07 : 0.13;
        arm(0, z + idle * 0.04, x, 0); arm(3, z - idle * 0.04, -x, 0);
        if (f.mesh.userData.flagPivot) {                       // bandiera o mano di gommapiuma: il braccio lo mette People.js
            window.HIL_PEOPLE.updateCrowdFlag(f, t, false); const R = f.rightArmPivot.rotation; arm(3, R.z, R.x, 0);
        }
        T[6] = idle * 0.03; T[7] = 0; T[8] = Math.sin(t * 0.9 + f.phase) * 0.18;
    }
    function gesture(f, c, t) {
        const a = t * c.rate + f.phase, w = Math.sin(t * c.sway + f.phase), w2 = Math.cos(t * c.sway * 0.83 + f.phase * 1.3);
        const shut = Math.pow((1 + Math.sin(a)) / 2, 0.7);     // 1 quando i palmi si toccano
        T[8] = Math.sin(t * 0.9 + f.phase) * 0.14;
        if (c.id === CLAP) {
            const z = 1.2 + c.lift, y = 0.06 + 0.42 * shut;
            arm(0, z, 0, -y); arm(3, z, 0, y); T[6] = -0.05 + 0.012 * w; T[7] = 0.02 * w;
        } else if (c.id === HANDS) {
            arm(0, 2.72 + w * 0.12, -0.1 + w2 * 0.1, 0); arm(3, 2.72 + w2 * 0.12, 0.1 - w * 0.1, 0); T[6] = 0.02 + 0.02 * w; T[7] = 0.08 + 0.03 * w2;
        } else if (c.id === HIGH) {
            const x = 0.16 + 0.4 * shut; arm(0, 2.8, x, 0); arm(3, 2.8, -x, 0); T[6] = 0.015 * w; T[7] = 0.05;
        } else {
            const up = c.hand, lo = 3 - up, s = up ? 1 : -1;   // l'altro braccio resta lungo il fianco
            arm(up, 2.7 + w * 0.16, s * (0.06 + 0.16 * w2), 0); arm(lo, 0.3 + 0.05 * w2, s * 0.1, 0); T[6] = -0.03 + 0.025 * w; T[7] = 0.04;
        }
    }
    function next(f, c, t, holding) {
        const pool = (holding ? HOLDING : ALL).filter(id => id !== c.id);
        c.id = pool[Math.floor(Math.random() * pool.length)];
        c.hand = holding || Math.random() < 0.65 ? 3 : 0;
        c.lift = Math.random() * 0.25; c.rate = 13 + Math.random() * 5; c.sway = 3.6 + Math.random() * 2.6;
        c.until = t + 1.3 + Math.random() * 1.9;
        c.t0 = t; c.from.set(c.now);
    }
    function pose(f, t, k, calm) {
        let c = f.cheer;
        if (!c) c = f.cheer = { id: -1, from: new Float64Array(9), now: new Float64Array(9), last: -9, until: 0, t0: 0 };
        if (t - c.last > 0.5 || t < c.last) { rest(f, t); c.now.set(T); c.id = -1; c.until = t; c.t0 = t - 9; }
        c.last = t;
        const holding = !!(f.idleFn || f.mesh.userData.flagPivot);
        if (!calm && t >= c.until) next(f, c, t, holding);
        rest(f, t);
        if (c.id >= 0) {
            const R = T.slice(), q = ss((t - c.t0) / MIX), e = ss(calm ? 0 : k);
            gesture(f, c, t);
            for (let i = 0; i < 9; i++) { c.now[i] = c.from[i] + (T[i] - c.from[i]) * q; T[i] = R[i] + (c.now[i] - R[i]) * e; }
        }
        f.leftArmPivot.rotation.set(T[1], T[2], T[0]); f.rightArmPivot.rotation.set(T[4], T[5], T[3]);
        f.bodyPivot.rotation.z = T[6]; f.headGroup.rotation.z = T[7]; f.headGroup.rotation.y = T[8];
        f.bodyPivot.userData.clap = c.id === HIGH;             // Crowd3D.js: le mani si fermano una contro l'altra, non si incrociano
        return c.id >= 0 && !calm && k > 0.05;
    }
    const R = Math.random;
    function wave(f, yes, W, timer, dt) {
        const w = f.wave || (f.wave = { on: false, k: 0, serial: -1, wait: 0, end: 0, up: 2, down: 1 });
        if (yes && W.serial !== w.serial && W.age < 2.6 && timer > 0) {                // esultanza nuova
            const room = Math.min(1, timer / 4);
            w.serial = W.serial; w.wait = w.on ? 0 : (0.05 + 1.5 * Math.pow(R(), 1.6)) * room;
            w.end = (R() < 0.3 ? 0.2 + R() * 1.4 : -2.9 * Math.pow(R(), 1.3)) * room;      // secondi al termine: negativo, continua dopo
            w.up = 1 / (0.25 + R() * 0.55); w.down = 1 / (0.5 + R() * 0.9); w.go = true;
        }
        const left = timer > 0 ? timer : -W.tail;
        if (w.go) { w.wait -= dt; if (w.wait <= 0) { w.go = false; w.on = yes && left > w.end; } }
        else if (w.on && (!yes || left <= w.end)) w.on = false;
        w.k = w.on ? Math.min(1, w.k + dt * w.up) : Math.max(0, w.k - dt * w.down);
        return w.k;
    }
    window.HIL_CROWD_CHEER = { pose, wave };
})();
