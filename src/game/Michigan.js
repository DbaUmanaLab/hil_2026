// --- src/game/Michigan.js ---
// Il gol alla Michigan: chi ha il disco dietro la porta lo raccoglie sulla lama e lo infila sotto la traversa (window.HIL_MICHIGAN).
//   begin()              nuova partita: si sorteggia se questa è una di quelle, poco più di una su dieci, in cui la Michigan può capitare.
//                        Al massimo una a partita, di chiunque; nelle altre da dietro la porta parte un tiro normale
//   can(s)               la partita la prevede (left), s ha il disco, è dietro la porta avversaria e ha spazio
//   start(s)             parte il gesto. Se va a segno lo decidono precisione del tiratore e portiere
//   skater(s, dt)        in updateSkaters: true se ha mosso s (il tiratore, il portiere sul palo, un difensore)
//   puck(dt)             in updatePuck: true finché il disco lo porta il gesto
// Percorso e gesti: GoalScenes.js e GoalMovesData.js. active: il gesto in corso.
(function () {
    const S = window.HIL_GOAL_SCENES, M = window.HIL_GOAL_MOVES, A = window.HIL_GOAL_AFTER; if (!S || !M || !A) return;
    const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const HIT = S.T_HIT - S.CARRY, LEN = S.secs('michigan'), IN = 0.09;          // IN: secondi dal rilascio in cui il disco passa la linea
    const enemyGoal = s => s.team === 'home' ? -goalOffsetZ : goalOffsetZ, foes = s => skaters.filter(o => o.team !== s.team && o.onIce && !o.isGoalie && !o.penaltyBox);
    const CHANCE = 0.13;       // non sempre poi capita l'occasione: ne esce circa una ogni dieci partite
    let m = null, left = 0;
    function begin() { m = null; left = Math.random() < CHANCE ? 1 : 0; }
    function can(s) {
        if (m || left <= 0 || !s || !s.body3D || s.isGoalie || gameState !== 'playing' || goalCooldown || s.stunTimer > 0 || currentPuckCarrier !== s || carrierHoldTimer <= 0) return false;
        const F = A.frame(enemyGoal(s)), x = F.inX(s.mesh.position.x), z = F.inZ(s.mesh.position.z);
        if (z > (Math.abs(x) > 2.1 ? -0.6 : -0.95) || z < -4.2 || Math.abs(x) > 4.6) return false;
        return !foes(s).some(o => Math.hypot(o.mesh.position.x - s.mesh.position.x, o.mesh.position.z - s.mesh.position.z) < 0.6);
    }
    function start(s) {
        left = 0;
        const F = A.frame(enemyGoal(s)), x = F.inX(s.mesh.position.x), vx = F.inX(s.velocity.x), side = Math.abs(vx) > 1 ? Math.sign(vx) : x > 0 ? -1 : 1;
        const gk = skaters.find(o => o.team !== s.team && o.isGoalie && !o.pulled) || null, p = S.michigan(S.CARRY);
        const near = foes(s).map(o => [o, Math.hypot(o.mesh.position.x - s.mesh.position.x, o.mesh.position.z - s.mesh.position.z)]).filter(q => q[1] < 6).sort((a, b) => a[1] - b[1])[0];
        const skill = 0.5 * pEff(s, 'accuracy', 0.5) / (gk ? pEff(gk, 'reflexes', 0.3) : 1);
        const lead = Math.min(1, Math.max(0, Math.abs(x - side * p.x) - 0.8) / 4);   // da lontano arriva prima alla porta portando il disco
        const p0 = S.michigan(S.CARRY - lead);
        m = { s, F, side, gk, lead, t: -lead, foe: near ? near[0] : null, goal: Math.random() < Math.max(0.2, Math.min(0.75, skill)), dx: x - side * p0.x, dz: F.inZ(s.mesh.position.z) - p0.z, yaw: s.rotationY, from: puck.position.clone(), out: false };
        s.shootAnim = 0; s.shotT = null; lastScoringSkater = s;
        if (s.team === 'home') matchStats.homeShots++; else matchStats.guestShots++;
        return true;
    }
    const stop = () => { if (m && window.HIL_POSE) m.s.poseSnap = null; m = null; };
    function skater(s, dt) {
        if (!m) return false;
        if (gameState !== 'playing' || m.s.stunTimer > 0) { if (!m.out && gameState === 'playing') { currentPuckCarrier = null; carrierHoldTimer = 0; puckPhysics.velocity.set(0, 0, 0); } stop(); return false; }
        const { F, side } = m, rdt = dt / (gamePace || 1);
        if (s === m.s) {
            m.t += rdt;
            if (m.t >= LEN) { stop(); return false; }
            const p = S.michigan(S.CARRY + m.t), q = S.michigan(S.CARRY + m.t + 1 / 60), k = 1 - ss(-m.lead, HIT * 0.7, m.t), yaw = F.yaw(side * p.yaw);
            const x = F.x(side * p.x + m.dx * k), z = F.z(p.z + m.dz * k);
            s.velocity.set((F.x(side * q.x) - F.x(side * p.x)) * 60, 0, (F.z(q.z) - F.z(p.z)) * 60);
            s.mesh.position.set(x, 0, z); s.rotationY = m.yaw + wrap(yaw - m.yaw) * ss(0, 0.28, m.t + m.lead); s.mesh.rotation.set(0, s.rotationY, 0);
            A.play(s, 'michigan', p.t, side < 0); s.prevSpeed = s.velocity.length(); return true;
        }
        if (s === m.gk && s.body3D && m.t < HIT + 0.35) {                      // chiude il palo da terra: sopra resta scoperto
            const P = s.mesh.position, k = 1 - Math.exp(-6 * dt); s.velocity.set(0, 0, 0);
            P.x += (F.x(side * 0.95) - P.x) * k; P.z += (F.z(0.42) - P.z) * k; P.y = 0;
            s.rotationY += wrap(F.yaw(Math.PI - side * 0.1) - s.rotationY) * k; s.mesh.rotation.set(0, s.rotationY, 0);
            A.play(s, 'gkpalo', Math.max(0, m.t + 0.4), side < 0); s.butterfly = 1; return true;
        }
        if (s === m.foe && s.body3D && !s.isHuman && s.stunTimer <= 0 && m.t > 0.15) {      // non arriva in tempo: si allarga con la stecca stesa
            s.velocity.multiplyScalar(Math.exp(-3 * dt)); s.mesh.position.addScaledVector(s.velocity, dt);
            constrainToCurvedRink(s.mesh.position, s.velocity, 0.75, 0.4); collideSkaterWithGoals(s, dt, false);
            const P = m.s.mesh.position; s.rotationY += wrap(Math.atan2(-(P.x - s.mesh.position.x), -(P.z - s.mesh.position.z)) - s.rotationY) * (1 - Math.exp(-6 * dt));
            s.mesh.rotation.set(0, s.rotationY, 0); A.play(s, 'copre', m.t); return true;
        }
        return false;
    }
    const at = new THREE.Vector3();
    function onPath(t) { const [x, y, z] = S.michigan(S.CARRY + t).puck; return at.set(m.F.x(m.side * x), y, m.F.z(z)); }
    function drive() {
        if (!m || m.out) return false;
        const { t, F, side, s } = m; if (gameState !== 'playing') return false;
        puckPhysics.velocity.set(0, 0, 0); puckReleaseCooldown = 0.3;           // nessuno lo raccoglie dalla lama
        if (t < HIT) {
            currentPuckCarrier = s; carrierHoldTimer = 0.3;
            const p = S.michigan(S.CARRY + t), k = 1 - ss(-m.lead, HIT * 0.7, t);
            onPath(t); at.x += F.x(m.dx * k); at.z += F.z(m.dz * k) - F.z(0);
            puck.position.copy(m.from).lerp(at, ss(0, 0.16, t + m.lead)); puckPrevPos.copy(puck.position); return true;
        }
        currentPuckCarrier = null; carrierHoldTimer = 0;
        if (m.goal) {
            puck.position.copy(onPath(t));
            if (t < HIT + IN) { puckPrevPos.copy(puck.position); return true; }
            m.out = true; puckPrevPos.copy(puck.position); lastScoringSkater = s; puckPhysics.velocity.set(F.x(-side * 1.2), -0.6, F.z(-2.2) - F.z(0));
            handleGoal(s.team);
            const c = GOAL_CELEBRATIONS.find(q => q.id === 'tende'); if (c) currentGoalCelebration = c;
            return true;
        }
        // parata: guantone o palo, il disco torna in gioco
        puck.position.copy(onPath(HIT)); puckPrevPos.copy(puck.position); m.out = true; puckReleaseCooldown = 0.15;
        puckPhysics.velocity.set(F.x(side * (2 + Math.random() * 3)), 1.2, F.z(5 + Math.random() * 3) - F.z(0));
        if (m.gk) { m.gk.saveCooldown = 0.5; HIL_GOALIE_SWAP.save(m.gk); if (m.gk.team === 'home') matchStats.homeSaves++; else matchStats.guestSaves++; }
        if (window.gameAudio) { if (Math.random() < 0.5 && window.gameAudio.playSave) window.gameAudio.playSave(); else window.gameAudio.playPuckHit(0.8); }
        return true;
    }
    window.HIL_MICHIGAN = { begin, can, start, skater, puck: drive, stop, get active() { return m; }, get left() { return left; }, set left(n) { left = n; } };
})();
