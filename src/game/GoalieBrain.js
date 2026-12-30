// --- src/game/GoalieBrain.js ---
// Come ragiona il portiere, dal tutorial (videos/goalie.mp4) e dalla partita vera. Decide dove stare e quando scendere; i gesti li
// scelgono GoalieAnimator.js e GoalieSkate.js, la parata resta a checkInteractions (index.html).
//   angolo      sta sulla linea fra il disco e il centro della porta, non sulla linea di porta: più è fuori, più porta copre
//   profondità  azione lontana: in cima all'area; attaccante che arriva: arretra con lui; compagno libero dall'altra parte: più dentro
//   suo palo    tiro da un lato: sta un poco più verso il palo vicino, dove il disco arriva prima; l'altro lo copre spingendosi
//   uno solo    attaccante lanciato senza difensori: gli va incontro, arretra alla sua velocità, aspetta che sia lui a scegliere e
//               lo segue di lato scivolando sui gambali. Ogni tanto (di più ai livelli bassi) abbocca alla finta e scende presto
//   palo        disco basso di lato o dietro la porta: chiude il palo, e passa all'altro seguendo il disco
//   pazienza    resta in piedi finché il tiro non parte, poi scende. In ginocchio prima solo col disco a un passo
//   tiro        lo legge dopo il suo tempo di reazione (di più se è coperto) e va dove passerà, con un errore di stima
//   update(s, dt, tune) -> { x, z, down }   tune: goalieTune (livello e valori del portiere)
//   beaten(s, tune) -> vero se questo tiro trova un varco nel portiere
// Script classico: legge a runtime puck, puckPhysics, skaters, goalOffsetZ, currentPuckCarrier, carrierHoldTimer, gamePace.
(function () {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
    const POST = 1.28;
    // metri dalla linea di porta secondo la distanza del disco
    const DEPTH = [[0, 0.45], [2.5, 0.55], [5, 0.95], [9, 1.45], [15, 1.95], [24, 1.7], [40, 1.35]];
    function depthFor(r) { for (let i = 1; i < DEPTH.length; i++) if (r < DEPTH[i][0]) { const [a, x] = DEPTH[i - 1], [b, y] = DEPTH[i]; return mix(x, y, (r - a) / (b - a)); } return 1.35; }

    function update(s, dt, tune) {
        const g = s.gb || (s.gb = { x: 0, d: 5, shot: null, post: 0 }), home = s.team === 'home', goalZ = home ? goalOffsetZ : -goalOffsetZ, out = home ? -1 : 1;
        const P = puck.position, v = puckPhysics.velocity, me = s.mesh.position;
        // segue il disco con un piccolo ritardo, tanto più quanto è lento di riflessi
        // un passaggio davanti alla porta lo legge in anticipo: si sposta verso dove arriva, non dove si trova
        const free = !(currentPuckCarrier && carrierHoldTimer > 0 && puckReleaseCooldown <= 0), px = P.x + (free && Math.abs(v.x) > 6 && Math.abs(P.z - goalZ) < 14 ? clamp(v.x * 0.09, -1.6, 1.6) : 0), pd = (P.z - goalZ) * out, f = 1 - Math.exp(-dt / (tune.react * 0.45));
        if (Math.hypot(px - g.x, pd - g.d) > 14) { g.x = px; g.d = pd; } else { g.x += (px - g.x) * f; g.d += (pd - g.d) * f; }
        const c = currentPuckCarrier, held = c && carrierHoldTimer > 0 && puckReleaseCooldown <= 0 ? c : null, foe = held && held.team !== s.team && !held.isGoalie ? held : null;
        const r = Math.hypot(g.x, g.d), toward = -v.z * out;

        // ---------- tiro in arrivo
        const flying = !held && toward > 7 && pd > 0.2;
        if (!flying) { if (g.shot && (toward < 1 || held)) g.shot = null; }
        else {
            const t = pd / toward, atLine = P.x + v.x * t;
            if (!g.shot && Math.abs(atLine) < 3.4) {
                // coperto: compagni e avversari fra il disco e il portiere
                const screen = skaters.filter(o => o !== s && o.onIce && !o.isGoalie && (o.mesh.position.z - goalZ) * out > 1 && (o.mesh.position.z - goalZ) * out < pd - 1.5
                    && Math.abs(o.mesh.position.x - (P.x + v.x * ((pd - (o.mesh.position.z - goalZ) * out) / toward))) < 0.75).length;
                const late = Math.random() < tune.react * 0.6;      // ogni tanto legge tardi
                g.shot = { wait: tune.react * (0.75 + Math.random() * 0.4) + screen * 0.06 + (late ? 0.14 : 0), err: (Math.random() + Math.random() - 1) * tune.inaccuracy * 0.8, t: 0, luck: Math.random(),
                    own: Math.abs(P.x) > 2.5 && atLine * P.x > 0 && Math.abs(atLine) > 0.7 && me.x * P.x > 0 };      // tiro sul palo che sta già coprendo
                if (pd > goalOffsetZ - 2 && !screen) { g.shot.luck = 1; g.shot.err *= 0.25; }      // da oltre metà pista e senza nessuno davanti lo vede partire: non si fa sorprendere
                // quanto si allunga su questo tiro: di meno se è in corsa da un palo all'altro
                g.k = clamp(1 + (Math.random() + Math.random() - 1) * 0.42 - Math.abs(s.velocity.x) * 0.07, 0.5, 1.3);
            }
        }
        if (g.shot && flying) {
            g.shot.wait -= dt / (gamePace || 1); g.shot.t += dt / (gamePace || 1);
            const t = pd / toward, md = Math.max(0.3, (me.z - goalZ) * out), tm = Math.max(0, (pd - md) / toward) / (gamePace || 1), cross = P.x + v.x * Math.max(0, (pd - md) / toward);
            if (g.shot.wait <= 0) {
                const soon = tm < 0.42;                                      // da lontano aspetta in piedi, poi scende
                return { x: clamp(cross + g.shot.err * clamp(1.15 - g.shot.t * 1.1, 0.3, 1), -1.75, 1.75), z: goalZ + out * Math.min(md, 2), down: soon && Math.abs(P.x + v.x * t) < 2.7 ? 1 : 0 };
            }
        }

        // ---------- palo: disco dietro la porta o quasi sulla linea di fondo
        const flat = g.d < (g.post ? 1.6 : 1.1) && r < 13, angle = Math.abs(g.x) / Math.max(0.1, g.d);
        if (flat || (r < 7 && angle > 3.2)) {
            const side = Math.abs(g.x) > 0.5 ? Math.sign(g.x) : g.post || 1; g.post = side;
            const wide = clamp(Math.abs(g.x) / 1.6, 0.55, 1);
            return { x: side * POST * wide, z: goalZ + out * 0.36, down: foe && r < 2.6 && g.d > 0 ? 1 : 0 };
        }
        g.post = 0;

        // ---------- angolo e profondità
        let d = depthFor(r);
        if (foe) {
            const fast = clamp((-foe.velocity.z * out - 3) / 7, 0, 1);
            d += 0.35 * fast * clamp((r - 6) / 6, 0, 1);                     // gli va un passo incontro, poi arretra con lui
            // compagno smarcato dall'altra parte: più dentro, per arrivare anche là
            const back = skaters.some(o => o.team !== s.team && o !== foe && o.onIce && !o.isGoalie && Math.sign(o.mesh.position.x) !== Math.sign(g.x) && Math.abs(o.mesh.position.x - g.x) > 4
                && (o.mesh.position.z - goalZ) * out < 11 && (o.mesh.position.z - goalZ) * out > 0.5 && !skaters.some(q => q.team === s.team && q.onIce && !q.isGoalie && Math.hypot(q.mesh.position.x - o.mesh.position.x, q.mesh.position.z - o.mesh.position.z) < 1.6));
            if (back && r < 16) d -= 0.45;
        }
        // ---------- uno contro uno: nessun difensore fra l'attaccante e la porta
        let slide = false, alone = false;
        if (foe && r < 17 && pd > 0.3) {
            const fp = foe.mesh.position, fd = (fp.z - goalZ) * out;
            alone = !skaters.some(o => o.team === s.team && o.onIce && !o.isGoalie && !(o.stunTimer > 0) && (o.mesh.position.z - goalZ) * out < fd - 0.4 && Math.abs(o.mesh.position.x - fp.x * 0.6) < 3.6);
        }
        if (alone) {
            if (g.one !== foe) { g.one = foe; g.bite = Math.random() < tune.inaccuracy * 0.32; g.bitten = 0; }
            // in cima all'area quando è a dieci metri, poi indietro con lui: sotto i tre metri è già quasi sulla linea
            d = r > 10 ? 2.35 : r > 4 ? mix(1.15, 2.35, (r - 4) / 6) : mix(0.5, 1.15, clamp((r - 1.5) / 2.5, 0, 1));
        } else if (!foe || r > 18) g.one = null;
        d = clamp(d, 0.42, Math.max(0.5, r - 1));
        const ux = g.x / (r || 1), uz = g.d / (r || 1);
        // il palo dalla parte del tiro: quanto più il disco è di lato e a distanza di tiro
        const lean = alone ? 0 : Math.sign(g.x) * (0.32 + 0.2 * clamp((9 - r) / 3, 0, 1)) * clamp((Math.abs(ux) - 0.25) / 0.4, 0, 1) * clamp((24 - r) / 6, 0, 1);
        // scende prima del tiro solo col disco a un passo
        const close = pd > -0.1 && Math.hypot(P.x, pd) < 3.1 && Math.abs(P.x) < 2.8 && (foe || (!held && v.length() > 2)) ? 1 : 0;
        if (alone && r < 6) {
            // lo segue di lato: anticipa lo scarto secondo la velocità dell'attaccante, giù solo quando il disco è addosso o lo scarto è deciso
            const run = foe.velocity.x, wide = Math.abs(P.x - me.x) > 0.75 && r < 3.6;
            if (g.bite && !g.bitten && r < 4.4) g.bitten = 0.75;
            if (g.bitten > 0) g.bitten = Math.max(0.001, g.bitten - dt / (gamePace || 1));
            slide = wide || Math.abs(run) > 2.5;
            const early = g.bitten > 0.01, low = pd > -0.1 && (r < 2.5 || wide) ? 1 : 0;
            return { x: clamp(early ? me.x : ux * d + clamp(run * 0.06, -0.3, 0.3), -1.6, 1.6), z: goalZ + out * Math.max(0.4, uz * d), down: early || low ? 1 : 0, slide: slide && !early };
        }
        return { x: clamp(ux * d + lean, -1.55, 1.55), z: goalZ + out * Math.max(0.42, uz * d), down: close };
    }
    // da che lato mandare la respinta: quello con meno avversari, lontano dallo slot
    function reboundSide(s) {
        const own = s.team === 'home' ? goalOffsetZ : -goalOffsetZ; let l = puck.position.x >= 0 ? 0.6 : -0.6;
        skaters.forEach(o => { if (!o.onIce || o.isGoalie) return; const p = o.mesh.position; if (Math.abs(p.z - own) < 13) l += (o.team === s.team ? 0.7 : -1) * Math.sign(p.x) * clamp(1.4 - Math.hypot(p.x, p.z - own) * 0.06, 0.2, 1.4); });
        return l >= 0 ? 1 : -1;
    }
    // allungo in corso: moltiplica l'apertura della farfalla e l'ingombro del corpo
    const stretch = s => (s.gb && s.gb.shot ? s.gb.k || 1 : 1);
    // tiro che trova il varco: fra i gambali non ancora chiusi, sotto il braccio o sopra la spalla. Mai dritto sul petto.
    // Più facile da vicino (poco tempo), contro movimento e lontano dal corpo; slack: quanto concede il livello
    function beaten(s, tune) {
        const sh = s.gb && s.gb.shot, v = puckPhysics.velocity; if (!sh || v.length() < 9) return false;
        const dx = Math.abs(puck.position.x - s.mesh.position.x), y = puck.position.y;
        const hole = dx < 0.28 && y < 0.35 && (s.butterfly || 0) < 0.85 && sh.t < 0.42;      // da lontano ha il tempo di chiudere le gambe
        if (dx < 0.28 && !hole) return false;
        const near = clamp(1 - sh.t / 0.75, 0, 1), against = s.velocity.x * (puck.position.x - s.mesh.position.x) < 0 ? 1.6 : 1;
        const p = (0.02 + 0.13 * near + 0.09 * Math.min(1, Math.abs(s.velocity.x) / 4) * against + 0.1 * clamp((dx - 0.3) / 0.9, 0, 1) + (y > 0.8 ? 0.04 : 0)) * (sh.own && Math.abs(s.velocity.x) < 2 ? 0.4 : 1) * (tune.slack || 1);
        return sh.luck < p;
    }
    window.HIL_GOALIE_BRAIN = { update, stretch, beaten, reboundSide, depthFor };
})();
