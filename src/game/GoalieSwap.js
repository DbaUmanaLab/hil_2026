// --- src/game/GoalieSwap.js ---
// Il cambio del portiere, come in videos/goalie swap.mp4: le scene, i conti di ciascun portiere e quando lo cambia la CPU.
//   swap_pass     chi entra pattina lungo la balaustra e tocca il guantone di chi esce (teleobiettivo dalla tribuna di fronte)
//   swap_crease   primo piano davanti alla porta, l'obiettivo si stringe: guarda in alto, abbassa la testa
//   swap_post     appoggiato alla traversa di spalle, si gira e riprende la stecca: il titolare che torna, o una pausa (pausePost)
// line(s)                conto di un portiere in questa partita: { sv: parate, ga: gol presi } (sta in matchStats.goalies)
// save(s), goal(squadra) lo aggiornano           lines(squadra)   tutti quelli che hanno giocato
// wanted()               squadre che cambiano portiere a questa interruzione (chi l'ha chiesto dalla pausa, e la CPU: cpu())
// shots(squadra)         inquadrature del cambio per la regia di index.html. Il cambio vero (swapGoalies) avviene quando parte la prima
// I gesti: src/game/GoalieSwapData.js (tools/generate_goalie_swap_moves.py).
(function () {
    const M = window.HIL_SWAP_MOVES, TV = window.HIL_TV, C = window.HIL_CLIPS, ready = !!(M && TV && C);
    const V = (x, y, z) => new THREE.Vector3(x, y, z), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const rest = (dt, skip) => { if (window.HIL_LIFE) HIL_LIFE.stand(dt, skip); }, reset = l => { if (window.HIL_POSE) l.forEach(s => HIL_POSE.reset(s)); };
    const put = (s, x, z, yaw, id, t) => {
        s.velocity.set(0, 0, 0); s.butterfly = 0; s.leanZ = 0; s.mesh.position.set(x, 0, z); s.rotationY = yaw; s.mesh.rotation.set(0, yaw, 0);
        C.apply(s, typeof id === 'string' ? M[id] : id, Math.max(0, t)); s._stickFrame = -1; if (window.HIL_POSE) s.contactFrame = HIL_POSE.frame;
        const g = id === 'gktraversa' && M[id].suolo, F = s.stickGroup && s.stickGroup.userData.frame;           // stecca in piedi accanto al portiere: la pala tocca terra
        if (g && F) { const w = 1 - ss(g[0], g[1], t); if (w > 0) { const q = s.stickGroup.quaternion, y = Math.min(F.heel.clone().applyQuaternion(q).y, F.toe.clone().applyQuaternion(q).y) + s.stickGroup.position.y + s.mesh.position.y; s.stickGroup.position.y -= (y - 0.02) * w; } }
    };
    const inOf = t => skaters.find(s => s.team === t && s.isGoalie && !s.pulled), clubOf = s => (CLUB_ROSTERS[s.clubId] || {}).name || '';

    // ---------- conti di ciascun portiere
    const line = s => { const L = matchStats.goalies = matchStats.goalies || [], n = String(s.jerseyNum), c = L.find(k => k.team === s.team && k.num === n && k.name === skaterFullName(s)); if (c) return c; const o = { team: s.team, num: n, name: skaterFullName(s), sv: 0, ga: 0 }; L.push(o); return o; };
    const save = s => { line(s).sv++; }, goal = team => { const g = inOf(team); if (g) line(g).ga++; };           // a porta vuota non lo paga nessuno
    const lines = team => (matchStats.goalies || []).filter(k => k.team === team && k.sv + k.ga > 0);
    const did = s => { const k = line(s), n = k.sv + k.ga; return n ? _t('{0} parate su {1}', k.sv, n) : _t(played.includes(s) || !benchGoalies[s.team] || s !== benchGoalies[s.team] ? 'Nessun tiro subito' : 'Dalla panchina'); };

    // ---------- la CPU: dopo almeno 4 gol, se para meno di due tiri su tre. Un cambio, più l'eventuale ritorno del titolare
    const GOALS = 4, PCT = 2 / 3; let used = 0, cpuDone = null, played = [];
    function cpu() {
        if (cpuDone === matchStats && used >= 2) return null;
        if (cpuDone !== matchStats) { cpuDone = matchStats; used = 0; }
        const team = getCpuTeam(), g = inOf(team); if (!benchGoalies[team] || !g || pendingGoalieSwap[team]) return null;
        const k = line(g); return k.ga >= GOALS && k.sv / (k.sv + k.ga) < PCT ? team : null;
    }
    // chi è già stato in porta in questa partita e rientra
    const back = s => played.includes(s);
    function wanted() {
        const c = cpu(); if (c) { used++; pendingGoalieSwap[c] = true; }
        return ['home', 'guest'].filter(t => pendingGoalieSwap[t] && benchGoalies[t]);
    }
    const swapped = (out, into) => { played = played.filter(s => skaters.includes(s) || s === benchGoalies[s.team]); const again = back(into); if (!played.includes(out)) played.push(out); if (!played.includes(into)) played.push(into); return again; };

    // ---------- scene
    const mk = (o, folk, step, first) => { let t0 = 0, on = false; return Object.assign({ resetPlayers: true, onStart: () => { if (first) first(); on = true; reset(folk); step(0, 0); }, update: (t, k, dt) => { step(t, dt || t - t0); t0 = t; }, onEnd: () => { if (!on) return; TV.free(); reset(folk); folk.forEach(s => { if (s === benchGoalies[s.team]) seatBenchGoalie(s); else setSkaterHockeyReadyPose(s, 0, 0); }); } }, o); };
    // stesso gesto, ma con testa e busto girati dall'altra parte (gli ospiti arrivano dal lato opposto)
    const turned = new Map(), other = id => { if (!turned.has(id)) { const c = M[id], m = C.mirror(c); turned.set(id, Object.assign({}, c, { tracks: Object.assign({}, c.tracks, { head: m.tracks.head, body: m.tracks.body }) })); } return turned.get(id); };
    // teleobiettivo spinto fino al primo piano: TvCamera si ferma a 5,5 gradi, qui l'inquadratura è quella chiesta
    const zoom = o => { const c = TV.tele(o); return k => { const [e, l] = c(k); return [e, l, 2 * Math.atan(o.size(k) / 2 / e.distanceTo(l)) * 180 / Math.PI]; }; };
    const S = {
        pass(team, a, b) {
            if (!a || !b || !a.body3D || !b.body3D) return null;
            const d = team === 'home' ? 1 : -1, bx = rinkWidth / 2, z0 = d * 11.4, mates = skaters.filter(s => s.team === team && s.onIce && !s.isGoalie && s.body3D).slice(0, 2);
            const TOC = 1.08, run = t => t < 0.9 ? -2.25 + 2.0 * t : -0.45 + 2.0 * (t - 0.9) + 0.62 * (t - 0.9) ** 2;       // arriva piano, tocca, poi accelera
            const step = (t, dt) => {
                const z = z0 + d * run(t), x = bx - 1.62 - 0.75 * ss(1.6, 4.2, t), y = (d > 0 ? Math.PI : 0) + d * 0.10 * ss(1.6, 2.4, t);
                const k = t - (TOC - 0.48); put(a, x, z, y, k < 0 || k > 1.2 ? 'gkpattina' : d > 0 ? 'gktocca' : 'gktoccaR', k < 0 ? t + 0.57 : k > 1.2 ? k - 1.2 + 0.55 : k);
                put(b, bx - 0.62, z0, Math.PI / 2 - d * 0.10, d > 0 ? 'gkcede' : other('gkcede'), t - (TOC - 0.80));
                mates.forEach((m, i) => { m.velocity.set(0, 0, 0); m.mesh.position.set(bx - 9.5 - i * 0.5, 0, z0 + d * (3.0 + i * 0.85)); m.rotationY = Math.PI / 2 + (i ? 0.35 : -0.45); m.mesh.rotation.set(0, m.rotationY, 0); HIL_GOAL_AFTER.play(m, i ? 'riposo' : 'attesaalta', t + i); });
                rest(dt, [a, b, ...mates]);
            };
            return mk({ tag: 'CAMBIO PORTIERE', title: '', sub: '', goalieSkater: a, swap: { on: a, off: b, onTxt: did(a), offTxt: did(b) }, duration: 4.6, cam: zoom({ at: () => { const w = ss(0.7, 1.9, step.t || 0), z = a.mesh.position.z; return V(bx - 1.5, 0.98, (z0 - d * 0.5) * (1 - w) + (z + d * 0.35) * w); }, size: k => 2.7 - 0.45 * ss(0.45, 1, k), side: -1, dz: -d * 4, y: 3.6, lag: 0.12, skip: [a, b, ...mates] }) }, [a, b, ...mates], (t, dt) => { step.t = t; step(t, dt); }, () => swapGoalies(team));
        },
        crease(team, a) {
            if (!a || !a.body3D) return null;
            const d = team === 'home' ? 1 : -1, z = d * (goalOffsetZ - 0.75), yaw = d > 0 ? 0 : Math.PI, step = (t, dt) => { put(a, 0, z, yaw + d * 0.42, 'gkconcentra', t); rest(dt, [a]); };
            return mk({ tag: 'IN PORTA', title: '', sub: `${clubOf(a)} • ${scoreHome}-${scoreGuest}`, goalieSkater: a, duration: 3.5, cam: zoom({ at: () => V(0, 1.36 + 0.10 * ss(0.05, 0.75, step.k || 0), z), size: k => (step.k = k, 1.7 - 0.72 * ss(0.05, 0.75, k)), side: -1, dz: -d * 13, y: 2.6, skip: [a], face: () => yaw }) }, [a], step);
        },
        post(team, a, tag) {
            if (!a || !a.body3D) return null;
            const d = team === 'home' ? 1 : -1, z = d * (goalOffsetZ - 0.40), out = d > 0 ? 0 : Math.PI, g = M.gktraversa.giro, x0 = -0.35;
            const step = (t, dt) => { const w = ss(g[0], g[1], t); put(a, x0, z - d * 0.30 * w, out - Math.PI * (1 - w) + d * (0.1 + 0.32 * w), 'gktraversa', t); rest(dt, [a]); };
            return mk({ tag: tag || 'IL PORTIERE', title: '', sub: `${clubOf(a)} • ${did(a)}`, goalieSkater: a, duration: 5.0, cam: zoom({ at: () => V(x0 - 0.08, 0.98 + 0.56 * ss(0.42, 0.85, step.k || 0), z), size: k => (step.k = k, 2.3 - 1.05 * ss(0.42, 0.85, k)), side: -1, dz: -d * 14, y: 2.7, skip: [a], face: () => out }) }, [a], step);
        }
    };
    function shots(team) {
        const a = benchGoalies[team], b = inOf(team); if (!ready || !a || !b) return [];
        const again = back(a), l = [S.pass(team, a, b), again ? S.post(team, a, 'TORNA IN PORTA') : S.crease(team, a)].filter(Boolean);
        if (l.length < 2) return [];
        l[0].type = 'swap_pass'; l[1].type = again ? 'swap_post' : 'swap_crease'; return l;
    }
    // in una pausa: chi ha già preso almeno 3 gol aspetta appoggiato alla traversa
    function pausePost() {
        const g = ready && skaters.filter(s => s.isGoalie && !s.pulled && s.body3D && line(s).ga >= 3).sort((a, b) => line(b).ga - line(a).ga)[0]; return g ? S.post(g.team, g) : null;
    }
    window.HIL_GOALIE_SWAP = { line, lines, save, goal, cpu, wanted, swapped, shots, pausePost, reset() { played = []; used = 0; cpuDone = null; }, types: ['swap_pass', 'swap_crease', 'swap_post'] };
})();
