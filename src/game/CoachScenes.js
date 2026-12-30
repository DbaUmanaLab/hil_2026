// --- src/game/CoachScenes.js ---
// Inquadrature ravvicinate degli allenatori (window.HIL_COACH_SCENES), con i gesti di src/game/CoachMoves.js visti nella partita
// vera (videos/game.mp4).
//   intro.pick(items)            presentazione prima della partita: due stacchi per allenatore, mai gli stessi per le due squadre
//   intro.start(it) / update(it, t, dt, camera) -> { look } / end(it)
//   shot(type)                   'coach_player_home|guest' parla con un giocatore seduto, 'coach_team_home|guest' parla alla panchina
//   timeout(team, all, step)     le due riprese del time-out, usate da src/game/PauseShots.js
//   goal(team)                   dopo il gol: l'allenatore, composto
(function () {
    const C = window.HIL_COACH, AF = window.HIL_GOAL_AFTER; if (!C) return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
    const fovKeep = { v: null };
    // focale stretta per i primi piani; si rimette a posto alla fine
    function lens(f) { if (fovKeep.v === null) fovKeep.v = camera.fov; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } }
    function unlens() { if (fovKeep.v !== null) { camera.fov = fovKeep.v; camera.updateProjectionMatrix(); fovKeep.v = null; } }
    const H = V(0, 0, 0), eye = V(0, 0, 0);
    const homeZ = st => (st._cr ? st._cr.home.z : st.mesh.position.z);
    const rinkPoint = (z, t) => eye.set(4 + Math.sin(t * 0.7) * 3, 0.7, z * 0.4 + Math.sin(t * 0.45 + 1) * 5);
    const idOf = team => (team === 'home' ? matchConfig.homeClub : matchConfig.guestClub), nameOf = team => { const d = CLUB_COACHES[idOf(team)]; return d ? `${d.first || ''} ${d.last || ''}`.trim() : ''; };
    const clubOf = team => (CLUB_ROSTERS[team === 'home' ? matchConfig.homeClub : matchConfig.guestClub] || {}).name || '';
    const near = (team, z, d) => C.seated(team).filter(s => s.body3D && Math.abs(s.mesh.position.z - z) < d).sort((a, b) => Math.abs(a.mesh.position.z - z) - Math.abs(b.mesh.position.z - z));
    // giocatore seduto che ascolta, girato verso chi gli parla
    function listen(s, x, z, t) {
        if (!AF) return; const p = s.mesh.position, a = Math.atan2(-(x - p.x), -(z - p.z)), d = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
        s.rotationY = Math.PI / 2 + Math.max(-0.45, Math.min(0.45, d)); s.mesh.rotation.set(0, s.rotationY, 0); s.velocity.set(0, 0, 0); AF.play(s, 'seduto', 0.75 + 0.7 * Math.sin(t * 0.8));      // solo la parte calma del gesto: ascolta
    }
    // la stecca di chi ascolta finirebbe davanti al viso dell'allenatore: è appoggiata per terra
    const sticks = (list, on) => list.forEach(s => { if (s.stickGroup) s.stickGroup.visible = on; });
    const fresh = list => { if (window.HIL_POSE) list.forEach(s => window.HIL_POSE.reset(s)); };

    // ---------------------------------------------------------------- presentazione: niente saluti, l'allenatore è già dentro la partita
    // ogni stacco: start(st, z) mette il gesto, view(st, z, k, t) dà la ripresa [pos, look, focale]
    const PART = 2.8;
    const CUTS = {
        // mano sul mento, guarda la pista (35:05)
        mento: { start: (st, z) => C.act(st, 'mento', { x: C.STAND_X, z, yaw: C.RINK, look: rinkPoint(z, 0), now: true, u: 1 }), view: (st, z, k) => [V(17.95 + 0.1 * k, 1.64, z - 0.72 + 0.34 * k), V(18.9, 1.62, z), 32] },
        // appoggiato alla balaustra: guarda giù, poi alza gli occhi (35:13)
        balaustra: { start: (st, z) => C.act(st, 'balaustra', { x: C.LEAN_X, z, yaw: C.RINK, look: 'giu', now: true, u: 1 }), step: (st, z, t) => { if (st._cr.cue) st._cr.cue.look = t < 1.0 ? 'giu' : rinkPoint(z, t).clone(); }, view: (st, z, k) => { C.head(st, H); return [V(16.95 + 0.12 * k, 1.42, z + 0.62 - 0.3 * k), V(H.x, 1.5, z), 32]; } },
        // braccio teso verso la pista, ripreso da dietro la spalla (69:52)
        indica: { start: (st, z) => C.act(st, 'tasca', { x: C.STAND_X, z, yaw: C.RINK, look: rinkPoint(z, 0), now: true, u: 1 }), step: (st, z, t, dt, it) => { if (t >= 0.25 && !it.done) { it.done = true; C.act(st, 'indica_dx', { look: rinkPoint(z, 0).clone() }); } }, view: (st, z, k) => [V(19.75 - 0.08 * k, 1.78, z - 0.95 + 0.12 * k), V(18.35, 1.52, z - 0.12), 44] },
        // mani dietro la schiena, poi si sale fino al viso (14:27)
        dietro: { start: (st, z) => C.act(st, 'dietro', { x: C.STAND_X, z, yaw: C.RINK, look: rinkPoint(z, 0), now: true, u: 1 }), view: (st, z, k) => { const e = ease(Math.min(1, k * 1.25)); return [V(mix(19.75, 19.2, e), mix(1.2, 1.7, e), z + mix(0.62, 1.05, e)), V(18.92, mix(1.08, 1.64, e), z), 36]; } },
        // di profilo, si passa la mano sul collo (35:18)
        collo: { start: (st, z) => C.act(st, 'conserte', { x: C.STAND_X, z, yaw: C.RINK, look: rinkPoint(z, 0), now: true, u: 1 }), step: (st, z, t, dt, it) => { if (t >= 0.3 && !it.done) { it.done = true; C.act(st, 'collo', { look: rinkPoint(z, 0).clone() }); } }, view: (st, z, k) => [V(18.05 + 0.1 * k, 1.68, z - 1.0 + 0.1 * k), V(18.9, 1.6, z), 32] },
        // chinato su un giocatore seduto, ripreso oltre la spalla di chi ascolta (18:52, 35:20)
        parla: {
            can: (team, z) => near(team, z, 3.4)[0],
            start: (st, z, it) => { const s = it.pal = near(st.team, z, 3.4)[0], p = C.beside(st.team, s); it.palAt = p; sticks([s], false); C.act(st, 'china', Object.assign({ look: C.faceOf(s), now: true, u: 1 }, p)); fresh([s]); listen(s, p.x, p.z, 1); },
            step: (st, z, t, dt, it) => listen(it.pal, it.palAt.x, it.palAt.z, 1 + t),
            view: (st, z, k, t, it) => { const s = it.pal.mesh.position, d = Math.sign(it.palAt.z - s.z) || 1; C.head(st, H); return [V(20.36, 1.5, s.z + d * (0.92 - 0.1 * k)), V(mix(H.x, s.x, 0.12), H.y - 0.08, mix(H.z, s.z, 0.12)), 42]; }
        }
    };
    const intro = {
        d: PART * 2,
        pick(items) {
            const list = Object.keys(CUTS).sort(() => Math.random() - 0.5);
            items.forEach(it => {
                const z = homeZ(it.staff), ok = list.filter(n => !CUTS[n].can || CUTS[n].can(it.team, z)); it.cuts = ok.slice(0, 2); it.cuts.forEach(n => list.splice(list.indexOf(n), 1)); it.part = -1;
            });
        },
        update(it, t, dt) {
            const st = it.staff, z = homeZ(st), i = Math.min(it.cuts.length - 1, Math.floor(t / PART)), c = CUTS[it.cuts[i]], u = t - i * PART;
            if (it.part !== i) { it.part = i; it.done = false; c.start(st, z, it); }
            if (c.step) c.step(st, z, u, dt, it);
            const v = c.view(st, z, Math.min(1, u / PART), u, it); lens(v[2]); camera.position.copy(v[0]); camera.lookAt(v[1]); return v[1];
        },
        end(it) { unlens(); C.free(it.staff, true); if (it.pal) { sticks([it.pal], true); fresh([it.pal]); setSkaterBenchPose(it.pal, false); it.pal.rotationY = Math.PI / 2; it.pal.mesh.rotation.set(0, Math.PI / 2, 0); } it.part = -1; }
    };

    // ---------------------------------------------------------------- durante la partita
    // l'allenatore chinato su un giocatore: di profilo lungo la panchina, poi il suo viso da vicino, poi chi ascolta
    function withPlayer(team) {
        const st = staffOf(team, 'coach'); if (!st || !st.mesh.userData.person3D || !AF) return null;
        const z0 = homeZ(st), list = near(team, z0, 4.4); if (!list.length) return null;
        const s = list[Math.floor(Math.random() * Math.min(3, list.length))], P = s.mesh.position, at = C.beside(team, s), d = Math.sign(at.z - P.z) || 1, seed = Math.random() * 40, back = Math.random() < 0.5, D = 6.4; let done = false;
        const other = staffOf(team, 'equipment'), name = nameOf(team);
        return {
            tag: TEAM_DATA.coachTag(idOf(team)), title: name || _t(TEAM_DATA.coachLabel(idOf(team))), sub: _t('Parla con #{0} {1}', s.jerseyNum, skaterFullName(s)), duration: D, resetPlayers: true,
            cam: k => {
                const t = k * D; C.head(st, H);
                if (t < 2.5) { lens(38); const e = t / 2.5; return [V(18.36, 1.58, P.z - d * (1.95 - 0.3 * e)), V(19.35, 1.2, P.z + d * 0.12)]; }
                if (t < 4.7) { lens(34); const e = (t - 2.5) / 2.2; return [V(20.36, 1.5, P.z + d * (0.95 - 0.1 * e)), V(mix(H.x, P.x, 0.1), H.y - 0.07, mix(H.z, P.z, 0.1))]; }
                lens(32); const e = (t - 4.7) / 1.7; return [V(18.32, 1.5, P.z - d * (0.72 - 0.12 * e)), V(P.x - 0.1, 1.16, P.z)];
            },
            onStart: () => { done = false; sticks([s], false); fresh([s]); C.act(st, 'china', Object.assign({ look: C.faceOf(s), now: true, u: 1, seed }, at)); if (other) C.act(other, 'conserte', { x: C.STAND_X + 0.1, z: P.z - d * 3.6, yaw: C.RINK, look: 'pista', now: true, u: 1 }); listen(s, at.x, at.z, 1); },
            update: (t, k, dt) => {
                listen(s, at.x, at.z, 1 + t);
                // a metà una pacca sulla spalla, o il braccio che mostra il punto in pista
                if (t >= 4.6 && !done) { done = true; if (back) C.act(st, 'spalla', { look: C.faceOf(s), hand: V(P.x - 0.12, 1.02, P.z + d * 0.2) }); else C.act(st, 'parla', { look: C.faceOf(s) }); }
            },
            onEnd: () => { unlens(); sticks([s], true); C.free(st, true); if (other) C.free(other, true); fresh([s]); placeBenchSkatersImmediate(); }
        };
    }
    // parla a tutta la panchina: da dietro le teste dei giocatori, poi il viso da vicino
    function withTeam(team) {
        const st = staffOf(team, 'coach'); if (!st || !st.mesh.userData.person3D || !AF) return null;
        const z0 = homeZ(st), list = near(team, z0 + (team === 'home' ? 1.4 : -1.4), 3.6); if (list.length < 3) return null;
        const zs = list.map(s => s.mesh.position.z), zc = (Math.min(...zs) + Math.max(...zs)) / 2, x = 18.62, D = 6.6, seed = Math.random() * 40, name = nameOf(team), d = Math.random() < 0.5 ? 1 : -1;
        const steps = [[0, 'parla'], [2.3, 'scandisce'], [4.3, 'parla_una']]; let n = 0;
        const eyeOn = t => C.faceOf(list[Math.floor(t / 1.5 + seed) % list.length]);
        return {
            tag: 'IN PANCHINA', title: clubOf(team), sub: name ? _t('{0} parla alla squadra', name) : _t("L'allenatore parla alla squadra"), duration: D, resetPlayers: true,
            cam: k => {
                const t = k * D; C.head(st, H);
                if (t < 2.6) { lens(48); const e = t / 2.6; return [V(20.42, 1.78, zc + d * (1.75 - 0.35 * e)), V(18.7, 1.5, zc)]; }
                if (t < 4.7) { lens(30); const e = (t - 2.6) / 2.1; return [V(20.4, 1.7, zc - d * (0.75 - 0.2 * e)), V(H.x, H.y - 0.08, H.z)]; }
                lens(42); const e = (t - 4.7) / 1.9; return [V(17.1, 1.95, zc + d * (1.5 - 0.3 * e)), V(19.4, 1.25, zc - d * 0.2)];
            },
            onStart: () => { n = 0; sticks(list, false); fresh(list); C.act(st, 'parla', { x, z: zc, yaw: C.BENCH, look: eyeOn(0), now: true, u: 1, seed }); list.forEach((s, i) => listen(s, x, zc, 1 + i * 1.3)); },
            update: t => {
                list.forEach((s, i) => listen(s, x, zc, 1 + i * 1.3 + t));
                if (n < steps.length - 1 && t >= steps[n + 1][0]) C.act(st, steps[++n][1], { seed });
                if (st._cr && st._cr.cue) st._cr.cue.look = eyeOn(t);
            },
            onEnd: () => { unlens(); sticks(list, true); C.free(st, true); fresh(list); placeBenchSkatersImmediate(); }
        };
    }
    // time-out: chinato sulla balaustra, spiega, indica; il vice accanto con la mano sul mento
    function timeout(team, all) {
        const st = staffOf(team, 'coach'); if (!st || !st.mesh.userData.person3D) return null;
        const z = homeZ(st), vice = staffOf(team, 'equipment'), D = 9.2, seed = Math.random() * 40, vz = z + (team === 'home' ? 1.05 : -1.05), dir = team === 'home' ? 1 : -1;
        const steps = [[0, 'spiega'], [3.0, 'balaustra'], [5.2, Math.random() < 0.5 ? 'indica_dx' : 'indica_sx'], [7.6, 'scandisce']]; let n = 0;
        const face = i => { const s = all[i % all.length].mesh.position; return V(s.x, 1.55, s.z); };
        return {
            duration: D,
            cam: k => {
                const t = k * D; C.head(st, H);
                if (t < 3.0) { lens(38); const e = t / 3; return [V(14.7 + 0.4 * e, 1.86, z - dir * (0.2 - 0.2 * e)), V(18.4, 1.42, z + dir * 0.12)]; }
                if (t < 5.2) { lens(42); const e = (t - 3) / 2.2; return [V(17.42, 1.46, z - dir * (0.22 - 0.16 * e)), V(H.x, H.y - 0.09, H.z)]; }
                lens(46); const e = (t - 5.2) / 4, sd = steps[2][1] === 'indica_dx' ? -1 : 1; return [V(20.4, 1.95, z + sd * (1.05 - 0.2 * e)), V(17.9, 1.42, z)];
            },
            onStart: () => { n = 0; C.act(st, 'spiega', { x: C.LEAN_X, z, yaw: C.RINK, look: null, now: true, u: 1, seed }); if (vice) C.act(vice, 'mento', { x: C.STAND_X, z: vz, yaw: C.RINK, look: face(0), now: true, u: 2, seed: seed + 5 }); },
            update: t => {
                if (n < steps.length - 1 && t >= steps[n + 1][0]) { n++; C.act(st, steps[n][1], n < 2 ? {} : { x: C.STAND_X - 0.12 }); }
                const cue = st._cr && st._cr.cue; if (cue) cue.look = n === 0 ? null : n === 2 ? V(2, 1.6, z + (steps[2][1] === 'indica_dx' ? -9 : 9)) : face(Math.floor(t / 1.3));
                if (vice && vice._cr.cue) { vice._cr.cue.look = face(Math.floor(t / 2.7) + 1); if (t > 5.4 && vice._cr.cue.id === 'mento') C.act(vice, 'conserte', {}); }
            },
            onEnd: () => { unlens(); C.free(st, true); if (vice) C.free(vice, true); }
        };
    }
    // dopo il gol della sua squadra: un pugno breve o pochi applausi, da vicino
    function goal(team) {
        const st = staffOf(team, 'coach'); if (!st || !st.mesh.userData.person3D) return null; const z = homeZ(st), first = Math.random() < 0.5 ? 'pugno' : 'applaude'; let done = false;
        return {
            duration: 4.2, cam: k => { C.head(st, H); lens(34); return [V(17.35 + 0.15 * k, 1.66, z - 0.85 + 0.5 * k), V(18.88, 1.5, z)]; },
            onStart: () => { done = false; C.act(st, first, { x: C.STAND_X, z, yaw: C.RINK, look: rinkPoint(z, 0).clone(), now: true, u: 0 }); },
            update: t => { if (!done && t > (first === 'pugno' ? 1.6 : 3.2)) { done = true; C.act(st, first === 'pugno' ? 'applaude' : 'fianchi', {}); } },
            onEnd: () => { unlens(); C.free(st, true); }
        };
    }
    function shot(type) { const team = type.endsWith('home') ? 'home' : 'guest'; return type.startsWith('coach_player') ? withPlayer(team) : type.startsWith('coach_team') ? withTeam(team) : null; }
    window.HIL_COACH_SCENES = { intro, shot, timeout, goal, CUTS, types: ['coach_player_home', 'coach_player_guest', 'coach_team_home', 'coach_team_guest'] };
})();
