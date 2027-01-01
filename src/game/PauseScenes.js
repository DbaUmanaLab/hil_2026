// --- src/game/PauseScenes.js ---
// Scene nuove delle pause, dalla finale vera, riprese con le telecamere della diretta (src/game/TvCamera.js). Si alternano a quelle
// di PauseShots.js, che le sceglie e le chiama:
//   desk      dopo un fallo: un arbitro detta al tavolo, l'altro ascolta con le mani sui fianchi, i capitani discutono (71:00)
//   hurt      chi ha subito il fallo resta carponi, l'arbitro e l'avversario aspettano, un compagno lo tira su (45:33, 85:16)
//   chat      due avversari si parlano (78:06)
//   gate      un giocatore passa davanti alla sua panchina (30:15)
//   close     primo piano col teleobiettivo di chi aspetta (30:13)
//   refwalk   l'arbitro porta il disco dalla porta al punto, poi l'inquadratura si allarga sull'ingaggio (33:36)
//   netcam    il portiere si sistema, visto da dietro la rete (72:07)
//   fans      il teleobiettivo scorre lungo una fila della tribuna
// shot(type, ctx) -> inquadratura per la regia di index.html, o null se adesso non si può. types: elenco. why(motivo): quali vanno bene
(function () {
    const AF = window.HIL_GOAL_AFTER, TV = window.HIL_TV, F = window.HIL_FINAL_MOVES; if (!AF || !TV || !F) return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const face = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)), any = l => l[Math.floor(Math.random() * l.length)], CLIPS = window.HIL_CLIPS;
    const men = team => skaters.filter(s => (!team || s.team === team) && s.onIce && !s.isGoalie && !s.penaltyBox && !s.waitInBox && !s.expelled && s.body3D);
    const cap = team => men(team).sort((a, b) => (b.isCaptain ? 1 : 0) - (a.isCaptain ? 1 : 0) || pStat(b, 'accuracy') - pStat(a, 'accuracy'))[0];
    const clubOf = s => (CLUB_ROSTERS[s.clubId] || {}).name || '', who = s => `#${s.jerseyNum} ${skaterFullName(s)}`;
    const reset = l => { if (window.HIL_POSE) l.forEach(s => window.HIL_POSE.reset(s)); };
    const put = (s, x, z, yaw, id, t, flip) => {
        s.velocity.set(0, 0, 0); s.butterfly = 0; s.leanZ = 0; s.mesh.position.set(x, 0, z); s.rotationY = yaw; s.mesh.rotation.set(0, yaw, 0);
        if (id === 'a_terra') { CLIPS.apply(s, F.seduto, t); s._stickFrame = -1; } else AF.play(s, id, t, flip);
    };
    // gli altri: lontani dalla scena, e vivi (PauseLife.js)
    const rest = (dt, skip) => { if (window.HIL_LIFE) HIL_LIFE.stand(dt, skip); };
    const away = (list, c, r) => men().forEach(s => { if (list.includes(s)) return; const p = s.mesh.position, x = p.x - c.x, z = p.z - c.z, d = Math.hypot(x, z) || 1; if (d < r) { p.x = clamp(c.x + x / d * r, -16.5, 16.5); p.z = clamp(c.z + z / d * r, -26, 26); } });
    const refsBack = () => referees.forEach(r => { const p = refFaceoffPos(r.side); r.mesh.position.set(p[0], 0, p[1]); r.velocity.set(0, 0, 0); r.rotationY = Math.atan2(p[0], p[1]); r.mesh.rotation.set(0, r.rotationY, 0); setSkaterHockeyReadyPose(r, 0, 0); });
    const mk = (o, folk, step) => {
        let t0 = 0;
        return Object.assign({ resetPlayers: true, onStart: () => { reset(folk); step(0, 0); reset(skaters.filter(s => s.onIce)); }, update: (t, k, dt) => { step(t, dt || t - t0); t0 = t; }, onEnd: () => { TV.free(); reset(folk); folk.filter(s => !referees.includes(s)).forEach(s => setSkaterHockeyReadyPose(s, 0, 0)); if (folk.some(s => referees.includes(s))) refsBack(); } }, o);
    };
    const mid = (l, y) => () => { const c = V(0, 0, 0); l.forEach(s => c.add(s.mesh.position)); c.multiplyScalar(1 / l.length); c.y = y; return c; };

    const S = {
        desk() {
            const h = cap('home'), g = cap('guest'), [r1, r2] = referees; if (!h || !g || !r1 || !r2 || !r1.body3D || !r2.body3D) return null;
            const s = TV.deskSide(), x = m => s * (rinkWidth / 2 - m), z0 = any([-0.7, 0.7]), m = any(['protesta', 'discute']), folk = [h, g, r1, r2], more = men(g.team).find(k => k !== g);
            if (more) folk.push(more);
            const [a, b] = Math.random() < 0.5 ? [h, g] : [g, h];
            const step = (t, dt) => {
                put(r1, x(0.62), z0 * 0.7, face(x(0.62), 0, x(-2), 0), 'atavolo', t);
                put(r2, x(1.0), -z0 * 0.75, face(x(1.0), -z0 * 0.75, x(2.6), -z0 * 0.2), 'afianchi', t + 1);
                put(a, x(2.35), -z0 * 1.35, face(x(2.35), -z0 * 1.35, x(0.9), -z0 * 0.7), m, t);
                put(b, x(2.5), z0 * 0.95, face(x(2.5), z0 * 0.95, x(0.8), 0), t < 3.2 ? 'mani_giu' : 'discute', t);
                if (more) put(more, x(3.6), -z0 * 2.3, face(x(3.6), -z0 * 2.3, x(1), 0), 'riposo', t);
                rest(dt, folk);
            };
            return mk({
                tag: 'AL TAVOLO', title: _t('Gli arbitri al tavolo'), sub: _t('I capitani {0} e {1} chiedono spiegazioni', skaterFullName(a), skaterFullName(b)), duration: 7.6,
                cam: TV.cut([[0.56, TV.desk({ at: () => V(x(1.55), 0.95, 0), size: k => 4 - 0.5 * k, dz: -2.4 * z0 })], [1, TV.desk({ at: mid([a, r2], 1.35), size: k => 2.1 - 0.25 * k, dz: 1.6 * z0, y: 3.2 })]])
            }, folk, step);
        },
        hurt(ctx) {
            const v = ctx && ctx.vic && men().includes(ctx.vic) ? ctx.vic : null, r = referees[0]; if (!v || !r || !r.body3D) return null;
            const mate = men(v.team).find(s => s !== v), foe = men(v.team === 'home' ? 'guest' : 'home')[0]; if (!mate || !foe) return null;
            const c = V(clamp(faceoffSpot.x * 0.6, -6, 6), 0, clamp(faceoffSpot.z * 0.7, -15, 15)), yaw = any([0.5, -0.5]) + (c.x > 0 ? Math.PI / 2 : -Math.PI / 2), f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), l = V(-f.z, 0, f.x), folk = [v, mate, foe, r], UP = 4.3;
            const at = (a, b) => c.clone().addScaledVector(f, a).addScaledVector(l, b);
            const step = (t, dt) => {
                put(v, c.x, c.z, yaw, t < UP ? 'carponi' : 'tirato_su', t < UP ? t : t - UP);
                const q = at(1.2, 0.9), w = at(0.98, -0.08), k = ss(UP - 1.6, UP - 0.5, t), m = q.lerp(w, k); put(mate, m.x, m.z, face(m.x, m.z, c.x, c.z), t < UP ? 'piegato' : 'tira_su', t < UP ? t : t - UP);
                const e = at(-0.5, 1.35); put(r, e.x, e.z, face(e.x, e.z, c.x, c.z), 'afianchi', t); const o = at(1.0, -2.4); put(foe, o.x, o.z, face(o.x, o.z, c.x, c.z), 'mani_giu', Math.min(2.9, t));
                rest(dt, folk);
            };
            const size = k => 2.3 + 1.3 * ss(0.05, 0.5, k);
            return mk({ tag: 'SI RIALZA', title: who(v), sub: _t('Un colpo duro, poi torna in piedi'), duration: UP + 3.7, away: c, cam: TV.tele({ at: () => c.clone().setY(0.75), size, skip: folk, face: () => yaw + Math.PI / 2 }) }, folk, (t, dt) => { if (!t) away(folk, c, 5); step(t, dt); });
        },
        chat() {
            const a = any(men('home')), b = any(men('guest')); if (!a || !b) return null;
            const c = V(any([-5, 5]), 0, any([-6, 6])), folk = [a, b], u = any([0, Math.PI]);
            const step = (t, dt) => {                                   // si allontanano piano dal gioco, fianco a fianco
                const z = c.z + t * 0.32 * (u ? 1 : -1), d = 0.52, y = u, sw = Math.sin(t * 0.7) * 0.1;
                put(a, c.x - d, z, y + (u ? 0.75 : -0.75) + sw, 'discute', t); put(b, c.x + d, z + 0.12, y + (u ? -0.8 : 0.8), t < 2.9 ? 'mani_giu' : 'alza_naso', t < 2.9 ? t : t - 2.9); rest(dt, folk);
            };
            return mk({ tag: 'IN PISTA', title: `${skaterFullName(a)} • ${skaterFullName(b)}`, sub: _t('Avversari, ma due parole ci stanno sempre'), duration: 5, cam: TV.tele({ at: mid(folk, 1.2), size: k => 2.1 - 0.35 * ss(0, 1, k), skip: folk, face: () => u }) }, folk, (t, dt) => { if (!t) away(folk, c, 4); step(t, dt); });
        },
        gate(ctx) {
            const team = ctx && ctx.team || any(['home', 'guest']), s = any(men(team)); if (!s) return null;
            const z0 = team === 'home' ? 12.5 : -5.5, dir = -1, x = rinkWidth / 2 - 1.15;
            const step = (t, dt) => { const z = z0 + dir * t * 1.15; put(s, x, z, dir < 0 ? 0 : Math.PI, 'panca_alta', t); rest(dt, [s]); };
            return mk({ tag: 'DALLA PANCHINA', title: who(s), sub: _t('Due parole con la panchina'), duration: 4.8, cam: TV.tele({ at: () => V(x + 0.7, 1.15, s.mesh.position.z - 0.5), size: () => 2.5, side: -1, dz: -5, skip: [s], lag: 0.4 }) }, [s], (t, dt) => { if (!t) away([s], V(x, 0, z0 - 2.5), 5); step(t, dt); });
        },
        close(ctx) {
            const L = men(ctx && ctx.team), s = any(L); if (!s) return null;
            const id = any(['visiera', 'alza_naso', 'pala', 'mani_giu']), g = Math.random() * 6.28, c = V(clamp(s.mesh.position.x, -9, 9), 0, clamp(s.mesh.position.z, -18, 18)), stats = matchStats.scorers.filter(q => q.team === s.team && q.num === s.jerseyNum).length;
            const step = (t, dt) => { const v = 0.35 * t; put(s, c.x - Math.sin(g) * v, c.z - Math.cos(g) * v, g, id, t); rest(dt, [s]); };
            return mk({ tag: 'IN PRIMO PIANO', title: who(s), sub: stats ? _t('{0} • {1} reti oggi', clubOf(s), stats) : clubOf(s), duration: 4, cam: TV.tele({ at: () => V(s.mesh.position.x, 1.42, s.mesh.position.z), size: k => 1.5 - 0.2 * k, y: 3.1, skip: [s], face: () => g }) }, [s], (t, dt) => { if (!t) away([s], c, 3); step(t, dt); });
        },
        refwalk() {
            const r = referees.find(k => k.side === -1) || referees[0]; if (!r || !r.body3D || Math.abs(faceoffSpot.z) < 5) return null;
            const G = Math.sign(faceoffSpot.z), B = refFaceoffPos(-1), a = V(-Math.sign(faceoffSpot.x || 1) * 1.6, 0, G * (goalOffsetZ - 2.4)), b = V(B[0], 0, B[1]), T = 4.2;
            const step = (t, dt) => {
                const u = clamp(t / T, 0, 1), k = u < 0.85 ? u / 0.85 * (1 - 0.12 * (1 - u)) : 1, p = a.clone().lerp(b, Math.min(1, k)), d = b.clone().sub(a).normalize();
                r.mesh.position.copy(p); r.velocity.copy(d).multiplyScalar(u < 0.85 ? a.distanceTo(b) / T : 0);
                const want = u < 0.85 ? Math.atan2(-d.x, -d.z) : face(p.x, p.z, faceoffSpot.x, faceoffSpot.z); let e = want - r.rotationY; e = Math.atan2(Math.sin(e), Math.cos(e)); r.rotationY += t ? clamp(e, -4 * dt, 4 * dt) : e; r.mesh.rotation.set(0, r.rotationY, 0);
                window.HIL_PLAYS.ref.move(r, dt, faceoffSpot.x, faceoffSpot.z); rest(dt, []);
            };
            const at = () => { const k = ss(T * 0.62, T + 1.2, step.t || 0), p = r.mesh.position; return V(p.x + (faceoffSpot.x * 0.8 - p.x) * k, 1.15 - 0.35 * k, p.z + (faceoffSpot.z - p.z) * k); };
            const run = (t, dt) => { step.t = t; step(t, dt); };
            return mk({ resetPlayers: false, tag: "L'ARBITRO", title: r.fullName || _t('Arbitro'), sub: _t('Porta il disco al punto di ingaggio'), duration: T + 1.8, cam: TV.tele({ at, size: k => 2.1 + 6.4 * ss(0.5, 1, k), dz: 8, lag: 0.35, skip: [r] }) }, [r], run);
        },
        fans() {
            const w = V(0, 0, 0), L = [];
            crowdMembers.forEach(m => { if (!m || !m.mesh || !m.mesh.visible || m.isTimekeeper || m.doorTeam) return; m.mesh.getWorldPosition(w); if (Math.abs(w.x) > rinkWidth / 2 + 1.2 && Math.abs(w.z) < 24 && !(w.x > 0 && Math.abs(w.z) < 17 && w.y < 0.5)) L.push(w.clone()); });
            // il punto con più gente attorno
            let c = null, best = 5; for (let i = 0; i < 14 && L.length; i++) { const p = any(L), n = L.filter(q => Math.sign(q.x) === Math.sign(p.x) && Math.abs(q.z - p.z) < 3 && Math.abs(q.y - p.y) < 1.2).length; if (n > best) { best = n; c = p; } }
            if (!c) return null;
            const s = Math.sign(c.x), d = any([-1, 1]); let k = 0;
            const cam = TV.tele({ at: () => V(c.x, c.y + 0.85, c.z + d * (1.6 - 3.2 * k)), size: q => 3.9 - 0.4 * q, side: -s, y: Math.max(4.1, c.y + 1.5) });
            const o = mk({ resetPlayers: false, tag: 'IL PUBBLICO', title: ARENA_CATALOG[matchConfig.arena].shortTitle, sub: `${(CLUB_ROSTERS[matchConfig.homeClub] || {}).name || ''} - ${(CLUB_ROSTERS[matchConfig.guestClub] || {}).name || ''}`, duration: 4.4, cam: q => { k = q; return cam(q); } }, [], (t, dt) => { if (!t) crowdCheerTimer = Math.max(crowdCheerTimer, 4.4); rest(dt, []); });
            return o;
        },
        netcam(ctx) {
            const team = ctx && ctx.gk || any(['home', 'guest']), g = skaters.find(s => s.team === team && s.isGoalie && !s.pulled && s.body3D); if (!g) return null;
            const s = team === 'home' ? 1 : -1, c = g.mesh.position.clone(), out = s > 0 ? 0 : Math.PI, id = any(['gksistema', 'gkrialza']), sx = any([-1, 1]);
            const step = (t, dt) => { put(g, sx * 0.75, s * (goalOffsetZ - 0.55), out + sx * 0.25, id, t); rest(dt, [g]); };
            return mk({ resetPlayers: false, tag: 'DALLA PORTA', title: who(g), sub: _t('Si rimette in posizione'), duration: 4, cam: TV.net(s, { x: -sx * 0.9 }), onEnd: () => { TV.free(); g.mesh.position.copy(c); g.rotationY = out; g.mesh.rotation.set(0, out, 0); reset([g]); setSkaterHockeyReadyPose(g, 0, 0); } }, [g], step);
        }
    };
    const WHY = { foul: ['desk', 'desk', 'hurt', 'chat', 'close'], freeze: ['refwalk', 'refwalk', 'netcam', 'close', 'chat', 'gate', 'fans'], any: ['chat', 'close', 'gate', 'netcam', 'fans'] };
    const types = Object.keys(S).map(k => 'tv_' + k); let last = [];
    // altre scene (src/game/MatchMoments.js). w: quante volte entra fra le candidate per ogni motivo
    const add = (id, fn, w) => { S[id] = fn; types.push('tv_' + id); for (const k in w) for (let i = 0; i < w[k]; i++) WHY[k].push(id); };
    const why = w => { const l = (WHY[w] || WHY.any).map(k => 'tv_' + k), f = l.filter(k => !last.includes(k)); return f.length ? f : l; };
    window.HIL_PAUSE_SCENES = { types, why, add, kit: { V, clamp, ss, face, any, men, who, reset, put, rest, away, mk, mid }, shot: (type, ctx) => S[type.slice(3)](ctx), shown(t) { last = last.concat(t).slice(-3); } };
})();
