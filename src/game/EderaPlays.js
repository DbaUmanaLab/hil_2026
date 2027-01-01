// --- src/game/EderaPlays.js ---
// Giocate dalla partita Edera Trieste-Asiago (videos/edera.mp4), in più rispetto a quelle di TeamBrain.js, Breakouts.js e LaneBlock.js.
// Mai sempre: ognuna ha la sua probabilità (ODDS), più alta ai livelli difficili.
//   scatto     ingaggio vinto a centro pista: un'ala parte subito in profondità e chi ha il disco la cerca (30:25, gol in quattro secondi)
//   spalla     il difensore affianca il portatore dalla parte interna e lo accompagna verso la balaustra, poi entra (90:46)
//   calma      portiere appena tolto: chi ha il disco aspetta accanto alla porta vuota finché il quinto uomo non è in pista (88:18)
//   spazza     disco libero davanti alla porta con un avversario a un passo: il difensore si tuffa e lo manda via (79:04)
//   gambe_su   difensore saltato da una finta secca: perde l'equilibrio, cade di schiena coi pattini per aria e si rialza (92:50)
// Le prime tre le chiama TeamBrain.js, le altre due muovono chi cade con LaneBlock.js. count: quante volte sono uscite.
// Script classico: legge a runtime puck, puckPhysics, skaters, currentPuckCarrier, carrierHoldTimer, goalOffsetZ, faceoffSpot...
(function () {
    if (typeof THREE === 'undefined') return;
    const ODDS = { scatto: [0.28, 0.4, 0.5], spalla: [0.3, 0.5, 0.65], spazza: [0.5, 0.9, 1.2], cade: [0.22, 0.14, 0.09] }, count = { scatto: 0, spalla: 0, calma: 0, spazza: 0, cade: 0 };
    const P = s => s.mesh.position, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), now = () => clock.getElapsed(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const level = team => (team === getUserTeam() ? 1 : { easy: 0, normal: 1, hard: 2 }[normDifficulty(matchConfig.difficulty)] ?? 1), odds = (k, team) => ODDS[k][level(team)];
    const LEN = () => 2 * goalOffsetZ, dirOf = team => -ownEnd(team), own = (team, z) => (z - ownEnd(team) * goalOffsetZ) * dirOf(team), at = (team, x, d) => new THREE.Vector3(x, 0, ownEnd(team) * goalOffsetZ + dirOf(team) * d);
    let burst = null, fallRest = 0; const ride = { home: {}, guest: {} }, wait = { home: null, guest: null }, last = new WeakMap();

    // ---------- scatto dopo l'ingaggio
    function faceoff(team, mate) {
        burst = null; if (Math.abs(faceoffSpot.z) > 4 || !mate || Math.random() > odds('scatto', team)) return;
        const wings = aiOnIce(team).filter(s => s !== mate && !s.isHuman && (s.fillRole || s.role) !== 'D' && Math.abs(P(s).x) > 3);
        if (wings.length) { const s = wings[Math.floor(Math.random() * wings.length)]; burst = { team, s, t: now(), sg: Math.sign(P(s).x) || 1 }; count.scatto++; }
    }
    const running = (team, s) => !!burst && burst.team === team && now() - burst.t < 4.2 && (!s || burst.s === s) && burst.s.onIce && burst.s.stunTimer <= 0;
    // out: i posti appena assegnati dall'attacco
    function attack(team, out, c) {
        if (!running(team) || burst.s === c || burst.s.isHuman) return;
        const s = burst.s, d = own(team, P(s).z), v = at(team, burst.sg * clamp(11 - (d - 31) * 0.28, 3.2, 11), Math.min(d + 10, LEN() - 3.5));
        out.set(s, { v, speed: 1.24, hold: true, key: 'scatto' });
    }
    const passBonus = (team, m) => (running(team, m) && own(team, P(m).z) > 30 ? 0.035 : 0);

    // ---------- spalla interna verso la balaustra. m: memoria della squadra che difende; null: si difende come sempre
    function shoulder(team, c, f1, cd) {
        const r = ride[team], cp = P(c), cv = c.velocity, t = now(); if (r.c !== c || t - r.seen > 1.5) { r.c = c; r.on = Math.random() < odds('spalla', team); r.t0 = null; }
        r.seen = t; if (!r.on || !f1 || f1.isHuman) return null;
        const vc = -cv.z * dirOf(team), sg = Math.sign(cp.x + cv.x * 0.3) || 1, fd = own(team, P(f1).z), gap = flat(P(f1), cp);
        if (vc < 2.5 || cd < 12 || cd > 46 || Math.abs(cp.x) < 2.5 || Math.abs(cp.x) > 14.2 || fd > cd + 1.2 || gap > 7.5) { if (r.t0 != null && Math.abs(cp.x) > 14.2) r.on = false; return null; }
        if (r.t0 == null) { r.t0 = t; count.spalla++; } if (t - r.t0 > 3.2) { r.on = false; return null; }
        // sta un passo dentro e appena dietro la linea della palla: al centro non si passa, resta solo la sponda
        const k = clamp(1 - (gap - 1.2) / 4, 0, 1);
        return { v: at(team, cp.x + cv.x * 0.28 - sg * (1.9 - 0.95 * k), Math.max(4, cd - vc * 0.28 - 1.3 + 0.9 * k)), speed: 1.2, back: gap > 3 && fd < cd - 2 };
    }

    // ---------- calma accanto alla porta vuota
    function patient(s) {
        const team = s.team, U = window.HIL_PULL, w = wait[team]; if (!U || !U.out(team) || U.on(team)) { wait[team] = null; return null; }
        const p = P(s), d = own(team, p.z), t = now(), near = aiOnIce(aiOtherTeam(team)).reduce((q, o) => Math.min(q, flat(P(o), p) - Math.max(0, (o.velocity.x * (p.x - P(o).x) + o.velocity.z * (p.z - P(o).z)) / (flat(P(o), p) || 1)) * 0.5), 99);
        if (d > 26 || near < 4.2) return null;
        if (!w) { wait[team] = { t, x: clamp(p.x, -9, 9) }; count.calma++; } const q = wait[team]; if (t - q.t > 6) return null;
        // si muove piano di lato, disco coperto, senza uscire dalla zona e senza passare davanti alla porta vuota
        return at(team, (Math.abs(q.x) < 3 ? 4 * (Math.sign(q.x) || 1) : q.x) + Math.sin((t - q.t) * 0.9) * 1.2, clamp(d, 4, 16));
    }

    // disco nostro in fondo alla zona e nessuno vicino: si può togliere il portiere anche da qui
    const quiet = team => { const c = currentPuckCarrier; return !!c && !c.isGoalie && c.team === team && own(team, P(c).z) < 18 && aiOnIce(aiOtherTeam(team)).every(o => flat(P(o), P(c)) > 10); };

    // ---------- una volta per frame (LaneBlock.update)
    function update(dt, B) {
        fallRest = Math.max(0, fallRest - dt);
        const c = carrierHoldTimer > 0 ? currentPuckCarrier : null, V = puckPhysics.velocity, p = puck.position;
        if (!c) {
            if (p.y > 0.35 || Math.hypot(V.x, V.z) > 7.5) return;
            for (const team of ['home', 'guest']) {
                const d = own(team, p.z); if (d < 0.4 || d > 6.5 || Math.abs(p.x) > 4.5) continue;
                const foe = aiOnIce(aiOtherTeam(team)).reduce((q, o) => Math.min(q, flat(P(o), p)), 99); if (foe > 2.9) continue;
                for (const s of B.defenders(team)) {
                    const e = flat(P(s), p); if (e < 1.5 || e > 3.5 || e < foe - 0.6) continue;
                    if (aiOnIce(team).some(o => o !== s && flat(P(o), p) < 1.3) || Math.random() > 1 - Math.exp(-dt * odds('spazza', team) * 1.6)) continue;
                    count.spazza++; B.go(s, 'tuffo', p.x + V.x * 0.3, p.z + V.z * 0.3); s.block.sweep = true; return;
                }
            }
            return;
        }
        // finta secca: di quanto è cambiata la velocità di lato del portatore nell'ultimo quarto di secondo
        const h = last.get(c) || [], t = now(); h.push([t, c.velocity.x]); while (h.length && t - h[0][0] > 0.28) h.shift(); last.set(c, h);
        if (c.isGoalie || fallRest > 0 || c.velocity.length() < 4.5 || Math.abs(c.velocity.x - h[0][1]) < 4.2) return;
        for (const s of B.defenders(aiOtherTeam(c.team))) {
            if (flat(P(s), P(c)) > 2.3 || s.velocity.length() < 2.2) continue;
            fallRest = 1.2;                                                       // una sola occasione per ogni finta
            if (Math.random() < odds('cade', s.team)) { fallRest = 150; count.cade++; B.fall(s); return; }
        }
    }
    window.HIL_EDERA_PLAYS = { faceoff, attack, passBonus, shoulder, patient, quiet, update, count, running, ODDS, reset() { burst = null; ride.home = {}; ride.guest = {}; wait.home = wait.guest = null; } };
})();
