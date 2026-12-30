// --- src/game/Defence.js ---
// NON più caricato dal gioco: la difesa ora la decide src/game/TeamBrain.js. Resta per tools/build_defence_preview.py (preview/defence.html).
// Come si difende, dai video delle partite vere: non si corre mai a chiudere subito. La squadra arretra insieme davanti al
// portatore, rivolta al disco, e la distanza si accorcia solo avvicinandosi alla porta. Vale per chi deve difendere e per
// chi ha appena perso il disco in attacco. Vicino alla porta riprende lo schema difensivo scelto (src/game/Tactics.js).
//   fronte     il più vicino alla linea portatore-porta: arretra tenendo le distanze (GAP) e lascia al portatore l'esterno
//   appoggio   scalato più indietro e più interno, sulla linea di passaggio verso il compagno più pericoloso
//   rientro    chi è rimasto alle spalle del portatore: il più vicino lo insegue da dietro, gli altri tornano dal centro
//   due contro uno: il fronte copre il passaggio, il tiro è del portiere     porta scoperta: il più vicino va sulla linea
//   annotate(team, plan, ctx)   dopo HIL_TACTICS.annotate, sullo stesso piano. I posti con back si raggiungono all'indietro
// Script classico: legge a runtime puck, skaters, goalOffsetZ, rinkWidth.
(function () {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    // metri dalla propria porta oltre i quali non si sta ad aspettare (gli appoggi; il fronte fino a 12 m più avanti):
    // più avanti con gli schemi di pressione
    const HOLD = { box_passive: 25, box_aggressive: 30, forecheck_neutral: 34, forecheck_high: 44, man_to_man: 34, triangle: 21, triangle_aggressive: 25 };
    const HOUSE = 13;                              // da qui in giù si chiude: decide lo schema
    const memo = { home: {}, guest: {} };          // chi faceva cosa: niente scambi continui
    // distanza fra il fronte e il portatore secondo quanto manca alla porta
    const GAP = d => d > 34 ? mix(6.2, 9, clamp((d - 34) / 18, 0, 1)) : d > HOUSE ? mix(2.6, 6.2, (d - HOUSE) / (34 - HOUSE)) : 2.6;
    const nearest = (list, p, bonus) => { let b = null, bd = Infinity; list.forEach(k => { const d = flat(k.mesh.position, p) - (k === bonus ? 2 : 0); if (d < bd) { bd = d; b = k; } }); return b; };

    function annotate(team, plan, ctx) {
        const c = plan && plan.carrier;
        if (!plan || plan.mode !== 'defend' || !c || !plan.tac) return;
        const dir = team === 'home' ? -1 : 1, goal = -dir * goalOffsetZ, m = memo[team];
        const depth = p => (p.z - goal) * dir, at = (x, d) => new THREE.Vector3(clamp(x, -rinkWidth / 2 + 1.5, rinkWidth / 2 - 1.5), 0, goal + dir * d);
        const cp = c.mesh.position, cd = depth(cp), T = window.HIL_TACTICS, id = plan.tac.kind;
        const gk = skaters.find(s => s.team === team && s.isGoalie && !s.pulled), away = gk ? Math.hypot(gk.mesh.position.x - clamp(cp.x * 0.2, -1.2, 1.2), Math.max(0, depth(gk.mesh.position) - 1.4)) : 9;
        const spots = plan.tac.spots;
        if (cd <= HOUSE) {
            // porta scoperta: uno sulla linea, dalla parte lasciata libera
            if (away > 1.3 && cd < 11) {
                const free = ctx.bots.filter(b => b !== plan.chaser), v = at(gk ? -Math.sign(gk.mesh.position.x || 1) * 0.7 : 0, 0.5), b = nearest(free, v, m.line);
                if (b && flat(b.mesh.position, v) < 9) { spots.set(b, { v, speed: 1.12, back: true, line: true }); plan.marks.delete(b); m.line = b; }
            }
            m.front = null; return;
        }
        m.line = null;
        // avanti al portatore (dalla parte della porta) o alle sue spalle; un metro di tolleranza a chi lo era già
        const all = ctx.human ? ctx.bots.concat(ctx.human) : ctx.bots, was = m.ahead || new Set();
        const ahead = all.filter(b => depth(b.mesh.position) < cd - (was.has(b) ? 0.3 : 1.5)), behind = all.filter(b => !ahead.includes(b));
        m.ahead = new Set(ahead);
        const hold = HOLD[id] || 30, gap = GAP(cd), vC = Math.max(0, -c.velocity.z * dir);      // vC: quanto forte viene verso di noi
        const threats = ctx.opps.filter(o => o !== c).sort((a, b) => depth(a.mesh.position) - depth(b.mesh.position));
        const out = new Map(), used = new Set(), put = (b, v, speed, back) => { used.add(b); if (b && !b.isHuman) out.set(b, { v, speed, back: !!back }); };
        // fronte: leggermente dalla parte interna, così il portatore va verso la balaustra
        // chi è fermo parte prima: più il portatore è veloce rispetto a lui, più il posto è indietro. E incontro a chi arriva
        // lanciato non si va mai
        const guess = nearest(ahead, at(cp.x * 0.8, cd - gap), m.front), vF = guess ? Math.max(0, -guess.velocity.z * dir) : 0;
        let fd = Math.min(cd - gap - Math.max(0, vC - vF) * 0.9, hold + 12);
        if (guess && vC > 3) fd = Math.min(fd, depth(guess.mesh.position) - vC * 0.12);
        const odd = ahead.length === 1 && threats.filter(o => depth(o.mesh.position) < cd + 4).length > 0;
        let fx = cp.x * mix(0.72, 0.9, clamp((40 - cd) / 27, 0, 1)) + c.velocity.x * 0.2;
        if (odd && cd < 26) fx = mix(cp.x, threats[0].mesh.position.x, 0.24);
        // prima la profondità, poi il lato: spostandosi troppo di traverso davanti a chi arriva lanciato ci si fa saltare
        if (guess && vC > 5) { const gx = guess.mesh.position.x, room = Math.max(0.6, (depth(cp) - depth(guess.mesh.position)) * 0.3); fx = clamp(fx, gx - room, gx + room); }
        const fv = at(fx, Math.max(3.5, fd)), front = guess;
        m.front = front;
        const reach = front ? flat(front.mesh.position, cp) : 99;
        if (front) put(front, fv, 1.12, reach > 3.4 || vC < vF);      // preso di velocità: si gira e corre
        // chiude solo quando c'è l'occasione: portatore quasi fermo in balaustra o spalle alla nostra porta, coperto da un compagno
        const stuck = c.velocity.length() < 3.2 && (Math.abs(cp.x) > rinkWidth / 2 - 5 || c.velocity.z * dir > 1), covered = ahead.length > 1 || behind.some(b => flat(b.mesh.position, cp) < 4);
        m.stuck = stuck ? (m.stuck || 0) + 0.15 : 0;
        let press = null;
        if (front && !front.isHuman && cd < hold + 8 && m.stuck > 0.6 && covered) press = front;
        // chiusura a due: il compagno ha rimontato da dietro e il portatore è a tiro
        if (front && !front.isHuman && !press && !odd && cd < 27 && reach < 4.5 && behind.some(b => flat(b.mesh.position, cp) < 2.6))
            put(front, at(cp.x + c.velocity.x * 0.25, cd - 1.3 - Math.max(0, vC - vF) * 0.6), 1.14, reach > 2);       // stringe continuando ad arretrare
        // portatore fermo o che gira al largo: dopo un po' il più vicino va comunque a prendergli il disco, finché non riparte deciso
        m.idle = m.c !== c ? 0 : c.velocity.length() < 2.2 || vC < 1.5 ? Math.min(6, (m.idle || 0) + 0.15) : Math.max(0, (m.idle || 0) - 0.3); m.c = c;
        const idle = m.idle > (T && T.idlePatience ? T.idlePatience(team) : 1.4);
        if (idle && !press && !(ctx.human && flat(ctx.human.mesh.position, cp) < 2.2)) press = nearest(ctx.bots, cp, m.chase);
        // appoggi: il più pericoloso prima, dal lato della porta e sulla linea di passaggio
        let lane = 0, sides = [];
        ahead.filter(b => !used.has(b) && b !== press).sort((a, b) => depth(a.mesh.position) - depth(b.mesh.position)).forEach(b => {
            const o = threats[lane++], base = fd - 3.5 - (lane - 1) * 1.5;
            if (!o) return put(b, at(cp.x * 0.25, Math.max(4.5, base - 3)), 1.05, true);
            const op = o.mesh.position, od = depth(op), side = op.x - cp.x;
            // uno per lato: mai due nella stessa corsia, mai sulla scia del fronte
            let sg = Math.sign(Math.abs(side) > 1 ? side : b.mesh.position.x - fv.x) || 1; if (sides.includes(sg)) sg = -sg; sides.push(sg);
            const x = mix(fv.x + sg * clamp(Math.abs(side) * 0.62, 4.5, 8), 0, clamp((22 - cd) / 30, 0, 0.35)), d = Math.min(base, od > cd - 2 ? base : od - 1.6);
            put(b, at(x, clamp(d, 4.5, hold)), 1.08, true);
        });
        // rientri
        const chase = nearest(behind.filter(b => !b.isHuman), cp, m.chase), humanOn = ctx.human && flat(ctx.human.mesh.position, cp) < 2.5;
        m.chase = chase;
        let k = 0;
        behind.forEach(b => {
            if (b.isHuman || b === chase || b === press) return;
            const o = threats[lane++], x = o ? mix(o.mesh.position.x, 0, 0.45) : (k++ ? 1 : -1) * 2.5;
            put(b, at(x, clamp(Math.min(cd - 5, o ? depth(o.mesh.position) - 1.5 : 99), 6, hold)), 1.12, false);
        });
        // nel campo avversario si insegue solo con gli schemi di pressione; altrimenti il primo rientra davanti al disco
        const far = cd > hold + 14 && id !== 'forecheck_high';
        if (chase && !press && !humanOn && !far) press = chase;
        else if (chase && chase !== press) put(chase, at(cp.x * 0.5, Math.min(cd - 6, hold + 4)), 1.08, false);
        if (press) out.delete(press);
        plan.chaser = press; plan.marks = new Map(); plan.tac.spots = out; plan.tac.retreat = true;
    }
    window.HIL_DEFENCE = { annotate };
})();
