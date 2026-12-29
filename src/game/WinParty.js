// --- src/game/WinParty.js ---
// Chi sta dove, quando e con che gesto, nella festa di fine partita e nella seconda stretta di mano (gesti di
// src/game/WinMovesData.js, dai video). Solo conti, senza scena: lo usano il gioco (Ceremony.js, PreMatch.js) e l'anteprima.
//   party({ from: [{x, z, t0, gk}...], goalie: indice o -1, top })   t0: secondi prima di partire, gk: un altro portiere, top: velocità massima (m/s)
//                                                      -> { d, at(i, t) }   il primo è il marcatore, il secondo chi lo insegue
//   handshake({ line, pass })                         -> { d, line(j, t), pass(i, t) }
// at/line/pass danno { x, z, yaw, clip, t, speed }; il centro della festa è nell'origine
(function () {
    const M = window.HIL_WIN_MOVES; if (!M) return;
    const TAU = Math.PI * 2, ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };       // sempre uguale per lo stesso posto
    const toward = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

    // ---------------------------------------------------------------- festa
    const OPEN = 2.5, CLOSE = 3.7, LOOSE = 11.2, INNER = 5, K = 0.25;
    const IN = ['pacchecasco', 'stretto', 'steccaalta', 'stretto', 'stretto'];
    function party({ from, goalie = -1, top = 99 }) {
        const n = from.length, others = [], gkOf = i => i === goalie || !!from[i].gk;
        for (let i = 1; i < n; i++) if (i !== goalie) others.push(i);
        const inner = others.slice(0, INNER), outer = others.slice(INNER); if (goalie > 0) outer.splice(Math.min(1, outer.length), 0, goalie);
        // posti: chi insegue arriva alle spalle del marcatore, gli altri si chiudono attorno nell'ordine in cui sono sparsi in pista
        const slot = {}, A = (x, z) => Math.atan2(x, z), base = A(from[1] ? from[1].x : 0, from[1] ? from[1].z : 1);
        const ring = (list, r, first, gap, t0, dt) => {
            const seats = list.map((_, k) => first + k * gap), free = seats.slice();
            list.forEach((i, k) => {
                const want = A(from[i].x, from[i].z); let b = 0;
                if (!(i === 1)) free.forEach((a, j) => { if (Math.abs(wrap(a - want)) < Math.abs(wrap(free[b] - want))) b = j; });
                const a = free.splice(b, 1)[0], wide = gkOf(i) ? 0.12 : 0;
                const go = from[i].t0 || 0;
                slot[i] = { a, r: r + wide + 0.05 * rnd(i, 1), t0: go, T: Math.max(t0 + dt * k, go + 0.4 + Math.hypot(from[i].x, from[i].z) / top), x: Math.sin(a) * (r + wide), z: Math.cos(a) * (r + wide) };
            });
        };
        ring(inner, 0.74, base, TAU / Math.max(3, inner.length), 3.0, 0.24);
        ring(outer, 1.42, base + TAU / 10, TAU / Math.max(5, outer.length), 4.0, 0.22);
        // il mucchio si scioglie: due abbracci del marcatore, due compagni fra loro, gli altri un passo indietro
        const far = {}, pair = [inner[2], inner[3]];
        others.concat(goalie > 0 ? [goalie] : []).forEach((i, k) => { const s = slot[i], r = outer.includes(i) ? 2.25 + 0.5 * rnd(i, 2) : 1.55; far[i] = { x: Math.sin(s.a) * r, z: Math.cos(s.a) * r, wait: LOOSE + 0.2 + 1.1 * rnd(i, 3) + (outer.includes(i) ? 0 : 0.5) }; });
        const HUGS = [[inner[0], LOOSE + 0.3, LOOSE + 3.1], [inner[1], LOOSE + 4.0, LOOSE + 6.8]].filter(h => h[0] != null);
        const hugAt = i => { const s = slot[i]; return { x: Math.sin(s.a) * 0.62, z: Math.cos(s.a) * 0.62, yaw: s.a }; };
        if (pair[0] != null && pair[1] != null) {
            const [p, q] = pair, mx = (far[p].x + far[q].x) / 2, mz = (far[p].z + far[q].z) / 2, l = Math.hypot(mx, mz) || 1, cx = mx / l * 1.75, cz = mz / l * 1.75;
            const side = Math.sign((far[p].x - far[q].x) * -mz + (far[p].z - far[q].z) * mx) || 1, ux = -mz / l * side * 0.31, uz = mx / l * side * 0.31;
            for (const [i, s] of [[p, 1], [q, -1]]) { far[i].x = cx + ux * s; far[i].z = cz + uz * s; far[i].yaw = toward(ux * s, uz * s, -ux * s, -uz * s); far[i].hug = far[i].wait = LOOSE + 0.7; }
        }
        function scorer(t) {
            const f = from[0], T = OPEN + 0.5, d = Math.hypot(f.x, f.z), run = toward(f.x, f.z, 0, 0), v = d / (Math.sqrt(T * T + K * K) - K), left = t < T ? v * (Math.sqrt((T - t) ** 2 + K * K) - K) : 0;
            const o = { x: f.x / (d || 1) * left, z: f.z / (d || 1) * left, yaw: run, speed: t < T ? v * (T - t) / Math.sqrt((T - t) ** 2 + K * K) : 0 };
            if (t < OPEN) return Object.assign(o, { clip: 'corsa', t });
            if (t < CLOSE) return Object.assign(o, { clip: 'aperte', t: t - OPEN });
            // al centro si gira piano verso tutti
            o.yaw = run + 0.5 * Math.sin((t - CLOSE) * 0.7);
            if (t < LOOSE) return Object.assign(o, { clip: 'centro', t: t - CLOSE });
            let yaw = run + 0.5 * Math.sin((LOOSE - CLOSE) * 0.7), clip = 'riposo', since = LOOSE;
            for (const [i, a, b] of HUGS) { const h = slot[i].a + Math.PI; yaw += wrap(h - yaw) * ss((t - a + 0.5) / 0.7); if (t >= a && t < b) { clip = 'dueschiena'; since = a; } else if (t >= b) since = b; }
            return Object.assign(o, { yaw, clip, t: t - since });
        }
        function at(i, t) {
            if (i === 0) return scorer(t);
            const s = slot[i], f = from[i], gk = gkOf(i), via = s.t0, face = s.a, dx = f.x - s.x, dz = f.z - s.z, d = Math.hypot(dx, dz) || 1, T = s.T;
            if (t < T) {
                if (t <= via) return { x: f.x, z: f.z, yaw: Math.atan2(dx, dz), speed: 0, clip: gk ? 'gkarriva' : 'riposo', t };
                const v = d / (Math.sqrt((T - via) ** 2 + K * K) - K), left = v * (Math.sqrt((T - t) ** 2 + K * K) - K), run = Math.atan2(dx, dz), k = ss((T - t) / 0.7);
                return { x: s.x + dx / d * left, z: s.z + dz / d * left, yaw: face + wrap(run - face) * k, speed: v * (T - t) / Math.sqrt((T - t) ** 2 + K * K), clip: gk ? 'gkarriva' : i === 1 ? 'insegue' : 'arriva', t: t + rnd(i, 4) };
            }
            // l'urto: per un attimo si va oltre il posto, poi ci si assesta insieme agli altri
            const u = t - T, push = -0.10 * Math.exp(-u * 3.2) * Math.sin(u * 7), sway = 0.045 * Math.sin(t * 1.9 + s.a * 2), r = s.r + push + sway, a = s.a + 0.10 * Math.sin(t * 0.55), x = Math.sin(a) * r, z = Math.cos(a) * r;
            const k = inner.indexOf(i), clip = gk ? 'gkstretto' : k < 0 ? 'addosso' : IN[k], o = { x, z, yaw: a, speed: 0, clip, t: u + rnd(i, 5) };
            if (t < LOOSE) return o;
            const h = HUGS.find(e => e[0] === i), q = far[i];
            const go = (p, a0, d0) => { const e = ss((t - a0) / d0); o.x += (p.x - o.x) * e; o.z += (p.z - o.z) * e; if (p.yaw != null) o.yaw += wrap(p.yaw - o.yaw) * e; };
            const rest = (a0) => { if (t > a0) { o.clip = gk ? 'gkarriva' : 'riposo'; o.t = gk ? 0 : t - a0 + 3 * rnd(i, 6); } };
            if (h) {
                const [, a0, b0] = h; if (a0 > LOOSE + 1) { go({ x: q.x * 0.8, z: q.z * 0.8 }, LOOSE + 0.4, 0.9); rest(LOOSE + 0.6); }
                go(hugAt(i), a0 - 0.5, 0.7); if (t >= a0) { o.clip = 'dueschiena'; o.t = t - a0 + 0.8; }
                if (t >= b0) { go(q, b0, 1); rest(b0); }
                return o;
            }
            go(q, q.wait, 1.1);
            if (q.hug) { if (t > q.hug + 0.3) { o.clip = 'dueschiena'; o.t = t - q.hug + rnd(i, 7); } return o; }
            // chi si è staccato guarda un po' il marcatore, un po' chi ha accanto
            o.yaw += (rnd(i, 8) - 0.5) * 1.1 * ss((t - q.wait - 1) / 1.5); rest(q.wait + 0.2);
            return o;
        }
        return { d: LOOSE + 8, loose: LOOSE, at };
    }

    // ---------------------------------------------------------------- seconda stretta di mano
    // Una squadra ferma in riga, l'altra le passa davanti un passo alla volta: a ogni passo tutti stringono la mano a chi hanno di fronte
    const STEP = 1.75, GAP = 0.95, HALF = 0.43, NEAR = 0.105, VIA = M.da.via, END = (M.da.n - 1) / M.da.fps;
    const KIND = [['da', 'stringebraccio'], ['da', 'stringe'], ['riceveabbraccio', 'mezzoabbraccio', 1], ['daparla', 'stringe'], ['daparla', 'stringebraccio']];
    function handshake({ line, pass, lead = 2 }) {
        // lead: quanti della fila che passa sono già davanti a qualcuno quando si comincia
        const off = i => 0.13 * (rnd(i, 9) - 0.5) * 2, kind = (i, j) => KIND[(((i * 3 + j * 2) % 5) + 5) % 5], when = (i, j) => 0.75 + (i + j - lead + 1) * STEP + off(i);
        const near = (dt, k) => k[2] ? NEAR * ss((dt + 0.5) / 0.4) * (1 - ss((dt - 0.3) / 0.35)) : 0;
        function passAt(i, t) {
            let j = Math.round((t - when(i, 0)) / STEP); const dt = t - when(i, j), met = j >= 0 && j < line, k = kind(i, j);
            const next = ss((dt - 0.5) / 0.75), prev = 1 - ss((dt + STEP - 0.5) / 0.75), x = (j + next - prev) * GAP, turn = met ? ss((-dt - 0.35) / 0.35) + ss((dt - 0.45) / 0.35) : 1;
            const o = { x, z: -HALF + (met ? near(dt, k) : 0), yaw: -Math.PI + 0.12 + 0.85 * turn, speed: 0, clip: 'passa', t: t + i };
            if (met && dt > -VIA && dt < END - VIA) { o.clip = k[1]; o.t = dt + VIA; }
            return o;
        }
        function lineAt(j, t) {
            const o = { x: j * GAP, z: HALF, yaw: 0, speed: 0, clip: 'attesa', t: t + 3 * rnd(j, 10) };
            for (let i = 0; i < pass; i++) { const dt = t - when(i, j); if (Math.abs(dt) > STEP) continue; const k = kind(i, j); o.z -= near(dt, k); if (dt > -VIA && dt < END - VIA) { o.clip = k[0]; o.t = dt + VIA; } }
            return o;
        }
        return { d: 0.75 + 4 * STEP + 0.6, step: STEP, gap: GAP, pass: passAt, line: lineAt };
    }
    window.HIL_WIN_PARTY = { party, handshake };
})();
