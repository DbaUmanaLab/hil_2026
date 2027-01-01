// --- src/game/Ceremony.js ---
// Fine periodo e fine partita "in pista" (script classico, dopo lo script principale di index.html:
// usa i suoi globali skaters, camera, clock, gameState, matchStats, scoreHome/scoreGuest, ...).
//
//  PAUSA TRA I PERIODI ('period_break'): la telecamera resta nel palazzetto con una ripresa lenta
//  dalla balaustra, i giocatori rientrano verso le panchine e un pannello compatto in basso
//  riassume il periodo appena giocato (gol, tiri, parate, marcatori). "Inizia" fa ripartire il gioco.
//
//  FINE PARTITA ('postgame'): la festa del video (src/game/WinParty.js, gesti di WinMovesData.js). Uno pattina a
//  braccia larghe, i compagni gli arrivano addosso e si stringono tutti, panchina compresa (esce dalla porta);
//  poi il mucchio si scioglie in abbracci a due. Gli sconfitti se ne vanno a testa bassa.
//  La telecamera gira attorno al mucchio, poi inquadra l'MVP con la sua scheda.
//  "Statistiche" apre il riepilogo finale (openMatchStats), che mostra anche l'MVP.
//
//  TITOLO VINTO (la partita assegna la competizione: Competition.previewChampion): al fischio finale tutta la
//  squadra campione entra in pista (anche la panchina e il secondo portiere, dalla porta della panchina),
//  lancia caschi e bastoni per terra e fa la stessa festa, poi la premiazione: foto di squadra
//  in due file dietro lo striscione di campione con la coppa davanti e i coriandoli nei colori sociali.
(function () {
    'use strict';
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ease = k => k * k * (3 - 2 * k);

    // ------------------------------------------------------------------ interfaccia (DOM + stile)
    let ui = null;
    function ensureUi() {
        if (ui) return ui;
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = 'src/game/ceremony.css';
        document.head.appendChild(l);
        const pb = document.createElement('div');
        pb.id = 'pb-panel';
        pb.className = 'cm-hidden';
        const pg = document.createElement('div');
        pg.id = 'pg-overlay';
        pg.className = 'cm-hidden';
        document.body.append(pb, pg);
        ui = { pb, pg };
        return ui;
    }
    function clubOf(side) { return CLUB_ROSTERS[side === 'home' ? matchConfig.homeClub : matchConfig.guestClub]; }
    function colorsOf(side) {
        const c = getMatchTeamColors();
        return side === 'home' ? [c.home, c.home2] : [c.guestBar, c.guest2];
    }

    // ------------------------------------------------------------------ statistiche del periodo
    // istantanea delle statistiche all'inizio del periodo in corso (si azzera a ogni nuova partita)
    let snap = null;
    function snapshotNow() {
        return { ref: matchStats, homeShots: matchStats.homeShots, guestShots: matchStats.guestShots, homeSaves: matchStats.homeSaves, guestSaves: matchStats.guestSaves };
    }
    function periodStats() {
        if (!snap || snap.ref !== matchStats) snap = { ref: matchStats, homeShots: 0, guestShots: 0, homeSaves: 0, guestSaves: 0 };
        const goals = matchStats.scorers.filter(s => s.period === currentPeriod);
        const hg = goals.filter(s => s.team === 'home').length, gg = goals.length - hg;
        return {
            goals, hg, gg,
            hs: Math.max(hg, matchStats.homeShots - snap.homeShots), gs: Math.max(gg, matchStats.guestShots - snap.guestShots),
            hv: matchStats.homeSaves - snap.homeSaves, gv: matchStats.guestSaves - snap.guestSaves
        };
    }

    // ------------------------------------------------------------------ MVP
    let mvp = null;   // { side, skater, num, name, line, isGoalie }
    function computeMvp(winner) {
        const sides = winner ? [winner] : ['home', 'guest'];
        const cands = [];
        const winGoalIdx = winner ? Math.min(scoreHome, scoreGuest) : -1;   // la rete decisiva è la (perdente+1)-esima del vincitore
        sides.forEach(side => {
            const goals = matchStats.scorers.filter(s => s.team === side);
            const by = {};
            goals.forEach((g, i) => {
                const k = g.num + '|' + g.name;
                if (!by[k]) by[k] = { num: g.num, name: g.name, goals: 0, gwg: false, last: 0 };
                by[k].goals++;
                by[k].last = matchStats.scorers.indexOf(g);
                if (side === winner && i === winGoalIdx) by[k].gwg = true;
            });
            Object.values(by).forEach(p => {
                const sk = skaters.find(s => s.team === side && !s.isGoalie && String(s.jerseyNum) === String(p.num) && skaterFullName(s) === p.name)
                    || skaters.find(s => s.team === side && !s.isGoalie && String(s.jerseyNum) === String(p.num));
                cands.push({
                    side, skater: sk, num: p.num, name: p.name, isGoalie: false,
                    score: p.goals * 3 + (p.gwg ? 1.5 : 0) + p.last * 0.01,
                    line: (p.goals === 1 ? _t('1 gol') : _t('{0} gol', p.goals)) + (p.gwg ? ' • ' + _t('rete decisiva') : '')
                });
            });
            // ogni portiere che ha giocato, con le sue parate e i suoi gol presi
            const total = side === 'home' ? scoreGuest : scoreHome, two = benchGoalies[side] && window.HIL_GOALIE_SWAP.lines(side).length > 1;
            [skaters.find(s => s.team === side && s.isGoalie), two ? benchGoalies[side] : null].filter(Boolean).forEach(gk => {
                const saves = two ? window.HIL_GOALIE_SWAP.line(gk).sv : side === 'home' ? matchStats.homeSaves : matchStats.guestSaves;
                const against = two ? window.HIL_GOALIE_SWAP.line(gk).ga : total;
                cands.push({
                    side, skater: gk, num: gk.jerseyNum, name: skaterFullName(gk), isGoalie: true,
                    score: saves * 0.3 - against * 0.8 + (total === 0 ? 3 : 0),
                    line: `${saves === 1 ? _t('1 parata') : _t('{0} parate', saves)} • ${total === 0 ? _t('porta inviolata') : (against === 1 ? _t('1 gol subito') : _t('{0} gol subiti', against))}`
                });
            });
        });
        cands.sort((a, b) => b.score - a.score);
        return cands[0] || null;
    }

    // ------------------------------------------------------------------ movimento dei giocatori
    function glideTo(s, tx, tz, speed, dt, idle) {
        const dx = tx - s.mesh.position.x, dz = tz - s.mesh.position.z;
        const d = Math.hypot(dx, dz);
        s.mesh.rotation.z = 0;
        if (d > 0.35) {
            const v = Math.min(speed, d * 1.6);
            s.mesh.position.x += dx / d * v * dt;
            s.mesh.position.z += dz / d * v * dt;
            s.rotationY = Math.atan2(-dx, -dz);
            s.mesh.rotation.y = s.rotationY;
            s._cmStride = (s._cmStride || 0) + dt * v * 1.6;
            poseSkating(s, v, dt, Math.sin(s._cmStride) * Math.min(1, v / 4));
            return false;
        }
        if (idle) idle(); else setSkaterHockeyReadyPose(s, 0, 0);
        return true;
    }
    const ownGoalZ = side => -aiAttackDir(side) * goalOffsetZ;     // la porta difesa dalla squadra
    function benchDoor(side) { const p = getBenchSeatPosition(side, 3); return { x: rinkWidth / 2 - 1.6, z: p.z }; }

    // ------------------------------------------------------------------ telecamera
    let cam = null;     // { from: Vector3, look: Vector3, t }
    function camBlend(pos, look, dt, rate) {
        const k = 1 - Math.exp(-dt * (rate || 1.6));
        camera.position.lerp(pos, k);
        cam.look.lerp(look, k);
        camera.lookAt(cam.look);
    }
    function initCam() {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        cam = { look: camera.position.clone().addScaledVector(dir, 12), t: 0 };
    }

    // ================================================================== PAUSA TRA I PERIODI
    let pb = null;
    function startPeriodBreak() {
        ensureUi();
        gameState = 'period_break';
        if (window.gameAudio) { window.gameAudio.playStinger('period'); window.gameAudio.setCrowdIntensity(0.3); }
        const goingToOvertime = currentPeriod >= TOTAL_PERIODS;
        pb = { t: 0, t0: performance.now(), goingToOvertime };
        initCam();
        renderPeriodPanel();
        ui.pb.classList.remove('cm-hidden');
        requestAnimationFrame(() => { const b = ui.pb.querySelector('[data-pb-go]'); if (b) b.focus({ preventScroll: true }); });
    }
    function renderPeriodPanel() {
        const H = clubOf('home'), G = clubOf('guest');
        const col = getMatchTeamColors();
        const st = periodStats();
        const row = (label, h, g, th, tg) => {
            const tot = h + g, hp = tot ? Math.round(h / tot * 100) : 50;
            return `<div class="pb-row"><b>${h}</b><div class="pb-mid"><span>${label}</span><div class="pb-split">${tot ? `<i style="width:${hp}%;background:${col.home}"></i><i style="width:${100 - hp}%;background:${col.guestBar}"></i>` : ''}</div><small>${_t('totale {0} - {1}', th, tg)}</small></div><b>${g}</b></div>`;
        };
        const ord = n => (n > TOTAL_PERIODS ? _t('supplementare') : _t('{0} periodo', I18N.ord(n)));
        const scorers = st.goals.length
            ? st.goals.map(s => `<span class="pb-sc" style="--c:${s.team === 'home' ? col.home : col.guestBar}"><time>${esc(s.timeStr)}</time> ${esc(s.num)} ${esc(s.name)}</span>`).join('')
            : '<span class="pb-none">Nessun gol nel periodo</span>';
        ui.pb.innerHTML = `
            <div class="pb-card"><div class="pb-main">
                <h2>${pb.goingToOvertime ? 'Parità al termine dei tempi regolamentari' : _t('Fine {0}', ord(currentPeriod))}</h2>
                <div class="pb-score">
                    <div class="pb-team">${getClubLogoSVG(H.id, 'pb-logo')}<span>${esc(H.shortName || H.name)}</span></div>
                    <div class="pb-nums">${scoreHome}<i></i>${scoreGuest}</div>
                    <div class="pb-team is-guest"><span>${esc(G.shortName || G.name)}</span>${getClubLogoSVG(G.id, 'pb-logo')}</div>
                </div>
                <div class="pb-stats">
                    ${row('Gol', st.hg, st.gg, scoreHome, scoreGuest)}
                    ${row('Tiri in porta', st.hs, st.gs, Math.max(scoreHome, matchStats.homeShots), Math.max(scoreGuest, matchStats.guestShots))}
                    ${row('Parate', st.hv, st.gv, matchStats.homeSaves, matchStats.guestSaves)}
                </div>
                <div class="pb-scorers">${scorers}</div>
                </div><button type="button" class="pb-btn" data-pb-go data-focus><b>${pb.goingToOvertime ? 'Supplementare • golden goal' : _t('Inizia il {0} periodo', I18N.ord(currentPeriod + 1))}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg></button>
            </div>`;
        ui.pb.querySelector('[data-pb-go]').onclick = endPeriodBreak;
    }
    function updatePeriodBreak(dt) {
        if (!pb) return;
        pb.t = (performance.now() - pb.t0) / 1000;     // tempo reale: la regia non rallenta se calano gli fps
        // giocatori: chi è in pista rientra verso la propria panchina, i portieri tornano in porta
        skaters.forEach(s => {
            if (!s.isGoalie && !s.onIce) {
                setSkaterBenchPose(s, false);
                return;
            }
            if (s.isGoalie) { glideTo(s, 0, ownGoalZ(s.team) * 0.97, 3, dt); return; }
            const door = benchDoor(s.team);
            const slot = s.lineIndex != null ? s.lineIndex : 0;
            glideTo(s, door.x - (slot % 2) * 1.1, door.z + ((s._cmSeed = s._cmSeed || Math.random()) - 0.5) * 3.2, 4.2, dt);
        });
        referees.forEach(r => { glideTo(r, -rinkWidth / 2 + 1.6, r.side * 1.2, 3, dt); });
        if (typeof updateCrowd === 'function') updateCrowd(dt);
        if (typeof updateBenchStaff === 'function') updateBenchStaff(dt);
        // ripresa lenta dalla balaustra opposta alle panchine, avanti e indietro lungo la pista
        const ph = Math.sin(pb.t * 0.12);
        const z = ph * 16;
        camBlend(V(-16.5, 9.5, z + 9), V(2, 0.4, z * 0.7), dt, pb.t < 2.5 ? 1.2 : 2.2);
    }
    // ripresa (periodo dopo o supplementare) con la transizione animata (src/ui/Transitions.js)
    function endPeriodBreak() {
        if (!pb || pb.leaving) return;
        pb.leaving = true;
        if (window.HIL_TRANSITIONS) window.HIL_TRANSITIONS.play(endPeriodBreakNow);
        else endPeriodBreakNow();
    }
    function endPeriodBreakNow() {
        if (!pb) return;
        pb = null;
        ui.pb.classList.add('cm-hidden');
        snap = snapshotNow();
        currentPeriod++;
        gameTime = currentPeriod > TOTAL_PERIODS ? OVERTIME_DURATION_SECONDS : PERIOD_DURATION_SECONDS;
        updateScoreboardVisuals();
        startFaceoff();
    }

    // ================================================================== FESTA DI FINE PARTITA
    let pg = null;
    const LANE = 18.7, DOOR_X = 16.4, WALK = 3.2;          // dalla panchina: corsia, appena oltre la porta, m/s
    const turnTo = (s, yaw, dt, rate) => {
        const d = Math.atan2(Math.sin(yaw - s.rotationY), Math.cos(yaw - s.rotationY));
        s.rotationY = s.prevRotY = s.rotationY + d * (1 - Math.exp(-dt * rate)); s.leanZ = 0;
        s.mesh.rotation.set(0, s.rotationY, 0);
    };
    // squadra in festa: list = tutti i vincitori, center = dove si raccolgono (null: davanti a chi arriva per primo)
    function setupParty(list, center) {
        const P = window.HIL_WIN_PARTY, M = window.HIL_WIN_MOVES;
        if (!P || !M || !window.HIL_CLIPS || !list.length || !list.every(s => s.body3D)) return null;
        const onRink = s => Math.abs(s.mesh.position.x) < rinkWidth / 2 - 0.2, at = s => s.mesh.position;
        const rink = list.filter(onRink), field = rink.filter(s => !s.isGoalie);
        if (!field.length) return null;
        const mid = V(0, 0, 0); field.forEach(s => mid.add(at(s))); mid.multiplyScalar(1 / field.length);
        const star = mvp && field.includes(mvp.skater) ? mvp.skater : field.slice().sort((a, b) => at(a).distanceTo(mid) - at(b).distanceTo(mid))[0];
        const p0 = V(at(star).x, 0, at(star).z), C = center ? center.clone() : mid.clone();
        if (!center) {
            // il primo pattina verso i compagni; se li ha già attorno, verso il centro della pista
            if (C.distanceTo(p0) < 3.5) C.set(0, 0, 0);
            const d = C.sub(p0); C.setLength(Math.min(8.5, Math.max(4, d.length()))); C.add(p0);
            C.x = Math.max(-8, Math.min(8, C.x)); C.z = Math.max(-15, Math.min(15, C.z));
        }
        const near = (a, b) => at(a).distanceTo(p0) - at(b).distanceTo(p0);
        const doorZ = BENCH_LAYOUT[list[0].team].doorZ, seat = s => Math.abs(at(s).z - doorZ);
        const bench = list.filter(s => !onRink(s)).sort((a, b) => seat(a) - seat(b));
        const who = [star].concat(field.filter(s => s !== star).sort(near), rink.filter(s => s.isGoalie), bench);
        // chi viene dalla panchina: posto, corsia, porta; in fila, a quasi mezzo secondo l'uno dall'altro
        let out = 0;
        const from = who.map(s => {
            const p = at(s);
            if (onRink(s)) return { x: p.x - C.x, z: p.z - C.z, gk: s.isGoalie };
            const box = p.x < 0, bz = box ? penaltyBoxZ(s.team) : doorZ, lane = box ? PENALTY_DOOR_X - 0.6 : LANE, end = box ? -DOOR_X : DOOR_X;      // dalla panca puniti o dalla panchina
            const path = [[p.x, p.z], [lane, p.z], [lane, bz], [end, bz]]; let len = 0;
            const legs = path.slice(1).map((q, i) => { const l = Math.hypot(q[0] - path[i][0], q[1] - path[i][1]), a = { a: path[i], b: q, l, s: len }; len += l; return a; });
            out = Math.max(out + 0.42, 0.3 + len / WALK);
            return { x: end - C.x, z: bz - C.z, t0: out, gk: s.isGoalie, legs, len };
        });
        return { C, who, from, yaw0: star.rotationY, party: P.party({ from, goalie: who.findIndex(s => s.isGoalie && onRink(s)), top: 7.5 }) };
    }
    function partyAt(f, i, T) {
        const o = f.party.at(i, T), b = f.from[i];
        if (b.legs && T < b.t0) {
            const d = b.len - (b.t0 - T) * WALK; if (d <= 0) return null;                          // ancora seduto
            const l = b.legs.find(q => d <= q.s + q.l) || b.legs[b.legs.length - 1], k = Math.min(1, (d - l.s) / (l.l || 1)), dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1];
            return { x: l.a[0] + dx * k, z: l.a[1] + dz * k, yaw: Math.atan2(-dx, -dz), speed: WALK, clip: b.gk ? 'gkarriva' : 'arriva', t: T + i };
        }
        return Object.assign(o, { x: o.x + f.C.x, z: o.z + f.C.z });
    }
    const AISLE = 0.8, CLOSE_D = 2.7;                        // mezzo corridoio libero (radianti) e distanza della telecamera dell'MVP
    // il mucchio si scioglie lasciando libero il lato da cui si inquadra l'MVP, che alla fine si volta verso la telecamera
    function makeRoom(f, i, T) {
        const o = partyAt(f, i, T);
        if (!o || pg.angle == null || (pg.star !== 0 && i !== pg.star)) return o;
        const dT = T - f.party.loose;
        if (i === pg.star) { const k = ease(Math.min(1, Math.max(0, (dT - (i ? 1.6 : 7.2)) / 1.2))), w = pg.angle + Math.PI - o.yaw; o.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * k; return o; }
        const x = o.x - f.C.x, z = o.z - f.C.z, r = Math.hypot(x, z), b = Math.atan2(x, z) - pg.angle, e = Math.atan2(Math.sin(b), Math.cos(b));
        const k = ease(Math.min(1, Math.max(0, dT / 1.8))) * ease(Math.min(1, Math.max(0, (r - 0.8) / 0.4))), turn = Math.sign(e) * AISLE * (1 - Math.abs(e) / Math.PI) * k;
        o.x = f.C.x + Math.sin(pg.angle + e + turn) * r; o.z = f.C.z + Math.cos(pg.angle + e + turn) * r; o.yaw += turn;
        return o;
    }
    function updateParty(f, T, dt) {
        f.who.forEach((s, i) => {
            const o = makeRoom(f, i, T);
            if (!o) { if (!s.isGoalie) setSkaterBenchPose(s, true); return; }
            s.mesh.position.set(o.x, 0, o.z);
            turnTo(s, o.yaw, dt, T < 1 ? 7 : 14);
            s.velocity.set(-Math.sin(o.yaw) * o.speed, 0, -Math.cos(o.yaw) * o.speed);
            window.HIL_CLIPS.apply(s, window.HIL_WIN_MOVES[o.clip], Math.max(0, o.t)); s._stickFrame = -1;
        });
    }
    // da dove si inquadra l'MVP: di fronte quanto si può, senza nessuno in mezzo né alle spalle della telecamera
    function mvpAngle(f, i) {
        let best = 0, low = 1e9;
        for (let k = 0; k < 24; k++) {
            const a = k / 24 * Math.PI * 2; let c = 0;
            for (const T of [pg.t + 0.8, pg.t + 2.5, pg.t + 4.5]) {
                const m = partyAt(f, i, T), close = i === 0 ? 1.1 : 5, dx = Math.sin(a), dz = Math.cos(a);
                c += 0.7 * (1 + Math.cos(a - m.yaw));                                                // yaw guarda verso -Z
                f.who.forEach((_, j) => {
                    if (j === i) return; const q = partyAt(f, j, T); if (!q) return;
                    const x = q.x - m.x, z = q.z - m.z; if (Math.hypot(x, z) > close) return; const along = x * dx + z * dz, side = Math.abs(x * dz - z * dx);
                    if (along > 0.1 && along < close) c += 3 * Math.max(0, 1 - side / 0.75);
                });
                if (Math.abs(m.x + dx * 4) > rinkWidth / 2 - 1.2 || Math.abs(m.z + dz * 4) > 27) c += 6;
            }
            if (c < low) { low = c; best = a; }
        }
        return best;
    }
    // sconfitti: verso la porta della panchina a testa bassa, girando al largo dalla festa
    const AWAY = 8;                                          // metri dalla festa: la telecamera gira più stretta
    function updateLoser(s, dt) {
        const p = s.mesh.position, door = benchDoor(s.team), seed = s._cmSeed = s._cmSeed || Math.random();
        const tx = door.x - ((s.lineIndex || 0) % 2) * 1.2, tz = door.z + (seed - 0.5) * 3, d = Math.hypot(tx - p.x, tz - p.z);
        let vx = 0, vz = 0;
        if (d > 0.25) { const v = Math.min(pg.champ ? 2 : 1.3, d); vx = (tx - p.x) / d * v; vz = (tz - p.z) / d * v; }
        const gx = p.x - pg.gather.x, gz = p.z - pg.gather.z, g = Math.hypot(gx, gz) || 1;
        if (g < AWAY) { const push = Math.min(2.6, (AWAY - g) * 1.2); vx += gx / g * push - gz / g * push * 0.4; vz += gz / g * push + gx / g * push * 0.4; }
        const k = 1 - Math.exp(-dt * 2.5);                                                       // dalla velocità che aveva, senza strappi
        s.velocity.x += (vx - s.velocity.x) * k; s.velocity.z += (vz - s.velocity.z) * k;
        p.x += s.velocity.x * dt; p.z += s.velocity.z * dt; p.y = 0;
        const v = Math.hypot(s.velocity.x, s.velocity.z);
        if (v > 0.15) turnTo(s, Math.atan2(-s.velocity.x, -s.velocity.z), dt, 3);
        s._loseT = (s._loseT == null ? seed * 8 : s._loseT) + dt * (0.35 + 0.65 * Math.min(1, v));
        window.HIL_CLIPS.apply(s, window.HIL_WIN_MOVES.sconfitto, s._loseT); s._stickFrame = -1;
    }
    function startPostMatch() {
        ensureUi();
        let winner = scoreHome > scoreGuest ? 'home' : (scoreGuest > scoreHome ? 'guest' : null);
        if (!winner && matchShootout) winner = matchShootout.winner === 'home' ? 'home' : 'guest';
        mvp = computeMvp(winner);
        // la partita assegna il titolo? (prova a secco sulla competizione, la stagione non cambia)
        let champ = null;
        try {
            const C = window.Competition;
            if (winner && C && C.isMatchActive() && C.previewChampion) {
                const pr = C.previewChampion({
                    hg: scoreHome, ag: scoreGuest, type: currentMatchResultType(),
                    soWinner: matchShootout ? matchShootout.winner : null,
                    so: matchShootout ? [matchShootout.home, matchShootout.guest] : null
                });
                if (pr && pr.champion === clubOf(winner).id) champ = pr;
            }
        } catch (e) { console.warn('[festa del titolo]', e); }
        gameState = 'postgame';
        replayGoalSide = winner || 'home';            // la panchina del vincitore esulta (updateBenchStaff)
        currentGoalCelebration = GOAL_CELEBRATIONS.find(c => c.id === 'lazo') || currentGoalCelebration;
        pg = { t: 0, t0: performance.now(), winner, gather: V(0, 0, 0), confetti: 0, mvpShown: false, champ };
        skaters.forEach(s => { s._loseT = null; });
        if (winner) {
            // tutta la squadra, anche chi è in panchina e il secondo portiere
            pg.party = setupParty(championTeam(), champ ? V(0, 0, 0) : null);
            if (pg.party) pg.gather.copy(pg.party.C);
            pg.party && pg.party.who.forEach(s => { s.onIce = true; s.penaltyBox = s.waitInBox = false; s.lineChangeState = 'none'; s.party = null; });
        }
        if (puck) puck.position.set(0, -2, 0);         // il disco sparisce
        initCam();
        if (window.gameAudio) {
            window.gameAudio.playGoalHorn();
            window.gameAudio.playStinger('victory', 0.6);
            if (champ && window.gameAudio.playCrowdRoar) window.gameAudio.playCrowdRoar(1, 10);
        }
        if (champ) setupChampion();
        renderPostOverlay();
        ui.pg.classList.remove('cm-hidden');
        requestAnimationFrame(() => { const b = ui.pg.querySelector('[data-pg-go]'); if (b) b.focus({ preventScroll: true }); });
    }
    function resultNote() {
        if (matchShootout) return _t('ai rigori {0}-{1}', matchShootout.home, matchShootout.guest);
        if (currentPeriod > TOTAL_PERIODS) return _t('dopo il supplementare');
        return '';
    }
    function renderPostOverlay() {
        const W = pg.winner ? clubOf(pg.winner) : null;
        const H = clubOf('home'), G = clubOf('guest');
        const [c1] = pg.winner ? colorsOf(pg.winner) : ['#f6b511'];
        const note = resultNote();
        const mc = mvp ? clubOf(mvp.side) : null;
        ui.pg.innerHTML = `
            <div class="pg-banner" style="--c:${c1}">
                ${W ? `<div class="pg-crest">${getClubLogoSVG(W.id, 'pg-logo')}</div>` : ''}
                <div class="pg-txt"><p>${W ? (pg.champ ? esc(pg.champ.label) : 'Vittoria') : 'Pareggio'}</p><h2>${esc(W ? W.name : `${H.shortName || H.name} - ${G.shortName || G.name}`)}</h2>
                <p>${esc(H.shortName || H.name)} ${scoreHome} - ${scoreGuest} ${esc(G.shortName || G.name)}${note ? ', ' + esc(note) : ''}</p></div>
            </div>
            ${mvp ? `<div class="pg-mvp" style="--c:${colorsOf(mvp.side)[0]}">
                <div class="pg-crest">${getClubLogoSVG(mc.id, 'pg-logo')}</div>
                <div class="pg-txt"><p>${_t('MVP della partita')}</p><h2>${esc(mvp.num)} ${esc(mvp.name)}</h2><p>${mvp.isGoalie ? _t('Portiere') : _t('Giocatore di movimento')}, ${esc(mvp.line)}</p></div>
            </div>` : ''}
            <div class="pg-actions"><button type="button" class="pb-btn" data-pg-go data-focus><b>Statistiche finali</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg></button></div>`;
        ui.pg.querySelector('[data-pg-go]').onclick = endPostMatch;
    }
    function updatePostMatch(dt) {
        if (!pg) return;
        pg.t = (performance.now() - pg.t0) / 1000;
        const t = clock.getElapsed();
        const W = pg.winner;
        if (pg.party && !(pg.champ && pg.t >= CH_HUG)) updateParty(pg.party, pg.t, dt);
        const iv = pg.iv && pg.iv !== 'no' ? pg.iv : null;
        if (pg.champ) updateChampion(dt, t);
        skaters.forEach(s => {
            s.mesh.rotation.z = 0;
            if (pg.champ && s.team === W) return;          // la squadra campione la muove updateChampion
            if (W && s.team === W) {
                if (!pg.party) setSkaterHockeyReadyPose(s, 0, 0);
            } else if (!s.isGoalie && !s.onIce) {
                setSkaterBenchPose(s, false);
            } else if (W && !s.isGoalie && s.body3D && window.HIL_WIN_MOVES) {
                updateLoser(s, dt);
            } else {
                const door = W ? benchDoor(s.team) : benchDoor(s.team);
                const tx = s.isGoalie ? 0 : door.x - ((s.lineIndex || 0) % 2) * 1.2;
                const tz = s.isGoalie ? ownGoalZ(s.team) * 0.95 : door.z + ((s._cmSeed = s._cmSeed || Math.random()) - 0.5) * 3;
                glideTo(s, tx, tz, 2.2, dt, () => {
                    setSkaterHockeyReadyPose(s, 0, 0);
                    s.bodyPivot.rotation.x = W ? 0.38 : 0.1;
                });
                if (W) s.bodyPivot.rotation.x = Math.max(s.bodyPivot.rotation.x, 0.3);
            }
        });
        // arbitri: al tavolo; nella festa del titolo nell'angolo dalla parte delle panchine, fuori dalla foto
        referees.forEach(r => pg.champ
            ? glideTo(r, rinkWidth / 2 - 2.2, -24 - r.side * 1.5, 3, dt)
            : glideTo(r, -rinkWidth / 2 + 1.6, r.side * 1.2, 3, dt));
        if (W) referees.forEach(r => {                        // anche loro al largo dalla festa
            const p = r.mesh.position, x = p.x - pg.gather.x, z = p.z - pg.gather.z, g = Math.hypot(x, z) || 1;
            if (g < AWAY) { const m = Math.min(3, (AWAY - g) * 2) * dt; p.x += (x - z * 0.4) / g * m; p.z += (z + x * 0.4) / g * m; }
        });
        if (typeof updateCrowd === 'function') updateCrowd(dt);
        if (typeof updateBenchStaff === 'function') updateBenchStaff(dt);
        if (pg.champ) updateChampionStaff(t);
        // coriandoli nei colori del vincitore: solo per il titolo, non per una partita vinta
        if (W && pg.champ) {
            pg.confetti -= dt;
            if (pg.confetti <= 0 && pg.t < 40) {
                pg.confetti = 0.25;
                const cols = colorsOf(W).concat(['#ffffff', '#f6b511']).map(c => parseInt(String(c).replace('#', ''), 16));
                const p = pg.gather.clone().add(V((Math.random() - 0.5) * 7, 5 + Math.random() * 2, (Math.random() - 0.5) * 6));
                cols.forEach(c => spawnSparkParticles(p, c, 10, 5.5, true));
            }
        }
        if (typeof updateVfxParticles === 'function') updateVfxParticles(dt);
        if (pg.champ) { championCamera(dt); return; }
        // telecamera: giro attorno al mucchio, stringendo; quando si scioglie, l'MVP con la sua scheda
        if (iv) { iv.t += dt; iv.update(dt); window.HIL_TV.apply(iv.view(iv.t)); return; }
        const f = pg.party, i = f && mvp ? f.who.indexOf(mvp.skater) : -1, focusSk = i >= 0, g = pg.gather;
        if (focusSk && pg.angle == null && pg.t > f.party.loose - 0.2) { pg.angle = mvpAngle(f, i); pg.star = i; }
        if (!focusSk || pg.t < f.party.loose + 0.7) {
            const k = ease(Math.min(1, pg.t / 6)), a = 0.6 + pg.t * 0.24, r = 9.5 - 4.2 * k;
            camBlend(V(Math.max(-16.5, Math.min(16.5, g.x + Math.cos(a) * r)), 4.4 - 2.2 * k, g.z + Math.sin(a) * r), V(g.x, 1.15, g.z), dt, pg.t < 1.5 ? 1.4 : 2);
        } else {
            const p = mvp.skater.mesh.position, a = pg.angle + 0.10 * Math.sin((pg.t - f.party.loose) * 0.25);
            camBlend(V(p.x + Math.sin(a) * CLOSE_D, 1.7, p.z + Math.cos(a) * CLOSE_D), V(p.x, 1.28, p.z), dt, 1.9);
            if (!pg.mvpShown) { pg.mvpShown = true; const m = ui.pg.querySelector('.pg-mvp'); if (m) m.classList.add('is-on'); }
        }
        // dopo la scheda, spesso l'intervista a centro pista (src/game/MatchMoments.js)
        if (focusSk && !pg.iv && pg.mvpShown && window.HIL_MOMENTS && pg.t > f.party.loose + 9.5) {
            pg.iv = Math.random() < 0.7 && HIL_MOMENTS.interview(mvp.skater) || 'no';
            if (pg.iv !== 'no') { pg.iv.t = 0; }
        }
        if (!pg.mvpShown && !focusSk && pg.t > 3) { pg.mvpShown = true; const m = ui.pg.querySelector('.pg-mvp'); if (m) m.classList.add('is-on'); }
    }
    // ================================================================== TITOLO VINTO
    // Premiazione come nelle foto vere dei campioni d'Italia: striscione appoggiato sul pavimento (fascia
    // tricolore in alto, CAMPIONE D'ITALIA, competizione e stagione sotto, loghi ai lati), coppa davanti al
    // centro, squadra in tre file (davanti accovacciati appena dietro lo striscione, poi due file in piedi
    // sfalsate), braccia al cielo, medaglia al collo, bandiera sventolata dietro, sparacoriandoli, staff ai lati.
    const CH_RUSH = 4.2, CH_HUG = 10.5;            // s: fine dell'invasione, fine dell'abbraccio (poi la foto)
    const PHOTO_X = 0, SPACING = 0.62;
    const ROWS_X = [0, 0.62, 1.22];                  // profondità delle tre file (la telecamera guarda da -X)
    const BANNER_H = 0.74, BANNER_X = -0.55;
    const FLAG_COLORS = {
        IT: { dir: 'v', c: ['#009246', '#ffffff', '#ce2b37'] },
        ES: { dir: 'h', c: ['#aa151b', '#f1bf00', '#f1bf00', '#aa151b'] },
        FR: { dir: 'v', c: ['#0055a4', '#ffffff', '#ef4135'] },
        EU: { dir: 'eu', c: ['#003399', '#ffcc00'] }
    };
    function championTeam() {
        const W = pg.winner;
        const list = skaters.filter(s => s.team === W && !s.expelled);          // l'espulso è già negli spogliatoi
        const bg = typeof benchGoalies !== 'undefined' && benchGoalies[W];
        if (bg) list.push(bg);
        return list;
    }
    function setupChampion() {
        const W = pg.winner;
        const team = championTeam();
        const ch = pg.ch = { team, props: [], banner: null, trophy: null, extras: [], staff: [], cannons: [], flag: null };
        pg.gather = V(0, 0, 0);
        const country = pg.champ.country || 'IT';
        team.forEach(s => {
            const i = pg.party ? pg.party.who.indexOf(s) : -1, t0 = i >= 0 && pg.party.from[i].t0 || 0;
            s._ch = {
                throwAt: t0 + 0.5 + Math.random() * 2,     // chi viene dalla panchina, appena in pista
                seed: Math.random() * 6,
                pose: Math.floor(Math.random() * 4)        // 0 due braccia su, 1 una su, 2 applaude, 3 pugno
            };
        });
        // tre file: davanti i più bassi di statura (accovacciati), in mezzo e dietro in piedi, sfalsati di mezzo posto;
        // i portieri (più larghi) in mezzo alla seconda fila
        const byHeight = team.slice().sort((a, b) => (a.isGoalie ? 1 : 0) - (b.isGoalie ? 1 : 0) || (a.mesh.scale.y - b.mesh.scale.y));
        const n0 = Math.ceil(byHeight.length * 0.4), n1 = Math.ceil((byHeight.length - n0) / 2);
        const rows = [byHeight.slice(0, n0), byHeight.slice(n0, n0 + n1), byHeight.slice(n0 + n1)];
        const centerOut = row => { const out = []; row.forEach((s, i) => { if (i % 2) out.push(s); else out.unshift(s); }); return out; };
        rows[1] = centerOut(rows[1].slice().sort((a, b) => (b.isGoalie ? 1 : 0) - (a.isGoalie ? 1 : 0)));
        let halfSpan = 0;
        rows.forEach((row, ri) => row.forEach((s, i) => {
            const z = (i - (row.length - 1) / 2) * SPACING + (ri === 1 ? SPACING * 0.5 : 0) * (row.length % 2 ? 0 : 1);
            s._ch.photo = V(PHOTO_X + ROWS_X[ri], 0, z);
            s._ch.row = ri;
            halfSpan = Math.max(halfSpan, Math.abs(z));
        }));
        // bandiera a uno della fila dietro (vicino al centro), sparacoriandoli ai due estremi della seconda fila
        if (rows[2].length) { ch.flagger = rows[2][Math.min(rows[2].length - 1, 1)]; ch.flagger._ch.pose = 4; }
        [rows[1][0], rows[1][rows[1].length - 1]].filter((s, i, a) => s && a.indexOf(s) === i && s !== ch.flagger).forEach(s => { s._ch.pose = 5; ch.cannons.push({ s, t: Math.random() }); });
        // staff della squadra (allenatore, magazziniere) ai lati, in piedi
        if (typeof benchStaff !== 'undefined') {
            benchStaff.filter(st => !st.isProp && st.team === W).forEach((st, i) => {
                ch.staff.push({ st, z: (i % 2 ? -1 : 1) * (halfSpan + 0.85), x: PHOTO_X + ROWS_X[1] + 0.2 * (i % 2), seed: Math.random() * 6 });
            });
        }
        // striscione appoggiato sul pavimento, coppa davanti al centro
        const width = Math.max(4.4, 2 * halfSpan + 1.4);
        ch.banner = makeChampionBanner(W, pg.champ, width, country);
        ch.banner.position.set(BANNER_X, 0, 0);
        ch.banner.rotation.y = -Math.PI / 2;               // guarda verso -X (telecamera della foto)
        ch.trophy = makeTrophy();
        ch.trophy.scale.setScalar(0.95);
        ch.trophy.position.set(BANNER_X - 0.85, 0, 0);       // davanti: dal basso copre la riga sotto, non il titolo
        ch.flag = makeFlag(country);
        ch.cannons.forEach(c => { c.tube = makeCannon(); ch.extras.push(c.tube); });
        [ch.banner, ch.trophy, ch.flag].concat(ch.extras).forEach(o => { o.visible = false; scene.add(o); });
        // medaglie (al collo dalla premiazione)
        ch.medals = team.map(s => { const m = makeMedal(s, country); m.visible = false; s.bodyPivot.add(m); return m; });
    }
    // striscione da premiazione: pannello su due piedini, fascia coi colori della nazione in alto,
    // scritta grande, riga con competizione e stagione, logo della competizione a sinistra e del club a destra
    function makeChampionBanner(side, champ, width, country) {
        const grp = new THREE.Group();
        const club = clubOf(side);
        const Wc = 2048, Hc = Math.round(Wc * BANNER_H / width);
        const c = document.createElement('canvas');
        c.width = Wc; c.height = Hc;
        const g = c.getContext('2d');
        const grd = g.createLinearGradient(0, 0, 0, Hc);
        grd.addColorStop(0, '#2457b3'); grd.addColorStop(1, '#163a7c');
        g.fillStyle = grd; g.fillRect(0, 0, Wc, Hc);
        // fascia della bandiera in alto
        const fc = (FLAG_COLORS[country] || FLAG_COLORS.IT).c, band = Math.round(Hc * 0.085);
        const seg = Wc / fc.length;
        fc.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * seg, 0, seg + 1, band); });
        // pannelli dei loghi ai lati
        const panelW = Hc * 1.05;
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.fillRect(14, band + 10, panelW, Hc - band - 24); g.fillRect(Wc - 14 - panelW, band + 10, panelW, Hc - band - 24);
        const title = String(champ.label || '').toUpperCase();
        const sub = String(champ.sub || '').toUpperCase();
        const textW = Wc - 2 * panelW - 120;
        const font = (w, px) => `${w} ${px}px Montserrat, "Arial Black", sans-serif`;
        let fs = Math.round(Hc * 0.42);
        g.font = font(900, fs);
        while (g.measureText(title).width > textW && fs > 20) { fs -= 4; g.font = font(900, fs); }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#ffffff';
        g.fillText(title, Wc / 2, band + (Hc - band) * 0.38);
        if (sub) {
            let fs2 = Math.round(Hc * 0.2);
            g.font = font(800, fs2);
            const spaced = sub.split('').join(' ');
            while (g.measureText(spaced).width > textW && fs2 > 12) { fs2 -= 2; g.font = font(800, fs2); }
            g.fillStyle = '#e8f0ff';
            g.fillText(spaced, Wc / 2, band + (Hc - band) * 0.78);
        }
        const tex = new THREE.CanvasTexture(c);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        const drawLogo = (src, cx) => {
            if (!src) return;
            const img = new Image();
            img.onload = () => {
                const h = (Hc - band) * 0.78, w = Math.min(panelW * 0.9, h * img.width / Math.max(1, img.height));
                const hh = w * img.height / Math.max(1, img.width);
                g.drawImage(img, cx - w / 2, band + (Hc - band - hh) / 2, w, hh);
                tex.needsUpdate = true;
            };
            img.src = src;
        };
        drawLogo(champ.logo, 14 + panelW / 2);
        drawLogo(typeof logoSrcOf === 'function' ? logoSrcOf(club.id) : '', Wc - 14 - panelW / 2);
        const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22, roughness: 0.75 });
        const panel = new THREE.Mesh(new THREE.BoxGeometry(width, BANNER_H, 0.04), [
            new THREE.MeshStandardMaterial({ color: 0x163a7c }), new THREE.MeshStandardMaterial({ color: 0x163a7c }),
            new THREE.MeshStandardMaterial({ color: 0x163a7c }), new THREE.MeshStandardMaterial({ color: 0x163a7c }),
            mat, new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.9 })
        ]);
        panel.position.y = 0.06 + BANNER_H / 2;
        panel.castShadow = true;
        grp.add(panel);
        const foot = new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.6 });
        [-1, 1].forEach(sd => {
            const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.45), foot);
            f.position.set(sd * (width / 2 - 0.3), 0.03, -0.12);
            grp.add(f);
        });
        return grp;
    }
    function makeTrophy() {
        // oro: poco metallico e un filo emissivo, così brilla anche senza riflessi d'ambiente (grafica bassa/media)
        const gold = new THREE.MeshStandardMaterial({ color: 0xe0b84e, metalness: 0.55, roughness: 0.3, emissive: 0x4a3505, emissiveIntensity: 0.6 });
        const silver = new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.6, roughness: 0.25, emissive: 0x30343a, emissiveIntensity: 0.5 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.5 });
        const grp = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.2, 24), dark);
        base.position.y = 0.1;
        const pts = [[0.0, 0.2], [0.07, 0.2], [0.04, 0.24], [0.028, 0.34], [0.045, 0.4], [0.12, 0.44], [0.16, 0.52], [0.17, 0.6], [0.15, 0.64]]
            .map(([r, y]) => new THREE.Vector2(r, y));
        const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), silver);
        cup.material.side = THREE.DoubleSide;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 8, 28), gold);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.6;
        [-1, 1].forEach(sd => {
            const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.011, 8, 20, Math.PI * 1.2), gold);
            h.position.set(sd * 0.17, 0.54, 0);
            h.rotation.z = sd > 0 ? -Math.PI * 0.6 : Math.PI * 1.6;
            grp.add(h);
        });
        grp.add(base, cup, ring);
        grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
        return grp;
    }
    // medaglia d'oro col nastro nei colori della nazione: appesa al collo sul davanti della maglia
    function makeMedal(s, country) {
        const grp = new THREE.Group();
        const torso = s.torsoMesh && s.torsoMesh.geometry;
        if (torso && !torso.boundingBox) torso.computeBoundingBox();
        const front = s.body3D ? window.HIL_BODIES3D.CHEST : torso ? torso.boundingBox.min.z : -0.17;
        const fc = (FLAG_COLORS[country] || FLAG_COLORS.IT).c;
        const ribbon = new THREE.MeshStandardMaterial({ color: fc[0], roughness: 0.8 });
        const ribbon2 = new THREE.MeshStandardMaterial({ color: fc[fc.length - 1], roughness: 0.8 });
        [-1, 1].forEach(sd => {
            const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.005), sd < 0 ? ribbon : ribbon2);
            r.position.set(sd * 0.04, 0.55, front - 0.012);
            r.rotation.z = sd * 0.38;
            grp.add(r);
        });
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 20),
            new THREE.MeshStandardMaterial({ color: 0xe8c25a, metalness: 0.6, roughness: 0.3, emissive: 0x4a3505, emissiveIntensity: 0.6 }));
        disc.rotation.x = Math.PI / 2;
        disc.position.set(0, 0.44, front - 0.018);
        grp.add(disc);
        return grp;
    }
    // bandiera su un'asta, tela che ondeggia (vertici mossi in updateChampion)
    function makeFlag(country) {
        const spec = FLAG_COLORS[country] || FLAG_COLORS.IT;
        const c = document.createElement('canvas');
        c.width = 300; c.height = 200;
        const g = c.getContext('2d');
        if (spec.dir === 'eu') {
            g.fillStyle = spec.c[0]; g.fillRect(0, 0, 300, 200);
            g.fillStyle = spec.c[1];
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(150 + Math.cos(a) * 60, 100 + Math.sin(a) * 60, 8, 0, Math.PI * 2); g.fill(); }
        } else if (spec.dir === 'h') {
            const hs = [0.25, 0.5, 0.25]; let y = 0;
            [spec.c[0], spec.c[1], spec.c[3]].forEach((col, i) => { g.fillStyle = col; g.fillRect(0, y, 300, hs[i] * 200 + 1); y += hs[i] * 200; });
        } else spec.c.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 100, 0, 101, 200); });
        const tex = new THREE.CanvasTexture(c);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        const grp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.5, roughness: 0.4 }));
        pole.position.y = 0.95;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.7, 14, 6), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }));
        cloth.geometry.translate(0.525, 0, 0);
        cloth.position.set(0.015, 1.5, 0);
        cloth.userData.rest = cloth.geometry.attributes.position.array.slice();
        grp.add(pole, cloth);
        grp.userData.cloth = cloth;
        return grp;
    }
    function makeCannon() {
        const grp = new THREE.Group();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0xc0c4cc, metalness: 0.7, roughness: 0.3 }));
        const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.5 }));
        wrap.position.y = 0.05;
        grp.add(tube, wrap);
        return grp;
    }
    // lancio di casco o bastone: l'oggetto passa alla scena (stessa posizione nel mondo) e cade per terra
    function throwProp(obj, s, up) {
        if (!obj || !obj.parent) return null;
        scene.attach(obj);
        const fwd = V(-Math.sin(s.rotationY), 0, -Math.cos(s.rotationY));
        const p = {
            obj,
            v: fwd.multiplyScalar(1.5 + Math.random() * 1.5).add(V((Math.random() - 0.5) * 2.5, up + Math.random() * 1.8, (Math.random() - 0.5) * 2.5)),
            w: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(6 + Math.random() * 6),
            rest: false
        };
        pg.ch.props.push(p);
        return p;
    }
    const _box = new THREE.Box3(), _q = new THREE.Quaternion();
    function updateProps(dt) {
        pg.ch.props.forEach(p => {
            if (p.rest) return;
            const o = p.obj;
            p.v.y -= 9.8 * dt;
            o.position.addScaledVector(p.v, dt);
            const wl = p.w.length();
            if (wl > 1e-3) { _q.setFromAxisAngle(p.w.clone().divideScalar(wl), wl * dt); o.quaternion.premultiply(_q); }
            o.updateMatrixWorld(true);
            _box.setFromObject(o);
            if (_box.min.y < 0) {
                o.position.y -= _box.min.y;
                if (p.v.y < 0) p.v.y = -p.v.y * 0.28;
                p.v.x *= 0.6; p.v.z *= 0.6;
                p.w.multiplyScalar(0.55);
                if (Math.abs(p.v.y) < 0.35 && Math.hypot(p.v.x, p.v.z) < 0.25) {
                    // fermo: il pezzo si adagia (il bastone sdraiato, il casco appoggiato)
                    p.v.set(0, 0, 0); p.w.set(0, 0, 0);
                    p.settle = (p.settle || 0) + dt;
                    if (p.settle > 0.6) p.rest = true;
                }
            }
        });
    }
    // braccia nella foto: varie come in una foto vera (due su, una su, applauso, pugno, bandiera, sparacoriandoli)
    function posePhotoArms(s, t) {
        const c = s._ch, w = Math.sin(t * 5 + c.seed);
        const L = s.leftArmPivot, R = s.rightArmPivot, LE = s.leftElbowPivot, RE = s.rightElbowPivot;
        switch (c.pose) {
            case 1: L.rotation.set(0.35, 0, 0.12); LE.rotation.set(0.9, 0, 0); R.rotation.set(2.7 + w * 0.2, 0, -0.3); RE.rotation.set(0.15, 0, 0); break;
            case 2: { const k = Math.abs(Math.sin(t * 9 + c.seed)); L.rotation.set(1.25, 0, -0.35 + k * 0.25); R.rotation.set(1.25, 0, 0.35 - k * 0.25); LE.rotation.set(0.9, 0, 0); RE.rotation.set(0.9, 0, 0); break; }
            case 3: L.rotation.set(0.3, 0, 0.12); LE.rotation.set(0.6, 0, 0); R.rotation.set(2.2 + w * 0.35, 0, -0.2); RE.rotation.set(1.2, 0, 0); break;
            case 4: L.rotation.set(0.4, 0, 0.12); LE.rotation.set(0.7, 0, 0); R.rotation.set(2.85, 0, -0.18); RE.rotation.set(0.1, 0, 0); break;
            case 5: L.rotation.set(2.3, 0, 0.1); R.rotation.set(2.3, 0, -0.1); LE.rotation.set(0.3, 0, 0); RE.rotation.set(0.3, 0, 0); break;
            default: L.rotation.set(2.6 + w * 0.18, 0, 0.3); R.rotation.set(2.6 - w * 0.18, 0, -0.3); LE.rotation.set(0.2, 0, 0); RE.rotation.set(0.2, 0, 0);
        }
    }
    // accovacciati dietro lo striscione: ginocchia piegate, busto un po' avanti
    function poseCrouch(s) {
        if (typeof resetLegHeight === 'function') resetLegHeight(s);
        s.mesh.position.y = 0;
        s.hipGroup.position.y = 0.52;
        s.bodyPivot.rotation.set(-0.12, 0, 0);
        s.leftLegPivot.rotation.set(1.4, 0, 0.18);
        s.leftKneePivot.rotation.set(-1.75, 0, 0);
        s.rightLegPivot.rotation.set(1.4, 0, -0.18);
        s.rightKneePivot.rotation.set(-1.75, 0, 0);
    }
    function updateChampion(dt, t) {
        const ch = pg.ch;
        if (!ch) return;
        const T = pg.t;
        const photo = T >= CH_HUG;
        if (photo && !ch.photoOn) {
            ch.photoOn = true;
            [ch.banner, ch.trophy, ch.flag].concat(ch.extras, ch.medals).forEach(o => { o.visible = true; });
            // caschi e bastoni finiti dove si fa la foto: raccolti (via dall'inquadratura)
            const span = Math.max(...ch.team.map(s => Math.abs(s._ch ? s._ch.photo.z : 0))) + 1.6;
            ch.props.forEach(p => {
                const q = p.obj.position;
                if (q.x > BANNER_X - 2.2 && q.x < PHOTO_X + 2 && Math.abs(q.z) < span) { p.obj.visible = false; p.rest = true; }
            });
        }
        ch.team.forEach(s => {
            const c = s._ch;
            if (!c) return;
            s.mesh.rotation.z = 0;
            s.onIce = true;
            // casco e bastone per aria durante la corsa
            if (!c.thrown && T > c.throwAt) {
                c.thrown = true;
                throwProp(s.helmetObj, s, 3.2);
                if (s.stickGroup) { throwProp(s.stickGroup, s, 2.4); s.stickGroup = null; }
            }
            if (!photo) return;                              // fino alla foto li muove la festa (updateParty)
            // premiazione: foto di squadra dietro lo striscione, rivolti verso -X
            s.mesh.position.y = 0;
            const there = glideTo(s, c.photo.x, c.photo.z, 3.4, dt, () => {
                s.mesh.position.x += (c.photo.x - s.mesh.position.x) * Math.min(1, dt * 5);
                s.mesh.position.z += (c.photo.z - s.mesh.position.z) * Math.min(1, dt * 5);
                s.rotationY = Math.PI / 2;
                s.mesh.rotation.y = s.rotationY;
                if (c.row === 0) poseCrouch(s);
                else {
                    setSkaterHockeyReadyPose(s, 0, 0);
                    s.bodyPivot.rotation.x = 0.02;
                    // la fila dietro saltella un poco
                    if (c.row === 2) s.mesh.position.y = Math.max(0, Math.sin(t * 6 + c.seed)) * 0.06;
                }
                posePhotoArms(s, t);
            });
            c.inPlace = there;
        });
        // bandiera: nella mano alzata di chi la sventola, la tela ondeggia
        if (ch.flagger && ch.flag.visible) {
            const s = ch.flagger;
            const hand = V();
            if (s.fist) s.fist('R', hand); else s.rightHandAnchor.getWorldPosition(hand);
            ch.flag.position.set(hand.x, hand.y - 1.25, hand.z);
            ch.flag.rotation.set(0, -Math.PI / 2 + Math.sin(t * 1.3) * 0.35, Math.sin(t * 2.1) * 0.12);   // tela verso la telecamera, asta a sinistra
            const cloth = ch.flag.userData.cloth, pos = cloth.geometry.attributes.position, rest = cloth.userData.rest;
            for (let i = 0; i < pos.count; i++) {
                const x = rest[i * 3], y = rest[i * 3 + 1];
                pos.setZ(i, Math.sin(x * 6 - t * 7) * 0.07 * x + Math.sin(y * 4 + t * 3) * 0.02 * x);
            }
            pos.needsUpdate = true;
            cloth.geometry.computeVertexNormals();
        }
        // sparacoriandoli: tubo nelle mani alzate, un colpo ogni tanto verso l'alto e in avanti
        ch.cannons.forEach(cn => {
            const s = cn.s, hand = V();
            if (s.fist) s.fist('R', hand); else s.rightHandAnchor.getWorldPosition(hand);
            cn.tube.position.copy(hand).add(V(-0.05, 0.12, 0));
            cn.tube.rotation.set(0, 0, 0.35 * Math.sign(s.mesh.position.z || 1));
            if (!cn.tube.visible || !s._ch.inPlace) return;
            cn.t -= dt;
            if (cn.t <= 0) {
                cn.t = 2.2 + Math.random() * 1.5;
                const cols = colorsOf(pg.winner).concat(['#ffffff', '#f6b511', '#ce2b37', '#009246']).map(x => parseInt(String(x).replace('#', ''), 16));
                const tip = cn.tube.position.clone().add(V(0, 0.3, 0));
                cols.forEach(col => spawnSparkParticles(tip, col, 14, 6.5, true));
            }
        });
        updateProps(dt);
    }
    // staff ai lati della foto (dopo updateBenchStaff, che altrimenti li rimetterebbe in panchina)
    function updateChampionStaff(t) {
        const ch = pg && pg.ch;
        if (!ch || !ch.photoOn) return;
        ch.staff.forEach(o => {
            const st = o.st;
            st.inPhoto = true;
            st.mesh.position.set(o.x, 0, o.z);
            st.mesh.rotation.y = Math.PI / 2;
            const w = Math.sin(t * 5 + o.seed);
            if (st.rightArmPivot) st.rightArmPivot.rotation.set(2.5 + w * 0.2, 0, -0.2);
            if (st.leftArmPivot) st.leftArmPivot.rotation.set(0.2, 0, 0.1);
        });
    }
    function championCamera(dt) {
        const T = pg.t;
        if (T < CH_RUSH) {
            const a = 0.5 + T * 0.18;
            camBlend(V(Math.cos(a) * 12, 5.2, Math.sin(a) * 10), V(0, 0.9, 0), dt, T < 1 ? 1.2 : 1.8);
        } else if (T < CH_HUG) {
            const a = 1.2 + (T - CH_RUSH) * 0.3;
            camBlend(V(Math.cos(a) * 5.2, 2.5, Math.sin(a) * 5.2), V(0, 1.1, 0), dt, 1.6);
        } else {
            // come il fotografo: di fronte, all'altezza del petto, leggermente dal basso; piano avvicinamento
            const k = Math.min(1, (T - CH_HUG) / 10);
            camBlend(V(PHOTO_X - 7.8 + k * 2.6, 1.3, Math.sin(T * 0.12) * 0.4), V(PHOTO_X + 0.5, 1.1, 0), dt, 1.3);
        }
    }
    function cleanupChampion() {
        if (!pg || !pg.ch) return;
        const ch = pg.ch;
        ch.props.forEach(p => { if (p.obj.parent) p.obj.parent.remove(p.obj); });
        [ch.banner, ch.trophy, ch.flag].concat(ch.extras, ch.medals || []).forEach(o => { if (o && o.parent) o.parent.remove(o); });
        ch.staff.forEach(o => { o.st.inPhoto = false; });
        ch.team.forEach(s => { delete s._ch; });
        pg.ch = null;
    }

    function endPostMatch() {
        if (!pg) return;
        ui.pg.classList.add('cm-hidden');
        // la festa continua dietro al riepilogo finale
        openMatchStats();
    }
    // la festa si chiude quando si esce dalla partita (menu, rivincita, competizione)
    function reset() {
        cleanupChampion();
        if (pg && pg.iv && pg.iv.end) pg.iv.end();
        pg = null; pb = null; cam = null;
        if (ui) { ui.pb.classList.add('cm-hidden'); ui.pg.classList.add('cm-hidden'); }
    }

    window.Ceremony = {
        startPeriodBreak, updatePeriodBreak, startPostMatch, updatePostMatch, reset,
        getMvp: () => mvp,
        clearMvp: () => { mvp = null; snap = null; },
        isOverlayOpen: () => !!ui && (!ui.pb.classList.contains('cm-hidden') || !ui.pg.classList.contains('cm-hidden')),
        // prova della festa del titolo senza giocare una finale (console: Ceremony._testChampion('home'))
        _testChampion(side) {
            const want = side === 'guest' ? 'guest' : 'home';
            if (want === 'home' && scoreHome <= scoreGuest) scoreHome = scoreGuest + 1;
            if (want === 'guest' && scoreGuest <= scoreHome) scoreGuest = scoreHome + 1;
            const C = window.Competition;
            const saved = C && C.previewChampion, savedActive = C && C.isMatchActive;
            if (C) { C.previewChampion = () => ({ champion: clubOf(want).id, label: _t("Campione d'Italia"), sub: 'Serie A 2026/27', logo: 'assets/logos/serie_a.png', country: 'IT' }); C.isMatchActive = () => true; }
            try { startPostMatch(); } finally { if (C) { C.previewChampion = saved; C.isMatchActive = savedActive; } }
        }
    };
})();
