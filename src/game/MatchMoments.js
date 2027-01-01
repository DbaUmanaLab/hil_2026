// --- src/game/MatchMoments.js ---
// Scene dalla finale Asiago-Milano (videos/game.mp4), riprese come fa la regia in quella diretta (src/game/TvCamera.js):
//   tv_scopa        un addetto passa lo spazzolone davanti alla porta mentre i giocatori aspettano (75:14, 92:02)
//   tv_plexi        due addetti sistemano la lastra dietro la balaustra di fondo, il pubblico guarda (78:34). Una volta a partita
//   tv_traversa     il portiere col braccio sulla traversa, i compagni gli parlano (80:48)
//   tv_capannello   dopo un fallo: tutti attorno all'arbitro, poi il primo piano di chi protesta (84:38)
//   goal_pile       dopo un gol: il marcatore steso alla balaustra, i compagni addosso, l'ultimo arriva pattinando (64:36, 80:12)
//   interview(s)    a fine partita: il migliore in campo intervistato a centro pista (107:50); la chiama src/game/Ceremony.js
//   wipe()          tendina con lo stemma del gioco, prima e dopo il replay del fallo; copre lo schermo dopo WIPE secondi
// Le prime quattro entrano fra le scene di PauseScenes.js. Gesti: src/game/SceneMovesData.js. Oggetti: src/graphics/SceneProps3DModel.js.
(function () {
    const PS = window.HIL_PAUSE_SCENES, AF = window.HIL_GOAL_AFTER, TV = window.HIL_TV, P3 = window.HIL_PEOPLE3D;
    if (!PS || !PS.kit || !AF || !TV || !window.HIL_SCENE_MOVES) return;
    const { V, clamp, ss, face, any, men, who, reset, put, rest, away, mk, mid } = PS.kit, CLIPS = window.HIL_CLIPS;
    const clubOf = t => (t === 'home' ? matchConfig.homeClub : matchConfig.guestClub), nameOf = t => (CLUB_ROSTERS[clubOf(t)] || {}).name || '';

    // ---------------------------------------------------------------- persone a figura intera, con mani e piedi dove servono
    const t0 = V(), n = V(), u = V(), f = V(), x = V(), y = V(), z = V(), pole = V(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion();
    function reach(bone, next, target, pl, A, B, knee) {
        t0.subVectors(target, bone.position); const d = clamp(t0.length(), Math.abs(A - B) + 0.01, (A + B) * 0.999);
        n.copy(t0).normalize(); pole.copy(pl).addScaledVector(n, -pl.dot(n)).normalize();
        const ca = (A * A + d * d - B * B) / (2 * A * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        u.copy(n).multiplyScalar(ca).addScaledVector(pole, sa); f.copy(n).multiplyScalar(d).addScaledVector(u, -A);
        const a = Math.acos(clamp(f.dot(u) / f.length(), -1, 1)); f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 1e-10) f.copy(pole).negate(); f.normalize();
        y.copy(u).negate(); z.copy(f).multiplyScalar(knee ? 1 : -1); x.crossVectors(y, z);
        bone.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); next.rotation.set(knee ? -a : a, 0, 0);
    }
    const pool = {};
    function person(key, model, height, colors, crest) {
        const id = [key, model, JSON.stringify(colors), crest || ''].join('|'), had = pool[key];
        if (had && had.id === id) { if (had.p.root.parent !== scene) scene.add(had.p.root); return had; }
        if (!P3 || !P3.data(model)) return null;
        if (had) had.p.dispose();
        const p = P3.create({ model, lod: getActiveQualityPreset().id === 'low' ? 'lo' : 'hi', colors, crest }), D = p.data, rest0 = {}; D.joints.forEach((j, i) => { rest0[j] = V(...D.rest[i]); });
        const k = height / D.height; p.root.scale.setScalar(k); p.root.visible = false; scene.add(p.root);
        const len = j => -rest0[j].y;
        return (pool[key] = { id, p, P: p.pivots, R: rest0, k, UP: len('elbowL'), FO: len('handL'), A: len('kneeL'), S: len('skateL') });
    }
    const show = (m, on) => { m.p.root.visible = on; };
    // o: { x, z, yaw, lean, twist, hy, hp (testa), step (metri percorsi, per il passo), L, R: mano { at: punto in pista, el: gomito } }
    function pose(m, o) {
        const { P, R, k } = m, leg = m.A + m.S, ankle = R.legL.y - leg, walk = o.step != null, ph = walk ? o.step / 1.15 : 0, drop = walk ? 0.022 + 0.016 * Math.cos(ph * Math.PI * 4) : 0.012;
        const root = m.p.root; root.position.set(o.x, 0, o.z); root.rotation.set(0, o.yaw, 0); root.updateMatrixWorld(true);
        const dy = -drop * leg; P.hip.position.set(R.hip.x, R.hip.y + dy, R.hip.z); P.hip.rotation.set(-(o.lean || 0) * 0.3, 0, 0);
        P.body.rotation.set(-(o.lean || 0) * 0.7, o.twist || 0, 0); P.head.rotation.set((o.hp || 0) + (o.lean || 0) * 0.6, (o.hy || 0) - (o.twist || 0), 0);
        ['L', 'R'].forEach((s, i) => {
            const c = i ? 1 : -1, a = ((ph + i * 0.5) % 1 + 1) % 1, st = 0.6, half = 0.30 / k; let fz = 0, up = 0, tip = 0;
            if (walk) { if (a < st) fz = -half + 2 * half * (a / st); else { const g = (a - st) / (1 - st); fz = half - 2 * half * ss(0, 1, g); up = Math.sin(g * Math.PI) * 0.10; tip = -0.5 * Math.sin(g * Math.PI); } }
            const L = P['leg' + s], r = R['leg' + s]; L.position.set(r.x, r.y + dy, r.z);
            reach(L, P['knee' + s], t0.clone().set(r.x + c * 0.035, ankle + up, r.z + fz + (walk ? 0 : c * 0.05)), V(c * 0.12, 0, -1), m.A, m.S, true);
            q.copy(L.quaternion).multiply(P['knee' + s].quaternion).invert(); P['skate' + s].quaternion.copy(q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, -c * 0.12, 0))));
        });
        root.updateMatrixWorld(true); W.copy(P.body.matrixWorld).invert();
        ['L', 'R'].forEach((s, i) => {
            const h = o[s], c = i ? 1 : -1, arm = P['arm' + s];
            if (!h) { arm.rotation.set(walk ? 0.35 * Math.sin((ph + i * 0.5) * Math.PI * 2) : 0.06, 0, c * 0.10); P['elbow' + s].rotation.set(0.28, 0, 0); return; }
            reach(arm, P['elbow' + s], h.at.clone().applyMatrix4(W), V(...(h.el || [c * 0.8, -0.6, 0.3])), m.UP, m.FO, false); P['hand' + s].rotation.set(h.wr || 0, 0, 0);
        });
        root.updateMatrixWorld(true);
    }
    const props = {};
    function prop(piece) {
        if (props[piece]) return props[piece];
        if (!window.HIL_SCENEPROPS_MODEL || !window.HIL_FITTINGS.mesh) return null;
        const m = HIL_FITTINGS.mesh(piece); m.visible = false; return (props[piece] = m);
    }
    const shown = (m, on) => { if (!m) return; if (on && m.parent !== scene) scene.add(m); m.visible = on; };
    // oggetto con l'asse +Y da a verso b
    const along = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), t0.copy(b).sub(a).normalize()); };
    const staffLook = () => { const id = matchConfig.homeClub, base = (CLUB_ROSTERS[id] || {}).jerseyClubId || id, c = TEAM_DATA.staffColors[id] || TEAM_DATA.staffColors[base] || { primary: 0x111214, secondary: 0xdc2626 }, logo = TEAM_DATA.logos && (TEAM_DATA.logos[id] || TEAM_DATA.logos[base]); return [m => P3.staffColors(m, c.primary, c.secondary), logo ? 'assets/logos/' + logo : undefined]; };
    const SCENES = {
        scopa() {
            const [col, crest] = staffLook(), m = person('addetto', 'attrezzista', 1.82, col('attrezzista'), crest), mop = prop('scopa'), rod = prop('scopa_manico'); if (!m || !mop || !rod) return null;
            const s = Math.sign(faceoffSpot.z) || any([-1, 1]), zz = s * (goalOffsetZ - 4.4), d = any([-1, 1]), v = 0.95, T = 7.2;
            const at = t => d * (v * t - v * T * 0.5);
            const step = (t, dt) => {
                const px = at(t), yaw = d > 0 ? -Math.PI / 2 : Math.PI / 2, sw = Math.sin(t * 1.5) * 0.10, fx = d, rz = d;                    // davanti: +x se d > 0; a destra: +z
                const head = V(px + fx * 1.02, 0.085, zz + rz * (0.16 + sw)), top = V(px + fx * 0.02, 1.18, zz - rz * 0.20), g = k => head.clone().lerp(top, k);
                along(rod, head, top); mop.position.set(head.x, 0, head.z); mop.rotation.set(0, sw * 1.6, 0);
                pose(m, { x: px, z: zz, yaw, step: v * t, lean: 0.16, hp: -0.30, hy: 0.12 * Math.sin(t * 0.9), L: { at: g(0.93), el: [-0.9, -0.3, 0.3] }, R: { at: g(0.62), el: [0.8, -0.7, 0.2] } });
                rest(dt, []);
            };
            return mk({
                tag: 'PAUSA', title: _t('Si pulisce la pista'), sub: _t('Un attimo di pazienza, poi si riparte'), duration: T, resetPlayers: true,
                cam: TV.tele({ at: () => V(m.p.root.position.x + d * 0.5, 0.95, zz), size: k => 3.6 - 0.9 * ss(0.1, 0.8, k), dz: -s * 9, lag: 0.4 }),
                onEnd: () => { TV.free(); show(m, false); shown(mop, false); shown(rod, false); }
            }, [], (t, dt) => {
                if (!t) { show(m, true); shown(mop, true); shown(rod, true); away([], V(0, 0, zz), 6.5); men().forEach((p, i) => { p.velocity.set(0, 0, 0); p.mesh.position.set(-d * (5.4 + 1.5 * (i >> 1)) + d * 0.5 * (i % 2), 0, zz + s * (i % 2 ? 1.5 : -1.9 - 0.4 * (i >> 1))); p.rotationY = face(p.mesh.position.x, p.mesh.position.z, 0, zz) + (i % 3 - 1) * 0.4; p.mesh.rotation.set(0, p.rotationY, 0); }); }
                step(t, dt);
            });
        },
        plexi() {
            if (plexiDone) return null;
            // solo dove la lastra c'è davvero: tratti diritti sul bordo della pista, lontano da panchine, tavolo e panca puniti
            const hw = rinkWidth / 2, hl = rinkLength / 2, L = (HIL_FITTINGS.stats.panes || []).filter(o => o.h > 0.9 && Math.hypot(o.x1 - o.x0, o.z1 - o.z0) > 3 && (o.nx ? Math.abs(Math.abs(o.x0) - hw) < 0.6 : Math.abs(Math.abs(o.z0) - hl) < 0.6));
            const spots = []; L.forEach(o => { for (const k of [0.2, 0.35, 0.5, 0.65, 0.8]) { const X = o.x0 + (o.x1 - o.x0) * k, Z = o.z0 + (o.z1 - o.z0) * k; if (o.nx ? Math.abs(Z) > 12 : Math.abs(X) > 3.2) spots.push({ X, Z, nx: o.nx, nz: o.nz, top: HIL_BOARDS.HEIGHT + o.h }); } });
            const w = any(spots), [col, crest] = staffLook(); if (!w) return null;
            const a = person('addetto', 'attrezzista', 1.82, col('attrezzista'), crest), b = person('aiuto', 'uomo_2', 1.77, { top: 0x15171c, pants: 0x1f2937 }); if (!a || !b) return null;
            const yaw = Math.atan2(-w.nx, -w.nz), at = (r, d, y) => V(w.X - w.nz * r - w.nx * d, y || 0, w.Z + w.nx * r - w.nz * d), T = 6.6, hi = Math.min(1.98, w.top - 0.12);      // r: la loro destra, d: distanza dal vetro
            const step = (t, dt) => {
                const push = ss(1.0, 1.4, t) - ss(2.0, 2.4, t) + ss(3.2, 3.6, t) - ss(4.4, 4.8, t), tap = Math.abs(Math.sin(t * 7)) * 0.05 * ss(4.9, 5.1, t), look = ss(2.4, 2.9, t) - ss(4.0, 4.5, t), A = at(-0.42, 0.56 - 0.05 * push), B = at(0.46, 0.60);
                pose(a, { x: A.x, z: A.z, yaw: yaw - 0.08, lean: 0.10 + 0.07 * push, hp: 0.28 + 0.05 * Math.sin(t), hy: 0.12 * Math.sin(t * 0.7), L: { at: at(-0.66, 0.09, Math.min(1.62, hi)), el: [-0.9, -0.5, 0.1], wr: 0.9 }, R: { at: at(-0.16, 0.09 + tap, hi - 0.05 + 0.05 * push), el: [0.9, -0.5, 0.1], wr: 0.9 } });
                pose(b, { x: B.x, z: B.z, yaw: yaw + 0.22, lean: 0.06, hp: 0.22 * (1 - look), hy: 0.2 + 0.5 * look, L: { at: at(0.20, 0.09, hi - 0.10 - 0.08 * look), el: [-0.9, -0.5, 0.1], wr: 0.9 }, R: t > 2.2 && t < 4.6 ? null : { at: at(0.72, 0.09, 1.42), el: [0.9, -0.5, 0.1], wr: 0.8 } });
                rest(dt, []);
            };
            return mk({
                tag: 'IN ATTESA', title: _t('Si sistema il plexiglass'), sub: ARENA_CATALOG[matchConfig.arena].shortTitle, duration: T, resetPlayers: true,
                cam: TV.tele({ at: () => at(0, 0.3, 1.52), size: k => 2.6 - 0.35 * k, dz: w.nx ? 5 : -w.nz * 15, side: w.nx ? -w.nx : any([-1, 1]), y: 3.2 }), onEnd: () => { TV.free(); show(a, false); show(b, false); }
            }, [], (t, dt) => { if (!t) { plexiDone = true; show(a, true); show(b, true); away([], at(0, 0.6), 7); } step(t, dt); });
        },
        traversa(ctx) {
            const team = ctx && ctx.gk || any(['home', 'guest']), g = skaters.find(k => k.team === team && k.isGoalie && !k.pulled && k.body3D), L = men(team).slice(0, 2); if (!g || L.length < 2) return null;
            const s = team === 'home' ? 1 : -1, yaw = s > 0 ? 0 : Math.PI, gx = s * any([0.25, 0.7]), c = g.mesh.position.clone(), at = (lx, lz) => V(gx + s * lx, 0, s * (goalOffsetZ - 0.25) + s * lz), folk = [g, ...L];
            const A = at(-1.02, -0.52), B = at(0.94, -0.50);
            const step = (t, dt) => {
                const p = at(0, 0); put(g, p.x, p.z, yaw, 'gktraversa', t);
                put(L[0], A.x, A.z, face(A.x, A.z, p.x, p.z) - 0.15, t < 3 ? 'discute' : 'riposo', t); put(L[1], B.x, B.z, face(B.x, B.z, p.x, p.z) + 0.15, t < 2.8 ? 'riposo' : 'discute', t < 2.8 ? t : t - 2.8); rest(dt, folk);
            };
            return mk({
                resetPlayers: true, tag: 'DALLA PORTA', title: who(g), sub: _t('Due parole coi compagni, in attesa che si riparta'), duration: 6.2, cam: TV.tele({ at: () => V(gx, 1.22, s * goalOffsetZ - s * 0.5), size: k => 2.5 - 0.5 * ss(0.15, 0.85, k), dz: -s * 19, skip: [g], face: () => yaw }),
                onEnd: () => { TV.free(); reset(folk); g.mesh.position.copy(c); g.rotationY = yaw; g.mesh.rotation.set(0, yaw, 0); L.concat(g).forEach(k => setSkaterHockeyReadyPose(k, 0, 0)); }
            }, folk, (t, dt) => { if (!t) away(folk, V(gx, 0, s * goalOffsetZ), 5); step(t, dt); });
        },
        capannello(ctx) {
            const bad = ctx && ctx.team || any(['home', 'guest']), A = men(bad).slice(0, 2), B = men(bad === 'home' ? 'guest' : 'home').slice(0, 2), r = referees[0], r2 = referees[1]; if (A.length < 2 || B.length < 2 || !r || !r.body3D) return null;
            const c = V(clamp(faceoffSpot.x * 0.45, -5, 5), 0, clamp(faceoffSpot.z * 0.92, -21, 21)), w = any([0, 1]) * Math.PI + Math.PI / 2, folk = [r, ...A, ...B], at = (a, d) => V(c.x - Math.sin(w + a) * d, 0, c.z - Math.cos(w + a) * d);
            const spots = [[0.35, 1.05], [-0.55, 1.25], [1.45, 1.75], [2.05, 2.1]].map(k => at(...k)), ids = [['protesta', 'protesta'], ['mani_giu', 'discute'], ['discute', 'alza_naso'], ['visiera', 'riposo']], all = [...A, ...B];
            const step = (t, dt) => {
                put(r, c.x, c.z, w + 0.1 * Math.sin(t * 0.9), t < 4 ? 'afianchi' : 'aparla', t < 4 ? t : t - 4);
                all.forEach((k, i) => { const p = spots[i], go = 1 - ss(0, 1.5, t + 0.25 - i * 0.18), m = V(p.x + (p.x - c.x) * go * 0.9, 0, p.z + (p.z - c.z) * go * 0.9); put(k, m.x, m.z, i < 2 ? face(m.x, m.z, c.x, c.z) : face(m.x, m.z, spots[5 - i].x, spots[5 - i].z) + 0.4, ids[i][t < 3 ? 0 : 1], t < 3 ? t : t - 3); });
                if (r2 && r2.body3D) { const e = at(-2.3, 2.6), k = ss(0.5, 4, t), m = at(-2.3, 2.6 - 1.1 * k); put(r2, m.x, m.z, face(e.x, e.z, c.x, c.z), 'aferma', t % 2); }
                rest(dt, r2 ? folk.concat(r2) : folk);
            };
            return mk({
                tag: "L'ARBITRO", title: _t('Tutti attorno all’arbitro'), sub: _t('{0} non è d’accordo', nameOf(bad)), duration: 7.6,
                cam: TV.cut([[0.5, TV.tele({ at: () => V(c.x, 1.05, c.z), size: k => 4.1 - 0.7 * k, dz: 6, skip: folk })], [1, TV.tele({ at: () => V((spots[0].x * 1.3 + c.x) / 2.3, 1.45, (spots[0].z * 1.3 + c.z) / 2.3), size: k => 1.9 - 0.25 * k, dz: -9, skip: [A[0], r], face: () => face(spots[0].x, spots[0].z, c.x, c.z) })]])
            }, r2 && r2.body3D ? folk.concat(r2) : folk, (t, dt) => { if (!t) away(folk, c, 5); step(t, dt); });
        }
    };
    let plexiDone = false;
    PS.add('scopa', SCENES.scopa, { foul: 1, freeze: 1, any: 1 }); PS.add('plexi', SCENES.plexi, { freeze: 1, any: 1 }); PS.add('traversa', SCENES.traversa, { freeze: 2, any: 1 }); PS.add('capannello', SCENES.capannello, { foul: 2 });

    // ---------------------------------------------------------------- il mucchio alla balaustra
    function pile(g) {
        const sk = g.skater && skaters.includes(g.skater) ? g.skater : null; if (!sk || !sk.body3D || sk.isGoalie) return null;
        const mates = men(g.team).filter(k => k !== sk).slice(0, 3); if (mates.length < 2) return null;
        const G = g.team === 'home' ? -goalOffsetZ : goalOffsetZ, side = -1, bx = side * (rinkWidth / 2 - 0.72), cz = clamp(G * 0.55, -17, 17), folk = [sk, ...mates], dir = any([1, -1]);      // steso lungo la sponda, la testa verso dir
        const yaw = dir > 0 ? 0 : Math.PI;                                       // di schiena: la testa sta dietro, verso +z locale
        const at = (dx, dz) => V(bx - side * dx, 0, cz + dir * dz);
        const step = t => {
            put(sk, bx, cz, yaw, 'sotto', t);
            const a = at(0.62, 0.62); put(mates[0], a.x, a.z, face(a.x, a.z, bx, cz + dir * 0.34), 'sopra', t);
            const b = at(0.20, -1.02), up = ss(3.3, 4.1, t); if (!up) put(mates[1], b.x, b.z, face(b.x, b.z, bx + 0.05, cz), 'sopra', t + 1.1); else put(mates[1], b.x - side * 0.2 * up, b.z - dir * 0.15 * up, face(b.x, b.z, bx, cz), 'addosso_giu', t - 3.3);
            if (mates[2]) {                                                      // l'ultimo arriva pattinando a braccia alte
                const e = at(0.30, 1.52), k = clamp(t / 1.5, 0, 1), m = V(e.x - side * 4.6 * Math.pow(1 - k, 1.6), 0, e.z + dir * 1.6 * Math.pow(1 - k, 1.6));
                if (k < 1) put(mates[2], m.x, m.z, face(m.x, m.z, bx, cz + dir * 0.4), 'steccaalta1', 0.9 + t); else put(mates[2], e.x, e.z, face(e.x, e.z, bx, cz + dir * 0.5), 'addosso_giu', t - 1.5);
            }
        };
        return {
            tag: 'IL MARCATORE', title: '', sub: _t('Sommerso dai compagni'), duration: 5.6, scorerSkater: sk, resetPlayers: true, away: V(bx, 0, cz),
            cam: TV.tele({ at: () => V(bx, 0.72, cz), size: k => 3.3 - 0.9 * ss(0.05, 0.8, k), side: -side, dz: dir * 3, y: 3.6, skip: folk }),
            onStart: () => { away(folk, V(bx, 0, cz), 6); reset(folk); step(0); reset(skaters.filter(s => s.onIce)); crowdCheerTeam = g.team; crowdCheerTimer = Math.max(crowdCheerTimer, 5.6); }, update: step,
            onEnd: () => { TV.free(); crowdCheerTeam = null; reset(folk); folk.forEach(k => setSkaterHockeyReadyPose(k, 0, 0)); }
        };
    }

    // ---------------------------------------------------------------- intervista a fine partita
    function interview(s) {
        const m = person('cronista', 'uomo_3', 1.78, { top: 0xb91c1c, pants: 0x1f2937 }), mic = prop('microfono'); if (!m || !mic || !s || !s.body3D) return null;
        const c = V(0, 0, 0), a = V(c.x - 0.34, 0, c.z), b = V(c.x + 0.46, 0, c.z - 0.10), head = V(0, 0, 0); let t = 0;     // telecamera dalla parte di -z: il giocatore a sinistra nell'immagine vera, qui a destra
        const ask = T => 1 - (ss(2.7, 3.3, T) - ss(8.6, 9.2, T));                 // 1: parla lui, 0: microfono al giocatore
        if (s.stickGroup) s.stickGroup.visible = true;
        reset([s]); show(m, true); shown(mic, true); skaters.forEach(k => { if (k === s || !k.onIce && !k.isGoalie) return; const p = k.mesh.position, d = Math.hypot(p.x, p.z) || 1; if (d < 4) { p.x = p.x / d * 4; p.z = Math.abs(p.z / d * 4); } });
        return {
            update(dt) {
                t += dt; const k = ask(t % 11);
                put(s, a.x, a.z, -0.14, 'risposta', t, true); s.mesh.updateMatrixWorld(true); s.headGroup.getWorldPosition(head);
                const own = V(b.x - 0.16, 1.50, b.z - 0.24), his = V(head.x + 0.13, head.y - 0.20, head.z - 0.24), at = his.clone().lerp(own, k).add(V(0, 0, -0.06 * Math.sin(Math.PI * k)));
                pose(m, { x: b.x, z: b.z, yaw: 0.45, lean: 0.03 + 0.05 * (1 - k), twist: 0.12, hp: 0.05 * Math.sin(t * 2.3) * k + 0.04, hy: 0.50 + 0.10 * Math.sin(t * 0.8), R: { at, el: [0.5, -1, 0.2], wr: 0.4 }, L: null });
                const tip = (k > 0.5 ? V(b.x - 0.05, 1.63, b.z - 0.10) : V(head.x, head.y - 0.02, head.z - 0.1)); along(mic, m.P.handR.getWorldPosition(V(0, 0, 0)).lerp(at, 0.5), tip); mic.translateY(0.05);
            },
            view(T) { const k = ss(0, 9, T); return [V(0.16 - 0.25 * k, 1.78, -3.5 + 0.25 * k), V(0.06, 1.42, 0), 27 - 2 * k]; },
            end() { TV.free(); show(m, false); shown(mic, false); }
        };
    }

    // ---------------------------------------------------------------- tendina del replay
    const WIPE = 0.32; let el = null;
    function wipe() {
        if (!el) {
            const css = document.createElement('style');
            css.textContent = '#hil-wipe{position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden;visibility:hidden}#hil-wipe.on{visibility:visible}#hil-wipe i{position:absolute;top:-10%;bottom:-10%;left:-30%;width:160%;transform:translateX(-125%) skewX(-16deg)}#hil-wipe i:nth-child(1){background:#f6b511}#hil-wipe i:nth-child(2){background:#c8102e}#hil-wipe i:nth-child(3){background:linear-gradient(100deg,#0d1a38,#1a3060 50%,#0d1a38)}#hil-wipe img{position:absolute;left:50%;top:50%;height:min(44vh,40vw);transform:translate(-50%,-50%) scale(.4);opacity:0}#hil-wipe.on i{animation:hilWipe .78s cubic-bezier(.45,0,.55,1) both}#hil-wipe.on i:nth-child(2){animation-delay:.03s}#hil-wipe.on i:nth-child(3){animation-delay:.06s;animation-duration:.68s}#hil-wipe.on img{animation:hilWipeL .74s ease-out both}@keyframes hilWipe{0%{transform:translateX(-125%) skewX(-16deg)}38%,56%{transform:none}100%{transform:translateX(125%) skewX(-16deg)}}@keyframes hilWipeL{0%,14%{opacity:0;transform:translate(-50%,-50%) scale(.4)}40%{opacity:1;transform:translate(-50%,-50%) scale(1)}66%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}90%,100%{opacity:0;transform:translate(-50%,-50%) scale(1.5)}}@media (prefers-reduced-motion:reduce){#hil-wipe{display:none}}';
            document.head.appendChild(css); el = document.createElement('div'); el.id = 'hil-wipe'; el.innerHTML = '<i></i><i></i><i></i><img src="assets/logos/game%20badge.png" alt="">'; document.body.appendChild(el);
            el.addEventListener('animationend', e => { if (e.target === el.children[0]) el.classList.remove('on'); });
        }
        el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    window.HIL_MOMENTS = { pile, interview, wipe, WIPE, begin() { plexiDone = false; } };
})();
