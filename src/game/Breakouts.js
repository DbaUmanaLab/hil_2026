// --- src/game/Breakouts.js ---
// Le uscite dalla propria zona, da dietro la porta e dagli angoli (window.HIL_EXITS). Schemi presi dalla partita vera
// (videos/game.mp4, il minuto è accanto a ognuno). Li usa src/game/TeamBrain.js; valgono per chiunque sia mosso dal gioco.
//   plan(team, c, foes, bots, m)   sceglie o aggiorna lo schema; m.play = { def, s, c, i, t0, ... }. true se c'è uno schema in corso
//   spots(team, m)                 dove vanno i compagni          target(s, m)   dove porta il disco il portatore
//   decide(s, m)                   passaggio, rilancio o niente   hurry(s)       true: si decide subito, senza aspettare i riflessi
//   calm(team)                     nessuno può arrivare sul portatore: si può cambiare linea
// Come sceglie: per ogni schema e per i due lati stima quanto è probabile che riesca adesso (tempi di arrivo degli avversari, rete in
// mezzo compresa) e prende uno dei migliori, evitando gli ultimi usati. Se mentre lo esegue la strada si chiude ne sceglie un altro:
// chi ha il disco ha sempre una cosa da fare. Se niente regge, disco fuori forte lungo la sponda.
// Misure nel sistema dell'uscita: x verso il lato scelto (s = +1/-1), d metri dalla propria linea di fondo (negativi dietro la porta).
(function () {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sig = x => 1 / (1 + Math.exp(-x)), P = s => s.mesh.position, now = () => clock.getElapsed();
    const dirOf = team => (team === 'home' ? -1 : 1), other = team => (team === 'home' ? 'guest' : 'home');
    const own = (team, z) => (z + dirOf(team) * goalOffsetZ) * dirOf(team), Zof = (team, d) => dirOf(team) * (d - goalOffsetZ);
    const K = { mine: 0.65, near: 0.62, mid: 0.7, when: 1.6, room: 0.3, help: 0.06, fresh: 1.6 };          // quanto dev'essere sicuro un passaggio, secondo quanto è vicina la pressione (s): prima si gioca, meno si rilancia
    const RUN = 9.2, PASS = 18, STICK = 1.15, FOE = 11.2, END = 20;

    // ---------- gli schemi. path: strada del portatore; mates: [x, d] dei tre compagni, o funzione dei secondi trascorsi;
    // to: a chi si passa (indice dei compagni) e da che punto della strada; w: quanto piace; ok(c): quando ha senso
    const PLAYS = [
        { id: 'solitaria', name: 'Esce da solo dal palo', at: '24:00', w: 0.03, path: [[3.3, -1.7], [4.6, 2.5], [3.4, 11], [2, 21]], mates: [[11, 24], [-12, 21], [-3, 29]], to: [], ok: c => c.time > 0.7 },
        { id: 'giro', name: 'Giro della rete e via dal lato opposto', at: '20:08', w: 0.02, path: [[-1.4, -2.7], [3.5, -2], [7.8, 4], [8.6, 13]], mates: [[13.4, 14], [0, 11], [-11, 22]], to: [0, 1], from: 1, ok: c => Math.abs(c.x) < 6.5 },
        { id: 'incrocio', name: 'Il compagno torna e incrocia', at: '24:02', w: 0.01, path: [[3.3, -1.8], [4.6, 3.4], [1.5, 12]], mates: [t => (t < 1.3 ? [4.8, 7.5] : [12.8, 14]), [-10, 17], [0, 27]], to: [0, 1], from: 1 },
        { id: 'centro', name: 'Il centro torna incontro', at: '20:10', w: 0.03, path: [[2.7, -2.3], [3.5, -0.9]], mates: [t => [-1 + Math.min(3, t * 1.4), 8.5], [13, 16], [-12, 20]], to: [0], from: 0 },
        { id: 'sponda', name: 'Ala alla balaustra vicina', at: '21:34', w: 0.02, path: [[3.2, -2.3], [5.4, -0.8]], mates: [[14.4, 9], [3, 13], [-11, 21]], to: [0], from: 0 },
        { id: 'fondo', k: 0.8, name: 'Disco dietro la rete per l\'ala opposta', at: '21:32', w: 0.01, path: [[-0.4, -3], [1, -3]], mates: [[14, 6.5], [2, 15], [-10, 22]], to: [0], from: 0, ok: c => Math.abs(c.x) < 7 },
        { id: 'difensori', name: 'Passaggio fra i due difensori', at: '16:50', w: 0.02, path: [[-3.4, -2.3], [-4.6, -1]], mates: [[4.8, -1.4], [12.8, 13], [-11, 19]], to: [0], from: 0, ok: c => c.time > 0.5 },
        { id: 'attesa', name: 'Aspetta dietro la porta che si aprano', at: '26:52', w: 0.05, hold: true, path: [[0.5, -2.7]], mates: [[12.5, 15], [-12, 18], [0, 27]], to: [], ok: c => c.time > 1.35 && c.deep > 0 && Math.abs(c.x) < 7 && !c.waited },
        { id: 'cambiolato', name: 'Aspetta dietro la porta, il compagno cambia lato', at: '84:06', w: 0.07, hold: true, path: [[-0.4, -2.7]], mates: [t => [8.5 - 17 * clamp((t - 0.7) / 2.6, 0, 1), 5 + 1.5 * Math.sin(Math.PI * clamp((t - 0.7) / 2.6, 0, 1))], t => [12.8, t < 2.5 ? 17 : 11], [-12, 20]], to: [], ok: c => c.time > 1.35 && c.deep > 0 && Math.abs(c.x) < 7 && !c.waited },
        { id: 'lancio', name: 'Lancio lungo in verticale', at: '19:39', w: 0.0, path: [[3.3, -1.7], [5.2, 2.2]], mates: [[-3, 23], [11.5, 21], [-12, 12]], to: [0, 1], from: 0 },
        { id: 'diagonale', name: 'Diagonale sul lato debole', at: '26:36', w: 0.02, path: [[3.5, -1.7], [5.6, 1.8]], mates: [[-8.5, 13], [12.5, 18], [0, 25]], to: [0], from: 0 },
        { id: 'rimorchio', name: 'Porta lungo la sponda, scarico a chi segue', at: '21:35', w: 0.01, path: [[4.6, -1.6], [10.8, 4], [12.8, 13]], mates: [[6, 3.2], [1, 17], [-10, 22]], to: [0, 1], from: 1 },
        { id: 'tandem', name: 'In coppia per il centro', at: '25:53', w: 0.01, path: [[3.4, -1.4], [3.4, 5.5], [3, 15]], mates: [t => [-2.2, 5 + Math.min(10, t * 3)], [11.5, 19], [-11, 20]], to: [0, 1], from: 1 },
        { id: 'uno_due', name: 'Uno-due con l\'ala', at: '26:05', w: 0.01, give: true, path: [[3.6, -2], [6, 0.8]], mates: [[12.6, 8], [-3, 16], [-11, 20]], to: [0], from: 0 },
        { id: 'angolo', name: 'Dall\'angolo all\'uomo libero davanti alla porta', at: '26:02', w: 0.03, corner: true, path: [[8.5, 0.8], [7, 4.5]], mates: [[2.6, 7], [12.8, 15], [-10, 20]], to: [0], from: 0 }
    ];

    // ---------- stime
    // il segmento passa dentro la porta?
    const netHit = (ax, ad, bx, bd) => { for (let i = 1; i < 12; i++) { const k = i / 12, x = ax + (bx - ax) * k, d = ad + (bd - ad) * k; if (Math.abs(x) < 1.3 && d > -1.5 && d < 0.35) return true; } return false; };
    // secondi perché un avversario arrivi con la stecca in (x, d); con la porta in mezzo deve girarci attorno
    function reach(team, o, x, d) {
        const p = P(o), v = o.velocity, D = dirOf(team), ox = p.x + v.x * 0.2, od = own(team, p.z) + v.z * D * 0.2;
        return 0.08 + Math.max(0, Math.hypot(x - ox, d - od) - STICK) / FOE + (netHit(ox, od, x, d) ? 0.32 : 0) + (o.stunTimer > 0 ? o.stunTimer : 0);
    }
    const soonest = (team, foes, x, d) => { let t = 9; for (const o of foes) t = Math.min(t, reach(team, o, x, d)); return t; };
    // probabilità che un passaggio da (ax, ad) arrivi a (bx, bd); lead: secondi prima che parta
    function lane(team, ax, ad, bx, bd, foes, lead) {
        if (netHit(ax, ad, bx, bd)) return 0;
        const L = Math.hypot(bx - ax, bd - ad); let w = 9;
        for (const o of foes) {
            const p = P(o), od = own(team, p.z), k0 = clamp(((p.x - ax) * (bx - ax) + (od - ad) * (bd - ad)) / (L * L || 1), 0, 1);
            for (const k of [k0, Math.min(1, k0 + 0.2), 1]) if (k * L > 1) w = Math.min(w, reach(team, o, ax + (bx - ax) * k, ad + (bd - ad) * k) - k * L / PASS - (lead || 0) * 0.35);
        }
        return sig((w - 0.02) * 10) * clamp(1.05 - L * 0.008, 0.5, 1);
    }
    // passaggio alzato: in volo per T secondi sopra le stecche, si può intercettare solo appena parte o dove scende
    // scende tre metri prima del compagno e gli arriva radente (stessi numeri in aiPass, index.html)
    const airTime = L => clamp((L - 3) / 23, 0.42, 0.9);
    function lob(team, ax, ad, bx, bd, foes) {
        if (netHit(ax, ad, bx, bd)) return 0; const L = Math.hypot(bx - ax, bd - ad), T = airTime(L), g = (L - 3) / L; let ok = 1;
        for (const o of foes) for (const l of [0.7, 1.5, 2.4]) ok = Math.min(ok, sig((reach(team, o, ax + (bx - ax) * l / L, ad + (bd - ad) * l / L) - l / (L - 3) * T - 0.08) * 10));
        ok = Math.min(ok, sig((soonest(team, foes, ax + (bx - ax) * g, ad + (bd - ad) * g) - T + 0.05) * 9));
        return ok * sig((soonest(team, foes, bx, bd) - T - 0.1) * 9) * 0.92;
    }
    // la strada è libera? margine più piccolo fra l'arrivo di un avversario e il mio
    function route(team, x, d, v, pts, foes) {
        let t = 0.05, m = 9, px = x, pd = d; const D = dirOf(team); let hx = v.x, hd = v.z * D;
        for (const [qx, qd] of pts) {
            const L = Math.hypot(qx - px, qd - pd); if (L < 0.4) continue;
            const sp = Math.hypot(hx, hd), along = (hx * (qx - px) + hd * (qd - pd)) / L; t += Math.pow(clamp(RUN - along, 0, 15), 2) / (2 * 14 * RUN) + (sp > 3 ? (1 - along / sp) * 0.05 : 0.05);      // tempo perso a girarsi e a prendere velocità
            for (const k of [0.35, 0.7, 1]) m = Math.min(m, soonest(team, foes, px + (qx - px) * k, pd + (qd - pd) * k) - (t + L * k / RUN));
            t += L / RUN; hx = (qx - px) / L * RUN; hd = (qd - pd) / L * RUN; px = qx; pd = qd;
        }
        return { m, t };
    }
    const spotAt = (def, i, t) => { const q = def.mates[i]; return typeof q === 'function' ? q(t) : q; };

    function context(team, c, foes) {
        const p = P(c), d = own(team, p.z); let time = 9, deep = 0; for (const o of foes) { time = Math.min(time, reach(team, o, p.x, d)); if (own(team, P(o).z) < 26) deep++; }
        return { x: p.x, d, time, deep };
    }
    // quanto può riuscire adesso lo schema dal lato s
    function score(team, def, s, c, cx, foes, bots, from) {
        if (def.corner && (Math.abs(cx.x) < 5.5 || Math.sign(cx.x) !== s || cx.d < -3)) return -1;
        if (!def.corner && Math.abs(cx.x) > 6.5 && Math.sign(cx.x) !== s && !def.hold && def.id !== 'difensori') return -1;      // dall'angolo non si torna attraverso tutta la zona
        let pts = def.path.slice(from).map(([x, d]) => [x * s, d]);
        // chi è già davanti alla linea di fondo non torna dietro per cominciare
        if (pts[pts.length - 1][1] < cx.d - 2.5) return -1;
        while (pts.length > 1 && pts[0][1] < -0.5 && (cx.d > 0.8 || Math.abs(cx.x) > 5 && Math.abs(pts[0][0]) < Math.abs(cx.x))) pts = pts.slice(1);
        if (netHit(cx.x, cx.d, pts[0][0], pts[0][1])) return -1;
        const r = route(team, cx.x, cx.d, c.velocity, def.to.length ? pts.slice(0, Math.max(1, (def.from || 0) + 1 - from)) : pts.filter((q, i) => !i || q[1] < 6), foes), keep = sig((r.m + 0.08) * 6);
        if (def.hold) return keep * sig((cx.time - 1.2) * 6) * 0.96 + def.w;
        if (!def.to.length) return keep * 0.97 + def.w;
        const q = pts[Math.min(pts.length - 1, Math.max(0, (def.from || 0) - from))]; let best = 0;
        for (const i of def.to) {
            const [mx, md] = spotAt(def, i, r.t + 0.3), x = mx * s; let ta = 9; for (const b of bots) ta = Math.min(ta, Math.hypot(P(b).x - x, own(team, P(b).z) - md) / 10);
            const wait = Math.max(0, ta - r.t - Math.hypot(x - q[0], md - q[1]) / PASS), room = sig((soonest(team, foes, x, md) - 0.45) * 6);
            const far = Math.hypot(x - q[0], md - q[1]), over = far > 9 && far < 25 ? lob(team, q[0], q[1], x, md, foes) * 0.92 : 0;
            best = Math.max(best, Math.max(over, lane(team, q[0], q[1], x, md, foes, r.t + wait)) * (0.55 + 0.45 * room) * (1 - 0.3 * Math.min(1, wait)));
        }
        return keep * best * (def.k || 1) + def.w;
    }
    const recent = { home: [], guest: [] }, used = {}, seen = {};      // ultimi schemi usati; quante volte ognuno è stato scelto / era possibile
    function choose(team, c, foes, bots, m, cx, urgent) {
        // fra gli schemi che possono riuscire si sceglie a sorte: di più i migliori, di meno quelli appena usati
        const R = recent[team], can = []; let sum = 0, top = null, tu = 0.1;
        for (const def of PLAYS) {
            if (def.ok && !def.ok(Object.assign({ waited: m.waited }, cx))) continue;
            for (const s of [1, -1]) {
                const u = score(team, def, s, c, cx, foes, bots, 0);
                if (u > tu) { tu = u; top = { def, s }; }
                if (u < 0.36) continue;
                const last = R.indexOf(def.id), rare = 1 / (1 + (used[def.id] || 0) * 14 / (4 + (used.tot || 0)));      // quelli poco visti hanno la precedenza
                seen[def.id] = (seen[def.id] || 0) + 1; const k = Math.pow(u, urgent ? 5 : 2.5) * rare * rare * (last < 0 ? 1 : 0.15 + 0.15 * last); sum += k; can.push([k, def, s]);
            }
        }
        if (!can.length) return top;                       // niente di sicuro: intanto si scappa dalla parte migliore, il disco non resta mai fermo
        let r = Math.random() * sum, best = null; for (const [k, def, s] of can) { best = { def, s }; if ((r -= k) <= 0) break; }
        used[best.def.id] = (used[best.def.id] || 0) + 1; used.tot = (used.tot || 0) + 1;
        const i = R.indexOf(best.def.id); if (i >= 0) R.splice(i, 1); R.unshift(best.def.id); R.length = Math.min(R.length, 5);
        return best;
    }

    // ---------- esecuzione
    function plan(team, c, foes, bots, m) {
        const cx = context(team, c, foes), t = now();
        // uno-due: chi ha passato scatta al centro per il ritorno
        if (m.play && m.play.def.give && m.play.c !== c && !m.play.c.isHuman) m.give = { s: m.play.c, t };
        if (m.give && (t - m.give.t > 2.5 || t < m.give.t || m.give.s === c)) m.give = null;
        if (m.give) m.give.s.brainKey = 'uc';
        if (c.isHuman || c.isGoalie || c.lcHold) { m.play = null; return false; }
        if (m.play && (m.play.c !== c || cx.d > END)) m.play = null;
        if (!m.play && cx.d > 11) { m.waited = false; return false; }
        let p = m.play;
        if (p) {
            const pts = p.def.path; while (p.i < pts.length - 1 && (Math.hypot(P(c).x - pts[p.i][0] * p.s, cx.d - pts[p.i][1]) < 1.3 || pts[p.i][1] < -0.5 && cx.d > 0.8)) p.i++;
            if (p.def.hold) {                                  // si aspetta finché nessuno viene, o finché gli avversari sono rientrati
                const done = cx.time < 1.2 || t - p.t0 > p.max || cx.deep === 0;
                if (done) { m.waited = true; p = null; }
            } else if (t > p.check) {
                p.check = t + 0.15; const u = score(team, p.def, p.s, c, cx, foes, bots, p.i), late = t - p.t0 > 2.6 && cx.d < 6;
                if (u < 0.3 && t - p.t0 > 0.45 || late) p = null;                 // la strada si è chiusa: un'altra, subito
            }
        }
        if (!p) {
            const n = choose(team, c, foes, bots, m, cx, !!m.play || cx.time < 0.7);
            m.play = n ? { def: n.def, s: n.s, c, i: 0, t0: t, check: t + 0.3, max: 1.4 + Math.random() * 2.2 } : null;
            if (m.play && cx.d > 0.8) while (m.play.i < n.def.path.length - 1 && n.def.path[m.play.i][1] < -0.5) m.play.i++;
        }
        return !!m.play;
    }
    const v3 = (team, x, d) => new THREE.Vector3(clamp(x, -rinkWidth / 2 + 1.4, rinkWidth / 2 - 1.4), 0, Zof(team, clamp(d, -3.6, 60)));
    function spots(team, m) {
        const p = m.play, t = now() - p.t0; return p.def.mates.map((q, i) => { const [x, d] = spotAt(p.def, i, t); return { key: 'e' + i, v: v3(team, x * p.s, d), speed: 1.1, fixed: p.def.to[0] === i }; });
    }
    // chi riceve il primo passaggio, o resta senza schema, riparte subito: fra le direzioni prende quella che resta aperta più a lungo
    // e che va più avanti. Mai fermo con il disco nella propria zona
    const FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5];
    function advance(s) {
        const q = P(s), team = s.team, od = own(team, q.z); if (od > 21) return null;
        const b = s.brain || (s.brain = {}), t = now();
        if (b.adT == null || t - b.adT > 0.1 || t < b.adT) {
            const foes = aiOnIce(other(team)); let bu = -99, ba = 0;
            for (const a of FAN) {
                const x = q.x + Math.sin(a) * 6.5, d = od + Math.cos(a) * 6.5; if (Math.abs(x) > 16.6 || d < -3.4 || netHit(q.x, od, x, d)) continue;
                const u = clamp(route(team, q.x, od, s.velocity, [[x, d]], foes).m, -1, 0.5) * 1.6 + Math.cos(a) * 0.42 - Math.max(0, Math.abs(x) - 14.5) * 0.1 + (b.adA != null && Math.abs(b.adA - a) < 0.4 ? 0.1 : 0);
                if (u > bu) { bu = u; ba = a; }
            }
            b.adT = t; b.adA = ba;
        }
        return { v: v3(team, q.x + Math.sin(b.adA) * 6.5, od + Math.cos(b.adA) * 6.5), speed: 1.1 };
    }
    function target(s, m) {
        const p = m.play; if (!p || p.c !== s) return advance(s); const [x, d] = p.def.path[p.i], q = P(s), od = own(s.team, q.z), end = p.i === p.def.path.length - 1, L = Math.hypot(q.x - x * p.s, od - d);
        if (p.def.hold) return { v: v3(s.team, x * p.s + Math.sin((now() - p.t0) * 1.4) * 0.7, d), speed: L > 1.5 ? 0.9 : 0.4 };
        // attorno alla rete: mai in linea retta attraverso la porta
        if (netHit(q.x, od, x * p.s, d)) return { v: v3(s.team, (Math.sign(q.x) || p.s) * (od < -1.4 ? p.s * (Math.sign(q.x) || p.s) * 2.6 : 2.4), -2.7), speed: 1.05 };
        // finita la strada senza passare si continua in avanti dal lato scelto
        if (end && L < 1.6) return { v: v3(s.team, x * p.s + p.s * 2.5, od + 6), speed: 1 };
        return { v: v3(s.team, x * p.s, d), speed: 1.08 };
    }
    // secondi prima che qualcuno arrivi sul portatore, tenendo conto di quanto lui si sta allontanando: chi insegue da dietro non è un pericolo
    function threat(team, s, foes) {
        const q = P(s), d = own(team, q.z), v = s.velocity; let t = 9;
        for (const o of foes) {
            const p = P(o), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, away = (v.x * dx + v.z * dz) / L;
            const gain = Math.max(1.2, FOE - Math.max(-4, away)), got = Math.max(0, L - STICK - 0.35);
            t = Math.min(t, 0.06 + got / gain + (netHit(p.x, own(team, p.z), q.x, d) ? 0.32 : 0) + (o.stunTimer > 0 ? o.stunTimer : 0));
        }
        return t;
    }
    function hurry(s) { const d = own(s.team, P(s).z); return d < 12 && threat(s.team, s, aiOnIce(other(s.team))) < 0.42; }
    // dalla linea di fondo a 12 metri si gioca solo quello che è sicuro
    function decide(s, m) {
        const team = s.team, foes = aiOnIce(other(team)), q = P(s), d = own(team, q.z), D = dirOf(team); if (d > 16) return null;
        const px = puck.position.x, pd = own(team, puck.position.z), th = threat(team, s, foes), pl = m.play && m.play.c === s ? m.play : null, t = now();
        // chi ha il corpo fra il disco e l'avversario lo protegge e continua a pattinare: si libera del disco solo se glielo stanno per toccare
        const open = foes.some(o => { const ox = P(o).x - q.x, oz = P(o).z - q.z, L = Math.hypot(ox, oz), bx = puck.position.x - q.x, bz = puck.position.z - q.z; return L < 3.4 && (ox * bx + oz * bz) / (L * Math.hypot(bx, bz) || 1) > -0.15 && !netHit(q.x, d, P(o).x, own(team, P(o).z)); });
        // appena ricevuto, lontano dalla porta: prima si gira e protegge il disco, non lo butta via al primo contatto
        const fresh = d > 6 && s.brain && t - s.brain.since < K.fresh, dead = th < (fresh ? (open ? 0.1 : 0.03) : open ? 0.22 : 0.1); let best = null, bu = 0;
        aiOnIce(team).forEach(o => {
            if (o === s || o.lineChangeState === 'exiting') return; const L = Math.hypot(P(o).x - px, own(team, P(o).z) - pd); if (L < 2.6 || L > 34) return;
            const lt = Math.min(0.9, L / PASS), x = P(o).x + o.velocity.x * lt, od = own(team, P(o).z) + o.velocity.z * D * lt; if (Math.abs(x) > 17 || od < -4 || (d > 3 && od < Math.max(3, d - 3))) return;        // mai all'indietro verso la porta
            const flat = lane(team, px, pd, x, od, foes, 0.12), T = airTime(L) + 0.14, hx = P(o).x + o.velocity.x * T, hd = own(team, P(o).z) + o.velocity.z * D * T;
            const high = L > 9 && L < 25 && hd > d + 3 && Math.abs(hx) < 16 ? lob(team, px, pd, hx, hd, foes) : 0, up = high > flat + 0.08, ok = up ? high : flat, room = clamp((soonest(team, foes, x, od) - lt * 0.6) / 0.8, 0, 1), back = lastPassInfo && lastPassInfo.team === team && lastPassInfo.from === o && t - lastPassInfo.time < 1.5;
            const mine = pl && pl.def.to.some(i => { const [mx, md] = spotAt(pl.def, i, t - pl.t0); return Math.hypot(mx * pl.s - x, md - od) < 4.5; }) && pl.i >= Math.min(pl.def.from || 0, pl.def.path.length - 1);
            if (L < 5.5 && (ok < 0.88 || room < 0.5)) return;                                      // corto solo a chi è davvero solo
            const u = ok * (0.45 + 0.4 * room + 0.15 * clamp(od / 25, -0.4, 1)) + (mine ? 0.16 : 0) + (m.give && m.give.s === o ? 0.15 : back ? -0.2 : 0);
            if (ok > (dead ? 0.55 : mine ? K.mine : th < 0.6 ? K.near : th < 1.1 ? K.mid : 0.85) && (dead || room > 0.2) && u > bu) { bu = u; best = { act: 'pass', mate: o, mine, ok, room, od, lob: up }; }
        });
        if (best && (best.mine || dead)) return best;
        if (best && th < K.when && best.od > d + 1 && best.room > K.room) return best;             // si passa prima che arrivi la pressione, non dopo
        // strada libera davanti: si va avanti; altrimenti si serve chi è solo
        const pts = pl && !pl.def.hold ? pl.def.path.slice(pl.i).map(([x, e]) => [x * pl.s, e]) : [[q.x + Math.sign(q.x || 1), d + 4]];
        const r = route(team, q.x, d, s.velocity, pts.slice(0, 2), foes);
        if (!dead && (r.m > -0.1 || pl && pl.def.hold)) return null;
        if (best && best.ok > 0.8 && best.room > 0.35) return best;
        if (r.m > 0.12) return null;
        if (!dead) return null;
        const c = clear(team, px, pd, foes); return c || best || null;
    }
    // disco fuori: forte e alto. In volo passa sopra le stecche (da 2 a 14 metri), poi conta chi arriva prima dove scende
    const LIFT = 9, FAST = 23, AIR = [2.2, 14.5];
    function clear(team, px, pd, foes) {
        let best = null, bu = 0.25; const mates = aiOnIce(team);
        for (const x of [-16, -12, -7, -2.5, 2.5, 7, 12, 16]) for (const d of [Math.max(20, pd + 14), Math.max(26, pd + 20), 36]) {
            if (netHit(px, pd, x, d)) continue; const L = Math.hypot(x - px, d - pd); let block = 1;
            for (const o of foes) for (let l = 0.6; l < L; l += l < AIR[0] ? 0.8 : 2.5) {
                if (l > AIR[0] && l < AIR[1]) continue; const k = l / L; block = Math.min(block, sig((reach(team, o, px + (x - px) * k, pd + (d - pd) * k) - l / FAST - (l > AIR[1] ? -0.1 : 0.1)) * 9));
            }
            const tf = soonest(team, foes, x, d), tm = soonest(team, mates, x, d), u = block * (0.35 + 0.6 * sig((tf - tm) * 5) + 0.05 * Math.min(1, Math.abs(x) / 13));
            if (u > bu) { bu = u; best = { act: 'clear', to: { x, z: Zof(team, d), lift: LIFT, speed: FAST } }; }
        }
        return best || { act: 'clear', to: { x: (Math.sign(px) || 1) * 15, z: Zof(team, pd + 22), lift: LIFT, speed: FAST } };
    }
    function calm(team) {
        const c = currentPuckCarrier; if (!c || c.team !== team) return false; const foes = aiOnIce(other(team)), d = own(team, P(c).z);
        return d < 16 && threat(team, c, foes) > 1.35 && foes.filter(o => own(team, P(o).z) < d + 9).length === 0;
    }
    window.HIL_EXITS = { PLAYS, K, plan, spots, target, decide, hurry, calm, threat, used, seen, reset() { recent.home = []; recent.guest = []; }, est: { netHit, lane, route, reach } };
})();
