// --- src/game/GoalAftermath.js ---
// Dopo il gol: la squadra che lo subisce reagisce, e le inquadrature nuove prima dell'ingaggio (window.HIL_GOAL_AFTER).
//   begin()              a ogni gol (handleGoal): si riparte da capo
//   react(s, dt)         un giocatore o il portiere battuto durante l'esultanza degli altri. true se ha scritto posizione e posa
//   shot(type, g)        'goal_beaten' | 'goal_seat' | 'goal_coach_down' | 'goal_ref_center' | 'goal_ref_wait' (vedi buildGoalShot in index.html)
//   frame(G)             dal sistema della porta di GoalScenes.js (origine sulla linea, +z verso il campo) alla pista
// I gesti sono in GoalMovesData.js, chi fa cosa in GoalScenes.js.
(function () {
    const S = window.HIL_GOAL_SCENES, M = window.HIL_GOAL_MOVES; if (!S || !M) return;
    const CLIP = Object.assign({}, window.HIL_WIN_MOVES, window.HIL_MATCH_MOVES, window.HIL_FINAL_MOVES, window.HIL_SCENE_MOVES, window.HIL_EDERA_MOVES, M, { seduto: window.HIL_FOUL_MOVES && window.HIL_FOUL_MOVES.seduto_panca });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const turnTo = (s, yaw, rate, dt) => { const d = wrap(yaw - s.rotationY); s.rotationY += Math.sign(d) * Math.min(Math.abs(d), rate * dt); };
    const lookAt = (s, x, z) => Math.atan2(-(x - s.mesh.position.x), -(z - s.mesh.position.z));
    function frame(G) {
        const g = Math.sign(G);
        return { x: x => -g * x, z: z => G - g * z, yaw: a => g > 0 ? a + Math.PI : a, inX: x => -g * x, inZ: z => (G - z) * g, at(x, y, z) { return V(this.x(x), y, this.z(z)); } };
    }
    function play(s, id, t, flip) { const c = CLIP[id]; window.HIL_CLIPS.apply(s, flip ? window.HIL_CLIPS.mirror(c) : c, Math.max(0, t)); s._stickFrame = -1; if (window.HIL_POSE) s.contactFrame = window.HIL_POSE.frame; }

    // ---------------------------------------------------------------- reazioni in pista
    let plan = null;
    const goalOf = team => ownEnd(team) * goalOffsetZ;        // la porta difesa
    function makePlan(team) {
        const G = goalOf(team), F = frame(G), who = new Map();
        const list = skaters.filter(s => s.team === team && s.onIce && !s.isGoalie && !s.penaltyBox && !s.waitInBox && !s.expelled)
            .sort((a, b) => Math.hypot(a.mesh.position.x, a.mesh.position.z - G) - Math.hypot(b.mesh.position.x, b.mesh.position.z - G));
        const gk = skaters.find(s => s.team === team && s.isGoalie && !s.pulled), rest = [1, 2, 3, 4].sort(() => Math.random() - 0.5);
        list.forEach((s, i) => {
            const far = Math.hypot(s.mesh.position.x, s.mesh.position.z - G), goes = gk && gk.body3D && far < 15 && (i === 0 || i === 1 && Math.random() < 0.4);
            who.set(s, { t: -0.35 * Math.random(), kind: goes ? (i === 0 ? 0 : 5) : rest[i % 4], side: F.inX(s.mesh.position.x) < 0 ? -1 : 1, near: goes, there: false });
        });
        const near = [...who.values()].filter(r => r.near);
        if (near.length > 1) near[1].side = -near[0].side;                       // uno per parte
        if (gk) who.set(gk, { t: 0 });
        return { team, G, F, gk, who };
    }
    function react(s, dt) {
        if (!s.body3D || !window.HIL_CLIPS) return false;
        if (!plan || plan.team !== s.team) plan = makePlan(s.team);
        const r = plan.who.get(s), F = plan.F, P = s.mesh.position; if (!r) return false;
        r.t += dt;
        if (s.isGoalie) {
            s.butterfly = 0; s.goalBrace = null; s.velocity.multiplyScalar(Math.exp(-7 * dt)); P.addScaledVector(s.velocity, dt);
            turnTo(s, F.yaw(Math.PI), 3, dt); s.mesh.rotation.y = s.rotationY;
            const [id, t] = S.step(S.GOALIE, r.t); play(s, id, t); return true;
        }
        const R = S.REACT[r.kind], gk = plan.gk; let id, t, flip = false;
        if (r.t < 0) { id = 'lento'; t = 1; s.velocity.multiplyScalar(Math.exp(-1.8 * dt)); }
        else if (r.near && r.t > 0.9) {
            // va dal portiere: prima ci arriva scivolando, poi il gesto
            const a = (r.kind === 0 ? 0.80 : 0.56) * r.side, gx = F.inX(gk.mesh.position.x) + Math.sin(a) * R.near, gz = F.inZ(gk.mesh.position.z) + Math.cos(a) * R.near;
            const dx = F.x(gx) - P.x, dz = F.z(gz) - P.z, d = Math.hypot(dx, dz);
            if (!r.there && d > 0.12) {
                const v = Math.min(4.2, 0.5 + d * 1.6), k = 1 - Math.exp(-5 * dt);
                s.velocity.x += (dx / d * v - s.velocity.x) * k; s.velocity.z += (dz / d * v - s.velocity.z) * k;
                turnTo(s, d > 1.2 ? Math.atan2(-dx, -dz) : lookAt(s, gk.mesh.position.x, gk.mesh.position.z), 4.5, dt); id = 'lento'; t = r.t;
            } else {
                if (!r.there) { r.there = true; r.t0 = r.t; }
                s.velocity.multiplyScalar(Math.exp(-9 * dt)); turnTo(s, F.yaw((r.kind === 0 ? 0.62 : 0.56) * r.side), 4, dt);
                [id, t] = S.step(R.steps[0][0] === 'incredulo' ? R.steps.slice(1) : R.steps, r.t - r.t0); flip = r.side < 0;
            }
        } else {
            const steps = r.near ? [['incredulo', 9]] : R.steps; [id, t] = S.step(steps, r.t);
            if (id === 'lento') {                                                // se ne va piano verso il centro
                const y = Math.atan2(P.x, P.z); turnTo(s, y, 1.6, dt); const k = 1 - Math.exp(-1.5 * dt);
                s.velocity.x += (-Math.sin(s.rotationY) * 1.8 - s.velocity.x) * k; s.velocity.z += (-Math.cos(s.rotationY) * 1.8 - s.velocity.z) * k;
            } else { s.velocity.multiplyScalar(Math.exp(-1.8 * dt)); if (s.velocity.length() < 3) turnTo(s, lookAt(s, 0, plan.G), 1.8, dt); }
        }
        P.addScaledVector(s.velocity, dt);
        // non uno dentro l'altro
        skaters.forEach(o => {
            if (o === s || !o.onIce && (!o.isGoalie || o.pulled) || o.penaltyBox) return;
            const x = P.x - o.mesh.position.x, z = P.z - o.mesh.position.z, d = Math.hypot(x, z), min = o === gk && r.near ? 0.8 : 0.95;
            if (d > 0.01 && d < min) { const k = Math.min(min - d, 3 * dt) / d; P.x += x * k; P.z += z * k; }
        });
        constrainToCurvedRink(P, s.velocity, 0.72, 0.35); collideSkaterWithGoals(s, dt, false);
        s.mesh.rotation.y = s.rotationY; play(s, id, t, flip); return true;
    }

    // ---------------------------------------------------------------- inquadrature
    const put = (s, x, z, yaw, id, t) => { s.velocity.set(0, 0, 0); s.mesh.position.set(x, 0, z); s.rotationY = yaw; s.mesh.rotation.set(0, yaw, 0); play(s, id, t); };
    const fresh = list => { if (window.HIL_POSE) list.forEach(s => window.HIL_POSE.reset(s)); };
    function shot(type, g) {
        const team = g.team, other = team === 'home' ? 'guest' : 'home';
        const idOf = t => t === 'home' ? matchConfig.homeClub : matchConfig.guestClub, clubName = t => (CLUB_ROSTERS[idOf(t)] || {}).name || '';
        // la squadra battuta davanti alla sua porta: il portiere in ginocchio, un compagno va da lui
        if (type === 'goal_beaten') {
            const gk = skaters.find(s => s.team === other && s.isGoalie), F = frame(goalOf(other));
            const men = skaters.filter(s => s.team === other && s.onIce && !s.isGoalie && !s.penaltyBox && !s.waitInBox && !s.expelled).slice(0, 4);
            if (!gk || !gk.body3D || !men.length || men.some(s => !s.body3D)) return null;
            const who = { portiere: gk }; ['a', 'c', 'd', 'b'].forEach((k, i) => { if (men[i]) who[k] = men[i]; });
            const step = t => S.subito(t + 0.9).forEach(([k, p]) => { if (who[k]) put(who[k], F.x(p.x), F.z(p.z), F.yaw(p.yaw), p.clip, p.t); });
            return {
                tag: 'GOL SUBÌTO', title: '', sub: clubName(other), duration: 4.4, goalieSkater: gk, resetPlayers: true,
                from: [F.at(-1.5, 1.75, 5.2), F.at(.45, .85, .8)], to: [F.at(-.75, 1.45, 4.0), F.at(.55, .8, .9)],
                onStart: () => { fresh(Object.values(who)); step(0); }, update: step,
                onEnd: () => { fresh(Object.values(who)); setSkaterHockeyReadyPose(gk, 0, 0); }
            };
        }
        // il marcatore in panchina, due compagni gli passano davanti e gli battono sul casco
        if (type === 'goal_seat') {
            const sk = g.skater && skaters.includes(g.skater) ? g.skater : null, mates = benchMatesOf(team);
            if (!sk || !sk.body3D || sk.isGoalie || mates.length < 5 || mates.some(s => !s.body3D)) return null;
            const slot = 3, seat = getBenchSeatPosition(team, slot), sit = mates.filter(s => Math.abs(s.benchSlot - slot) === 1), walk = mates.filter(s => !sit.includes(s)).sort((a, b) => Math.abs(a.benchSlot - slot) - Math.abs(b.benchSlot - slot)).slice(0, 2);
            const staff = benchStaff.filter(st => !st.isProp && st.team === team); let seen = [];
            const step = t => {
                S.bench(t).forEach(([k, p]) => {
                    const s = { marcatore: sk, uno: walk[0], due: walk[1] }[k]; if (!s) return;
                    put(s, seat.x + p.z, seat.z - p.x, p.yaw + Math.PI / 2, p.clip, p.t);
                });
                sit.forEach((s, i) => { const q = getBenchSeatPosition(team, s.benchSlot); put(s, q.x, q.z, Math.PI / 2 + (q.z > seat.z ? .12 : -.12), 'seduto', t + 1.7 + i * 1.4); });
            };
            return {
                tag: 'IL MARCATORE', title: '', sub: _t('I complimenti dei compagni in panchina'), duration: 4.8, scorerSkater: sk, resetPlayers: true,
                from: [V(16.3, 1.75, seat.z - 1.0), V(19.9, 1.12, seat.z)], to: [V(16.9, 1.6, seat.z + .5), V(19.9, 1.14, seat.z)],
                onStart: () => { seen = staff.map(st => st.mesh.visible); staff.forEach(st => { st.mesh.visible = false; }); fresh([sk, ...mates]); step(0); }, update: step,
                onEnd: () => { staff.forEach((st, i) => { st.mesh.visible = seen[i]; }); fresh([sk, ...mates]); placeBenchSkatersImmediate(); }
            };
        }
        // l'allenatore della squadra battuta
        if (type === 'goal_coach_down') {
            const st = staffOf(other, 'coach'), body = st && st.mesh.userData.person3D, p = body && body.person; if (!p) return null;
            const P = p.pivots, data = CLUB_COACHES[idOf(other)], name = data ? `${data.first || ''} ${data.last || ''}`.trim() : '', c = st.mesh.position, head = V(c.x, 1.5, c.z);
            let was = null, upd = null, rig = P.hip; while (rig.parent) rig = rig.parent === st.mesh ? { parent: null, updateMatrixWorld() { p.root.updateMatrixWorld(true); } } : rig.parent;      // i perni stanno in un gruppo fuori dalla scena
            return {
                tag: TEAM_DATA.coachTag(idOf(other)), title: name || _t(TEAM_DATA.coachLabel(idOf(other))), sub: _t('Non ha gradito • {0}', clubName(other)), duration: 5.2,
                from: [V(c.x - 2.1, 1.72, c.z + .8), head], to: [V(c.x - 1.6, 1.64, c.z + .3), head],
                onStart: () => {
                    if (window.HIL_COACH) HIL_COACH.release(st);
                    st.override = { id: 'battuto', pose: (t, rest) => ({ rx: rest.rx, rz: rest.rz || 0, lx: rest.lx, lz: rest.lz || 0, body: 0, head: 0 }) };
                    // per questa inquadratura il corpo segue i perni del gesto e non le braccia dello staff
                    was = Object.keys(P).map(k => [P[k], P[k].quaternion.clone()]); upd = p.skeleton.update;
                    p.skeleton.update = function () { rig.updateMatrixWorld(true); THREE.Skeleton.prototype.update.call(this); }; S.coach(P, 0);
                },
                update: t => S.coach(P, t),
                onEnd: () => { if (upd) { p.skeleton.update = upd; was.forEach(([o, q]) => o.quaternion.copy(q)); upd = null; } st.override = null; }
            };
        }
        // l'arbitro a centro pista: mani sui fianchi e annuncio, oppure piegato sulle ginocchia in attesa
        if (type === 'goal_ref_center' || type === 'goal_ref_wait') {
            const ref = referees.find(r => r.side === (type === 'goal_ref_wait' ? 1 : -1)) || referees[0]; if (!ref || !ref.body3D) return null;
            const wait = type === 'goal_ref_wait', clip = wait ? 'rginocchia' : 'rannuncia', x = -5.6, y = wait ? 1.0 : 1.3, yaw = -Math.PI / 2;
            return {
                tag: "L'ARBITRO", title: ref.fullName || _t('Arbitro'), sub: wait ? _t('Aspetta la ripresa del gioco') : _t('Convalida la rete'), duration: wait ? 3.8 : 5.6,
                from: [V(x + 2.6, y + .3, wait ? -1.1 : 1.0), V(x, y, 0)], to: [V(x + 1.9, y + .15, wait ? -.4 : .3), V(x, y, 0)],
                onStart: () => { fresh([ref]); put(ref, x, 0, yaw, clip, 0); }, update: t => put(ref, x, 0, yaw, clip, t),
                onEnd: () => {
                    const rp = refFaceoffPos(ref.side); fresh([ref]); ref.mesh.position.set(rp[0], 0, rp[1]);
                    ref.rotationY = Math.atan2(rp[0], rp[1]); ref.mesh.rotation.set(0, ref.rotationY, 0); setSkaterHockeyReadyPose(ref, 0, 0);
                }
            };
        }
        return null;
    }
    window.HIL_GOAL_AFTER = { begin() { plan = null; }, react, shot, frame, play };
})();
