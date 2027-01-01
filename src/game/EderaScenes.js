// --- src/game/EderaScenes.js ---
// Scene dalla partita Edera Trieste-Asiago (videos/edera.mp4), con le telecamere della diretta (src/game/TvCamera.js):
//   tv_capitani   prima del via: i due capitani dagli arbitri davanti al tavolo, due parole e le strette di mano (28:20)
//   tv_tutti      prima del via: tutta la squadra attorno al portiere, mani al centro e grido (28:30-29:20)
//   tv_fiato      in pausa: un giocatore riprende fiato appoggiato alla balaustra (84:19)
//   goal_terra    dopo un gol: il marcatore, finito a terra, esulta sulla pancia e i compagni corrono da lui (54:42)
//   goal_solo     dopo un gol: il portiere battuto lascia la porta e se ne va da solo verso l'angolo (73:09)
//   opening()     che cosa mostrare prima del primo ingaggio (elenco di tipi)     goal(type, g)   le scene del dopo gol
// Entrano fra quelle di PauseScenes.js. Gesti: src/game/EderaMovesData.js e quelli già in libreria.
(function () {
    const PS = window.HIL_PAUSE_SCENES, AF = window.HIL_GOAL_AFTER, TV = window.HIL_TV, CL = window.HIL_CLIPS;
    if (!PS || !PS.kit || !AF || !TV || !window.HIL_EDERA_MOVES) return;
    const { V, clamp, ss, face, any, men, who, reset, put, rest, away, mk, mid } = PS.kit;
    const clubId = t => (t === 'home' ? matchConfig.homeClub : matchConfig.guestClub), nameOf = t => (CLUB_ROSTERS[clubId(t)] || {}).name || '', other = t => (t === 'home' ? 'guest' : 'home');
    const keeper = team => skaters.find(s => s.team === team && s.isGoalie && !s.pulled && s.body3D);
    const captain = team => men(team).sort((a, b) => (b.isCaptain ? 1 : 0) - (a.isCaptain ? 1 : 0))[0];

    function capitani() {
        const h = captain('home'), g = captain('guest'), [r1, r2] = referees; if (!h || !g || !r1 || !r2 || !r1.body3D || !r2.body3D) return null;
        const s = TV.deskSide(), x = m => s * (rinkWidth / 2 - m), folk = [h, g, r1, r2], A = 2.9, B = 5.3, D = 0.43;        // A, B: strette con gli arbitri e fra i capitani
        // gli arbitri danno le spalle al tavolo, i capitani davanti a loro; poi i due capitani si girano uno verso l'altro
        const R = [[r1, -0.62], [r2, 0.62]], K = [[h, -0.62], [g, 0.62]], xr = 1.15, xk = xr + 2 * D + 0.16;
        const step = (t, dt) => {
            const near = ss(A - 0.9, A - 0.3, t), turn = ss(A + 1.5, B - 0.3, t);
            R.forEach(([r, z], i) => put(r, x(xr + 0.08 * near), z, face(x(xr), z, x(3), z * (1 - 0.3 * (1 - near))), t < A ? (i ? 'aparla' : 'afianchi') : t < A + 1.4 ? 'da' : 'afianchi', t < A ? t : t < A + 1.4 ? t - A : t - A));
            K.forEach(([k, z], i) => {
                const px = x(xk - 0.08 * near), pz = z + (Math.sign(z) * D - z) * turn, a = face(px, z, x(0), z), b = face(px, pz, px, -pz), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), yaw = a + d * turn;
                if (t < A) put(k, px, pz, yaw, i ? 'riposo' : 'mani_giu', t + i); else if (t < A + 1.4) put(k, px, pz, yaw, 'daparla', t - A);
                else if (t < B) put(k, px, pz, yaw, 'riposo', t); else if (t < B + 1.4) put(k, px, pz, yaw, i ? 'da' : 'daparla', t - B); else put(k, px, pz, yaw, 'riposo', t);
            });
            rest(dt, folk);
        };
        return mk({
            tag: 'PRIMA DELLA PARTITA', title: _t('I capitani dagli arbitri'), sub: `${skaterFullName(h)} • ${skaterFullName(g)}`, duration: 7.4,
            cam: TV.cut([[0.34, TV.desk({ at: () => V(x(1.85), 1.05, 0), size: k => 3.3 - 0.4 * k, dz: 2.8 })], [0.62, TV.tele({ at: () => V(x(1.75), 1.08, 0), size: k => 2.9 - 0.4 * k, side: s, dz: 9, y: 3.0, lag: 0.4, skip: folk })], [1, TV.tele({ at: () => V(x(2.0), 1.15, 0), size: k => 2.5 - 0.4 * k, side: -s, dz: 4, y: 3.4, skip: folk })]])
        }, folk, (t, dt) => { if (!t) away(folk, V(x(1.8), 0, 0), 9); step(t, dt); });
    }

    function tutti() {
        const team = any(['home', 'guest']), gk = keeper(team), list = men(team).concat(benchMatesOf(team).filter(s => s.body3D)).slice(0, 11); if (!gk || list.length < 5) return null;
        const s = ownEnd(team), n = list.length + 1, r0 = clamp(n * 0.66 / (Math.PI * 2), 0.95, 1.35), cz = s * (goalOffsetZ - 1.15 - r0), folk = [gk, ...list], gb = gk.mesh.position.clone(), out = s > 0 ? 0 : Math.PI;
        // il portiere dalla parte della porta, gli altri in cerchio; un po' di disordine nelle distanze e nei tempi
        const seat = folk.map((k, i) => { const a = i / n * Math.PI * 2, r = r0 + (i ? 0.14 * Math.sin(i * 2.4) : 0.05), x = Math.sin(a) * r, z = cz + s * Math.cos(a) * r; return { x, z, yaw: face(x, z, 0, cz), t: i ? 0.32 * Math.abs(Math.sin(i * 1.7)) : 0 }; });
        const step = (t, dt) => {
            folk.forEach((k, i) => {
                const q = seat[i], come = i ? 1 - ss(0, 1.1, t + 0.5 - q.t) : 0, r = 1 + 0.55 * come;
                put(k, q.x * r, cz + (q.z - cz) * r, q.yaw, i ? 'cerchio' : 'gkrialza', i ? Math.max(0, t + 0.15 - q.t) : 9);
            });
            rest(dt, folk);
        };
        const o = mk({
            tag: 'LA SQUADRA', title: nameOf(team), sub: _t('Tutti attorno alla porta, poi si comincia'), duration: 6.2,
            cam: TV.cut([[0.45, TV.tele({ at: () => V(0, 1.0, cz), size: k => 4.6 - 0.9 * k, dz: -s * 12, skip: folk })], [1, TV.tele({ at: () => V(0, 1.15 + 0.25 * (step.up || 0), cz), size: k => 3.1 + 0.7 * ss(0.15, 0.6, k), dz: -s * 17, skip: folk, y: 4.6 })]])
        }, folk, (t, dt) => { step.up = ss(3.2, 3.9, t); step(t, dt); });
        const end = o.onEnd; o.onEnd = () => { end(); gk.mesh.position.copy(gb); gk.rotationY = out; gk.mesh.rotation.set(0, out, 0); setSkaterHockeyReadyPose(gk, 0, 0); placeBenchSkatersImmediate(); };
        return o;
    }

    function fiato(ctx) {
        const s = any(men(ctx && ctx.team)); if (!s) return null;
        const side = -TV.deskSide(), bench = side > 0, x = side * (rinkWidth / 2 - 0.34), zs = bench ? [-2, 0, 2].map(d => (s.team === 'home' ? 9 : -9) + d) : [-12, -9, -5, 5, 9, 12],
            free = zs.filter(q => referees.every(r => Math.abs(r.mesh.position.z - q) > 4 || Math.abs(r.mesh.position.x - x) > 14)), z = any(free.length ? free : zs), yaw = side * Math.PI / 2;      // la balaustra alle sue spalle
        return mk({ tag: 'IN PAUSA', title: who(s), sub: _t('Un attimo per riprendere fiato'), duration: 4.6, cam: TV.tele({ at: () => V(x, 1.14, z), size: k => 1.9 - 0.4 * ss(0, 1, k), side: -side, dz: any([-5, 5]), skip: [s], face: () => yaw }) }, [s],
            (t, dt) => { if (!t) away([s], V(x, 0, z), 4); put(s, x, z, yaw, 'fiato', t); rest(dt, [s]); });
    }

    // ---------------------------------------------------------------- dopo il gol
    const party = (g, o, folk, step, c) => Object.assign({
        resetPlayers: true, away: c, onStart: () => { away(folk, c, 6); reset(folk); step(0, 0); reset(skaters.filter(s => s.onIce)); }, update: (t, k, dt) => step(t, dt || 0),
        onEnd: () => { TV.free(); crowdCheerTeam = null; reset(folk); folk.forEach(k => setSkaterHockeyReadyPose(k, 0, 0)); }
    }, o);
    function terra(g) {
        const sk = g.skater && skaters.includes(g.skater) ? g.skater : null, mates = men(g.team).filter(k => k !== sk).slice(0, 3), gk = keeper(other(g.team)); if (!sk || !sk.body3D || sk.isGoalie || !gk || mates.length < 2) return null;
        const F = AF.frame(ownEnd(other(g.team)) * goalOffsetZ), m = any([-1, 1]), near = Math.sign(F.at(-m, 0, 0).x), folk = [sk, gk, ...mates], gb = gk.mesh.position.clone(), gr = gk.rotationY, c = F.at(0, 0, 1.5);
        const at = (s, x, z, tx, tz, id, t, flip) => { const a = F.at(x * m, 0, z), b = F.at(tx * m, 0, tz); put(s, a.x, a.z, face(a.x, a.z, b.x, b.z), id, t, flip); };
        const step = (t, dt) => {
            const sl = 0.55 * Math.exp(-2.6 * t); at(sk, -1.0, 1.95 + sl, -0.35, -3, 'pancia', t);                       // scivola ancora un po', rivolto alla porta
            at(gk, 0.75, 0.62, 0.9, 6, 'gkbattuto', t + 1.4);
            at(mates[0], 0.9, -2.15, -0.4, 3, 'steccaalta1', t + 0.5);                                                 // dietro la rete, stecca al cielo
            mates.slice(1).forEach((k, i) => {                                                                        // gli altri arrivano da lui
                const e = i ? [-0.20, 1.72] : [-0.75, 3.15], u = clamp((t - 0.5 - 0.7 * i) / 1.5, 0, 1), w = Math.pow(1 - u, 1.7), x = e[0] + (i ? 2.6 : 0.8) * w, z = e[1] + 4.6 * w;
                if (u < 1) at(k, x, z, -1.0, 1.7, 'bracciaaperte', 0.6 + t); else at(k, e[0], e[1], -1.0, 1.75, 'addosso_giu', t - 2 - 0.7 * i);
            });
            rest(dt, folk);
        };
        const o = party(g, {
            tag: 'IL MARCATORE', title: '', sub: _t('Segna e finisce a terra, la festa arriva lì'), duration: 6, scorerSkater: sk,
            cam: TV.cut([[0.45, TV.tele({ at: () => F.at(-0.35 * m, 0.75, 0.9), size: k => 3.9 - 0.5 * k, side: near, dz: -Math.sign(F.at(0, 0, 1).z - F.at(0, 0, 0).z) * -11, skip: folk })], [1, TV.tele({ at: () => F.at(-1.05 * m, 0.72, 1.9), size: k => 2.9 - 0.5 * k, side: near, dz: Math.sign(F.at(0, 0, 1).z - F.at(0, 0, 0).z) * 6, skip: folk })]])
        }, folk, step, c), start = o.onStart, end = o.onEnd;
        o.onStart = () => { crowdCheerTeam = g.team; crowdCheerTimer = Math.max(crowdCheerTimer, 6); start(); };
        o.onEnd = () => { end(); gk.mesh.position.copy(gb); gk.rotationY = gr; gk.mesh.rotation.set(0, gr, 0); };
        return o;
    }
    function solo(g) {
        const team = other(g.team), gk = keeper(team), L = men(team).slice(0, 2), W = window.HIL_SWAP_MOVES; if (!gk || !W || L.length < 2) return null;
        const F = AF.frame(ownEnd(team) * goalOffsetZ), m = any([-1, 1]), folk = [gk, ...L], gb = gk.mesh.position.clone(), gr = gk.rotationY, T0 = 1.0, P0 = [0.55, 0.85], P1 = [6.9, 4.4];
        const pos = t => { const k = clamp((t - T0) / 5.2, 0, 1), e = k * k * (1.6 - 0.6 * k); return [(P0[0] + (P1[0] - P0[0]) * e) * m, P0[1] + (P1[1] - P0[1]) * e + 0.35 * Math.sin(e * 5)]; };
        const step = (t, dt) => {
            const [x, z] = pos(t), [x2, z2] = pos(t + 0.25), a = F.at(x, 0, z), b = F.at(x2, 0, z2), go = ss(T0 - 0.5, T0 + 0.3, t), y0 = F.yaw(Math.PI), y1 = t > T0 - 0.2 ? face(a.x, a.z, b.x, b.z) : face(a.x, a.z, F.at(7 * m, 0, 4.4).x, F.at(7 * m, 0, 4.4).z), d = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0));
            if (t < T0 - 0.3) put(gk, a.x, a.z, y0 + d * go, 'gkbattuto', 4.6 + t); else { put(gk, a.x, a.z, y0 + d * go, 'gkrialza', 9); CL.apply(gk, W.gkpattina, t * 0.8); gk._stickFrame = -1; }
            L.forEach((k, i) => { const q = F.at((i ? -1.5 : -3.3) * m, 0, i ? 5.4 : 2.2), w = F.at((i ? 0.6 : 0) * m, 0, i ? 0.4 : 0); put(k, q.x, q.z, face(q.x, q.z, w.x, w.z), i ? 'incredulo' : 'piegato', t + i); });
            rest(dt, folk);
        };
        const o = party(g, {
            tag: 'GOL SUBÌTO', title: '', sub: _t('Lascia la porta e si allontana da solo'), duration: 5.6, goalieSkater: gk,
            cam: TV.tele({ at: () => { const p = gk.mesh.position; return V(p.x, 0.95, p.z); }, size: k => 2.7 + 1.5 * ss(0.45, 1, k), side: Math.sign(F.at(m, 0, 0).x), dz: Math.sign(F.at(0, 0, 1).z - F.at(0, 0, 0).z) * 13, lag: 0.45, skip: folk })
        }, folk, step, F.at(0, 0, 2)), end = o.onEnd;
        o.onEnd = () => { end(); gk.mesh.position.copy(gb); gk.rotationY = gr; gk.mesh.rotation.set(0, gr, 0); };
        return o;
    }

    PS.add('capitani', capitani, {}); PS.add('tutti', tutti, {}); PS.add('fiato', fiato, { freeze: 1, any: 1 });
    window.HIL_EDERA = {
        // non sempre, e non sempre la stessa: a volte i capitani, a volte la squadra, a volte tutte e due, a volte la regia di sempre
        opening() { const r = Math.random(); return r < 0.32 ? ['tv_capitani'] : r < 0.6 ? ['tv_tutti'] : r < 0.78 ? ['tv_capitani', 'tv_tutti'] : r < 0.9 ? ['tv_scopa'] : []; },
        goal: (type, g) => (type === 'goal_terra' ? terra(g) : solo(g))
    };
})();
