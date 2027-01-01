// --- src/game/PauseShots.js ---
// Inquadrature delle pause viste nella partita vera (videos/game.mp4), da buildCutShot in index.html:
//   time_home | time_guest   time-out: chi è in pista va alla balaustra dall'allenatore, ripreso da dietro. Una volta per squadra
//   circle                   la squadra in cerchio attorno al suo portiere prima di ricominciare
//   ref_talk                 un giocatore chiede spiegazioni all'arbitro
// pick(motivo, squadra) -> quale mostrare in una pausa ('freeze' presa del portiere, 'foul' fallo), quasi sempre null.
// shot(type) -> inquadratura (come buildGoalShot) oppure null se ora non si può. begin(): nuova partita. Gesti: quelli già in libreria.
(function () {
    const AF = window.HIL_GOAL_AFTER; if (!AF) return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), clubId = t => (t === 'home' ? matchConfig.homeClub : matchConfig.guestClub), clubName = t => (CLUB_ROSTERS[clubId(t)] || {}).name || '';
    const done = { home: false, guest: false }, any = l => l[Math.floor(Math.random() * l.length)];
    const men = team => skaters.filter(s => s.team === team && s.onIce && !s.isGoalie && !s.penaltyBox && !s.waitInBox && !s.expelled && s.body3D).slice(0, 4);
    const keeper = team => skaters.find(s => s.team === team && s.isGoalie && !s.pulled && s.body3D);
    const face = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
    const put = (s, x, z, yaw, id, t, flip) => { s.velocity.set(0, 0, 0); s.butterfly = 0; s.mesh.position.set(x, 0, z); s.rotationY = yaw; s.mesh.rotation.set(0, yaw, 0); AF.play(s, id, t, flip); };
    const fresh = list => { if (window.HIL_POSE) list.forEach(s => window.HIL_POSE.reset(s)); };
    const end = list => { fresh(list); list.forEach(s => setSkaterHockeyReadyPose(s, 0, 0)); };

    function timeout(team) {
        const st = staffOf(team, 'coach'), list = men(team), gk = keeper(team);
        if (done[team] || !st || list.length < 3) return null;
        const c = st.mesh.position, all = gk ? list.concat(gk) : list, n = all.length, bx = rinkWidth / 2;
        // mezzo cerchio davanti all'allenatore, il portiere all'esterno
        const seat = all.map((s, i) => { const a = (i - (n - 1) / 2 + (window.HIL_COACH_SCENES && n % 2 ? 0.5 : 0)) * 0.95, z = c.z + a * 1.02, x = bx - 0.95 - 0.5 * (1 - Math.min(1, Math.abs(a) / 1.6)); return { x, z, yaw: face(x, z, c.x, c.z) }; });
        const clip = ['lento', 'attesa', 'rginocchia', 'riposo'];
        const step = t => all.forEach((s, i) => put(s, seat[i].x, seat[i].z, seat[i].yaw, s.isGoalie ? 'gkrialza' : clip[i % 4], s.isGoalie ? 9 : t + i * 0.8, i % 2 === 1));
        const own = window.HIL_COACH_SCENES && HIL_COACH_SCENES.timeout(team, all);       // allenatore, vice e riprese: src/game/CoachScenes.js
        const data = CLUB_COACHES[clubId(team)], name = data ? `${data.first || ''} ${data.last || ''}`.trim() : '';
        const base = {
            tag: 'TIME-OUT', title: clubName(team), sub: name ? _t("{0} parla alla squadra", name) : _t("L'allenatore parla alla squadra"), duration: 5.2, resetPlayers: true,
            from: [V(bx - 6.4, 2.5, c.z - 2.6), V(bx, 1.25, c.z)], to: [V(bx - 4.9, 2.15, c.z + 1.1), V(bx + 0.3, 1.35, c.z)],
            onStart: () => { done[team] = true; st.override = { id: 'point', pose: (t, rest) => STAFF_INTRO_ANIMS[Math.floor(t / 2.4) % 2 ? 'pump' : 'point'](t, rest) }; fresh(all); step(0); },
            update: step, onEnd: () => { st.override = null; end(all); }
        };
        if (!own) return base;
        delete base.from; delete base.to;
        return Object.assign(base, { duration: own.duration, cam: own.cam, onStart: () => { done[team] = true; fresh(all); step(0); own.onStart(); }, update: t => { step(t); own.update(t); }, onEnd: () => { own.onEnd(); end(all); } });
    }
    function circle() {
        const team = Math.random() < 0.5 ? 'home' : 'guest', gk = keeper(team), list = men(team); if (!gk || list.length < 3) return null;
        const G = ownEnd(team) * goalOffsetZ, o = G > 0 ? -1 : 1, cz = G + o * 3.0, R = 1.12, n = list.length + 1;
        // il portiere dalla parte della porta, gli altri attorno, tutti chinati verso il centro
        const seat = list.map((s, i) => { const a = (i + 1) / n * Math.PI * 2, x = Math.sin(a) * R, z = cz - o * Math.cos(a) * R; return { x, z, yaw: face(x, z, 0, cz) }; }), gz = cz - o * (R + 0.12);
        const step = t => { list.forEach((s, i) => put(s, seat[i].x, seat[i].z, seat[i].yaw, i % 2 ? 'piegato' : 'rginocchia', t + i * 0.7, i > 1)); put(gk, 0, gz, face(0, gz, 0, cz), 'gkrialza', 9); };
        const all = list.concat(gk);
        return {
            tag: 'LA SQUADRA', title: clubName(team), sub: _t('Due parole attorno al portiere'), duration: 4.6, resetPlayers: true,
            orbit: { c: V(0, 0.95, cz), r: 4.1, y: 1.55, a0: Math.atan2(o, 0.9), a1: Math.atan2(o, -0.5) },
            onStart: () => { fresh(all); step(0); }, update: step, onEnd: () => end(all)
        };
    }
    let asker = null, lastAt = -1;
    function refTalk() {
        const ref = referees.find(r => r.side === -1) || referees[0], team = asker || (Math.random() < 0.5 ? 'home' : 'guest'), list = men(team); if (!ref || !ref.body3D || !list.length) return null;
        const s = list.find(k => k.isCaptain || k.captain) || list[0], x = -5.6, z = 0, d = 1.15;
        const step = t => { put(ref, x, z - d / 2, face(x, z - d / 2, x, z + d / 2), 'aparla', t); put(s, x, z + d / 2, face(x, z + d / 2, x, z - d / 2), t < 2.2 ? 'daparla' : 'lento', t < 2.2 ? t : t - 2.2); };
        return {
            tag: "L'ARBITRO", title: ref.fullName || _t('Arbitro'), sub: _t('#{0} {1} chiede spiegazioni', s.jerseyNum, skaterFullName(s)), duration: 4.4, resetPlayers: true,
            from: [V(x + 3.5, 1.75, 1.3), V(x, 1.3, 0)], to: [V(x + 2.7, 1.65, 0.3), V(x, 1.35, 0)],
            onStart: () => { fresh([ref, s]); step(0); }, update: step,
            onEnd: () => {
                end([s]); fresh([ref]); const rp = refFaceoffPos(ref.side); ref.mesh.position.set(rp[0], 0, rp[1]);
                ref.rotationY = Math.atan2(rp[0], rp[1]); ref.mesh.rotation.set(0, ref.rotationY, 0); setSkaterHockeyReadyPose(ref, 0, 0);
            }
        };
    }
    const NEW = () => window.HIL_PAUSE_SCENES;             // scene nuove dalla finale, con le telecamere della diretta
    let ctx = null;
    function shot(type) { if (type.startsWith('tv_')) return NEW().shot(type, ctx); return type === 'time_home' ? timeout('home') : type === 'time_guest' ? timeout('guest') : type === 'circle' ? circle() : type === 'ref_talk' ? refTalk() : null; }
    let coachAt = -1, mopSeen = false, mopDue = 0;
    // chi pulisce la pista: una volta a partita, alla prima pausa dopo un momento a caso (fra il 1' e il 30' di gioco)
    const mop = () => !mopSeen && clockAt() >= mopDue && !!NEW() && NEW().types.includes('tv_scopa');
    const clockAt = () => (currentPeriod - 1) * 1200 + 1200 - gameTime;
    // di solito quello di chi è sotto
    function coachType(team) { const t = team || (scoreHome !== scoreGuest && Math.random() < 0.65 ? (scoreHome < scoreGuest ? 'home' : 'guest') : Math.random() < 0.5 ? 'home' : 'guest'); return (Math.random() < 0.6 ? 'coach_player_' : 'coach_team_') + t; }
    // quali sono adatte adesso: il time-out lo chiama chi è sotto, o chiunque nel finale
    function pool() {
        const last = currentPeriod >= TOTAL_PERIODS, out = ['circle', 'ref_talk'], at = clockAt();
        if (NEW()) out.push(...new Set(NEW().why('any').filter(k => k !== 'tv_scopa')));
        // l'allenatore con un giocatore o con la panchina: una ogni tanto, mai due di fila
        if (window.HIL_COACH_SCENES && (coachAt < 0 || at - coachAt > 260)) out.push(coachType());
        if (!done.home && (scoreHome < scoreGuest || last)) out.push('time_home');
        if (!done.guest && (scoreGuest < scoreHome || last)) out.push('time_guest');
        return out;
    }
    // durante una pausa: quale inquadratura, o null. Mai due ravvicinate (almeno 3 minuti di cronometro)
    function pick(why, team) {
        const at = clockAt();
        if (mop()) { asker = null; return 'tv_scopa'; }
        if (lastAt >= 0 && Math.abs(at - lastAt) < 130) return null;
        const L = window.HIL_LIFE && HIL_LIFE.plan; ctx = { team, vic: why === 'foul' && L ? L.vic : null, gk: why === 'freeze' && L && L.g ? L.g.team : null };
        const p = pool(), late = at > 900, time = p.find(k => k.startsWith('time_')); let type = null;
        if (late && time && Math.random() < 0.35) type = time;
        else if (window.HIL_COACH_SCENES && (coachAt < 0 || at - coachAt > 260) && Math.random() < 0.22) type = coachType(why === 'foul' ? team : null);
        else if (why === 'foul' ? Math.random() < 0.4 : Math.random() < 0.2) type = why === 'foul' ? 'ref_talk' : 'circle';
        // quasi metà delle volte una delle scene nuove al posto di niente o di quelle di sempre (mai al posto del time-out)
        if (NEW() && !(type && /^(time|coach)_/.test(type)) && Math.random() < (why === 'foul' ? 0.6 : 0.42)) type = any(NEW().why(why).filter(k => k !== 'tv_scopa')) || type;
        asker = type === 'ref_talk' ? team : null; if (type) lastAt = at; return type;
    }
    window.HIL_PAUSE_SHOTS = { shot, pool, pick, mop, shown(type) { ctx = null; if (type === 'tv_scopa') mopSeen = true; if (NEW() && type.startsWith('tv_')) NEW().shown(type); if (type.startsWith('coach_')) coachAt = lastAt = clockAt(); }, begin() { if (window.HIL_MOMENTS) HIL_MOMENTS.begin(); coachAt = -1; mopSeen = false; mopDue = 60 + Math.random() * 1740; done.home = done.guest = false; asker = null; lastAt = -1; }, types: ['time_home', 'time_guest', 'circle', 'ref_talk'].concat(window.HIL_PAUSE_SCENES ? HIL_PAUSE_SCENES.types : []) };
})();
