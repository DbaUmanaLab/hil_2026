// --- src/game/TeamBrain.js ---
// Il ragionamento di squadra: ogni giocatore mosso dal gioco valuta la situazione (posizioni, tempi di arrivo, uomini in più o in
// meno, risultato, minuti) e sceglie la cosa che conviene di più. Niente azioni scritte in anticipo.
//   Stime di base   reach: secondi per arrivare con la stecca in un punto; pass: probabilità che un passaggio arrivi;
//                   xg: probabilità di segnare da un punto; worth: quanto vale avere il disco in un punto
//   Col disco       decide(s): tiro, passaggio o conduzione, quello col valore atteso più alto. Difficoltà = errore di valutazione
//   Senza disco     attack(): uscita dalla zona con tre linee di passaggio, corsie, poi la formazione scelta, spostandosi dove si può ricevere
//   In difesa       defend(): il primo attacca il portatore, il secondo chiude il passaggio più pericoloso, gli altri tengono
//                   l'uomo dalla parte della porta. Quanto in alto e quanto forte: schema, livello, risultato, uomini in pista
//   Disco libero    loose(): va il più veloce; gli altri si dispongono secondo chi ci arriverà prima
// annotate(team, plan, ctx) dopo HIL_TACTICS.annotate, sullo stesso piano. Dai video delle partite vere.
// Script classico: legge a runtime puck, skaters, goalOffsetZ, rinkWidth, gameTime, scoreHome/scoreGuest...
(function () {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, sig = x => 1 / (1 + Math.exp(-x));
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), P = s => s.mesh.position, now = () => clock.getElapsed();
    const dirOf = team => -ownEnd(team), other = team => (team === 'home' ? 'guest' : 'home');
    const own = (team, z) => (z + dirOf(team) * goalOffsetZ) * dirOf(team);          // metri dalla propria porta
    const at = (team, x, d) => new THREE.Vector3(clamp(x, -rinkWidth / 2 + 1.4, rinkWidth / 2 - 1.4), 0, dirOf(team) * (clamp(d, -3.4, 65.4) - goalOffsetZ));
    const LEN = () => goalOffsetZ * 2;
    const isCpu = team => team === getCpuTeam(), level = () => ({ easy: 0, normal: 1, hard: 2 }[matchConfig.difficulty] ?? 1);
    // livello di gioco: errore nel valutare, pazienza prima di aggredire chi tiene il disco fermo, grinta nel pressing
    const SKILL = [{ noise: 0.06, wait: 2.0, grit: 0.62 }, { noise: 0.022, wait: 0.9, grit: 0.95 }, { noise: 0.007, wait: 0.4, grit: 1.15 }], MATES = { noise: 0.02, wait: 0.9, grit: 0.9 };
    const skill = team => (isCpu(team) ? SKILL[level()] : MATES);
    const mem = { home: {}, guest: {} };

    const ED = window.HIL_EDERA_PLAYS;                                       // giocate dalla partita di Trieste (src/game/EderaPlays.js)
    // ---------- stime
    const SPEED = 11.5, PUCK = 19, STICK = 1.0;
    function reach(s, x, z) { const p = P(s), v = s.velocity; return 0.1 + Math.max(0, Math.hypot(x - p.x - v.x * 0.22, z - p.z - v.z * 0.22) - STICK) / SPEED; }
    const soonest = (list, x, z) => { let t = 9; for (const o of list) t = Math.min(t, reach(o, x, z)); return t; };
    // passaggio da (ax, az) a (bx, bz): chi difende arriva sulla linea prima del disco?
    function pass(ax, az, bx, bz, foes) {
        const d = Math.hypot(bx - ax, bz - az); let p = 1;
        for (const o of foes) {
            const q = P(o), t = clamp(((q.x - ax) * (bx - ax) + (q.z - az) * (bz - az)) / (d * d || 1), 0, 1); let worst = 9;
            for (const k of [t, Math.min(1, t + 0.18), 1]) if (k * d > 1.2) worst = Math.min(worst, reach(o, ax + (bx - ax) * k, az + (bz - az) * k) - k * d / PUCK);
            p = Math.min(p, sig((worst - 0.02) * 11));
        }
        return p * clamp(1.05 - d * 0.009, 0.5, 1);
    }
    // from: da dove è arrivato il disco (portiere ancora in movimento: tiro al volo più pericoloso)
    function xg(team, x, z, foes, fromX) {
        const d = LEN() - own(team, z); if (d < 0.7) return 0.004;
        const r = Math.hypot(x, d), open = Math.pow(Math.max(0.05, d / r), 1.4), gk = skaters.find(o => o.team !== team && o.isGoalie && !o.pulled);
        let v = 0.36 * Math.exp(-Math.max(0, r - 2) / 7) * open;
        const gz = dirOf(team) * goalOffsetZ;
        if (!gk) v = 0.92 * Math.exp(-r / 45) * open;
        else {                                                               // quanto il portiere è fuori dalla linea del tiro
            const g = P(gk), off = Math.abs((g.x - x) * (gz - z) - (g.z - z) * (0 - x)) / (r || 1);
            v *= 1 + Math.min(1.4, off * 0.7);
            if (fromX != null) v *= 1 + Math.min(0.9, Math.abs(fromX - x) * 0.09);
        }
        for (const o of foes || []) {
            const q = P(o), k = ((q.x - x) * -x + (q.z - z) * (gz - z)) / (r * r); if (k < 0.04 || k > 0.92) continue;
            const l = Math.hypot(q.x - x * (1 - k), q.z - (z + (gz - z) * k)); if (l < 1) v *= 0.35 + 0.65 * l;
        }
        return Math.min(0.95, v);
    }
    // avanzare vale sempre qualcosa; tornare nell'angolo o dietro la propria porta no: da lì l'unica via è lunga e stretta
    const pocket = d => clamp((6 - d) / 7, 0, 1);
    const worth = (team, x, z) => { const d = own(team, z), t = clamp(d / LEN(), 0, 1), c = 1 - 0.35 * Math.abs(x) / 18; return 0.014 + (0.04 * t + 0.055 * t * t) * c - 0.022 * pocket(d) * (0.6 + 0.4 * Math.min(1, Math.abs(x) / 9)) + 0.5 * xg(team, x, z, null); };
    // perderlo in fondo alla propria zona costa caro anche di lato: l'avversario è già a un passo dallo slot
    const loss = (team, x, z) => 0.9 * worth(other(team), x, z) + 0.012 + 0.045 * pocket(own(team, z));

    // ---------- la partita: chi deve rischiare e chi no
    function mood(team) {
        const diff = team === 'home' ? scoreHome - scoreGuest : scoreGuest - scoreHome, late = currentPeriod >= TOTAL_PERIODS ? clamp(1 - gameTime / 420, 0, 1) : 0;
        return diff < 0 ? 0.12 + 0.2 * late : diff > 0 ? -0.05 - 0.15 * late * Math.min(2, diff) : 0;
    }
    const strength = team => allowedSkaters(team) - allowedSkaters(other(team));

    // ---------- portatore
    const DIRS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
    const nearNet = (x, z) => Math.abs(x) < 2.5 && Math.abs(Math.abs(z) - goalOffsetZ - 0.6) < 1.35;
    // dove conviene portarlo: per ogni direzione, che cosa vale essere lì fra poco e con che probabilità ci si arriva col disco
    function carry(s, foes) {
        const p = P(s), v = s.velocity, sp = v.length(), team = s.team, b = s.brain || (s.brain = {}); let best = null, bu = -9;
        const more = strength(team) > 0 ? 1.6 : 1;
        for (const [cx, cz] of DIRS) {
            const x = clamp(p.x + cx * 5, -16.4, 16.4), z = clamp(p.z + cz * 5, -34, 34), L = Math.hypot(x - p.x, z - p.z); if (L < 2) continue;
            if (nearNet(x, z) || nearNet((x + p.x) / 2, (z + p.z) / 2)) continue;
            const along = sp > 0.5 ? (v.x * cx + v.z * cz) / sp : 0, slow = sp > 3 ? (1 - along) * 0.1 * sp / 10 : 0; let m = 9;
            for (const o of foes) for (const k of [0.45, 1]) { const qx = p.x + (x - p.x) * k, qz = p.z + (z - p.z) * k; m = Math.min(m, reach(o, qx, qz) - (L * k / SPEED + slow)); }
            const keep = 0.12 + 0.86 * sig((m + 0.12) * 6);
            const u = keep * worth(team, x, z) - (1 - keep) * loss(team, x, z) * more + 0.004 * along + (b.dx != null ? 0.006 * (b.dx * cx + b.dz * cz) : 0);
            if (u > bu) { bu = u; best = [cx, cz]; }
        }
        if (best) { b.dx = best[0]; b.dz = best[1]; }
        return { u: best ? bu * 0.96 : 0, dir: best };
    }
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.9;
    // fresh: secondi da quando ha il disco
    function decide(s) {
        const team = s.team, p = P(s), foes = aiOnIce(other(team)), k = skill(team), b = s.brain || (s.brain = {}), t = now();
        if (b.last !== undefined && t - b.last > 0.6) b.since = t; if (b.since == null) b.since = t; b.last = t;
        if (ED && ED.patient(s)) return { act: 'carry', u: 1, near: 9, dist: 99 };       // porta vuota, quinto uomo in arrivo: si aspetta
        const held = t - b.since, TA = window.HIL_TACTICS, go = carry(s, foes), px = puck.position.x, pz = puck.position.z;
        const dist = Math.hypot(p.x, LEN() - own(team, p.z)), near = foes.reduce((m, o) => Math.min(m, flat(P(o), p)), 99);
        const lp = lastPassInfo && lastPassInfo.team === team && lastPassInfo.from !== s && t - lastPassInfo.time < 1.2 ? lastPassInfo.from : null;
        const res = { act: 'carry', u: go.u + gauss() * k.noise * 0.5, near, dist };
        const sx = xg(team, px, pz, foes, lp ? P(lp).x : null) * (TA ? mix(1, TA.shootFactor(s, dist), 0.35) : 1) * (near < 1.1 ? 0.75 : 1);
        const pp = strength(team) > 0 ? 1 : 0;                              // un uomo in più: il disco vale di più, si aspetta il tiro buono
        const crash = aiOnIce(team).some(m => m !== s && Math.hypot(P(m).x, LEN() - own(team, P(m).z)) < 4.5);
        // un tiro vale il gol, la ribattuta (di più con un compagno davanti alla porta) e l'ingaggio in zona, meno il disco lasciato
        const su = sx * 1.25 + (dist < 17 ? (crash ? 0.03 : 0.012) : -0.03) - (pp && sx < 0.1 ? 0.035 : 0) + gauss() * k.noise;
        // disco arrivato dal basso o dall'altro lato: tiro di prima, la difesa è ancora voltata (43:15 della finale)
        const cross = lp && dist < 17 && held < 0.4 && (LEN() - own(team, P(lp).z) < 6 || Math.abs(P(lp).x - px) > 6) ? 0.03 + 0.02 * pp : 0;
        if (dist < 21 || (sx > 0.3)) if (su + cross > res.u) { res.act = 'shot'; res.u = su + cross; }
        // in fondo alla propria zona solo giocate sicure: o quella dello schema di uscita, o si tiene il disco
        const EX = window.HIL_EXITS; if (EX && own(team, p.z) <= 16) return Object.assign(res, { act: 'carry' }, EX.decide(s, mem[team]) || {}, { u: 1 });
        for (const m of aiOnIce(team)) {
            if (m === s) continue;
            const q = P(m), d0 = flat(q, p); if (d0 < 2.6 || d0 > 30) continue;
            const lt = Math.min(0.8, d0 / PUCK), x = q.x + m.velocity.x * lt, z = q.z + m.velocity.z * lt;
            if (Math.abs(x) > 17 || (nearNet((x + px) / 2, (z + pz) / 2) && d0 < 8)) continue;
            const ok = pass(px, pz, x, z, foes) * pEff(s, 'passing', 0.12), room = clamp(soonest(foes, x, z) * 1.6, 0.25, 1);
            const gain = Math.max(xg(team, x, z, foes, px) * 1.2 + 0.01, worth(team, x, z) * (0.55 + 0.5 * room));
            const mid = loss(team, (x + px) / 2, (z + pz) / 2);
            const bonus = (ED ? ED.passBonus(team, m) : 0) + (TA ? TA.passBonus(s, m, q) * 0.006 : 0) - (lp === m ? 0.02 : 0) - (held < 0.35 && !(xg(team, x, z, foes, px) > 0.12) ? 0.015 : 0);
            // dal fondo al punto (superiorità, difesa schiacciata) e scarico al compagno che arriva da dietro quando l'ingresso è chiuso
            const md = LEN() - own(team, z), cdep = LEN() - own(team, p.z);
            const low = cdep < 6 && md > 8.5 && md < 15 && Math.abs(x) < 7 && soonest(foes, x, z) > 0.45 ? 0.014 + 0.012 * pp : 0;
            const drop = cdep > 13 && cdep < 25 && near < 3.6 && md > cdep + 2.5 && d0 < 9 && -m.velocity.z * -dirOf(team) > 2 ? 0.014 : 0;
            const u = low + drop + ok * gain - (1 - ok) * mid * (pp ? 1.7 : 1.3) + bonus + gauss() * k.noise * 0.8;
            if (ok > 0.45 && u > res.u) { res.act = 'pass'; res.u = u; res.mate = m; }
        }
        // chiuso in fondo alla propria zona e nessuna linea buona: rilancio lungo la sponda o alto al centro, lontano dalla porta
        const od = own(team, p.z);
        if (od < 17 && near < 2.6) {
            const mates = aiOnIce(team).filter(m => m !== s);
            for (const x of [-15.2, -8, 0, 8, 15.2]) for (const d of [30, 39]) {
                const z = dirOf(team) * (d - goalOffsetZ), hx = mix(px, x, 0.4), hz = mix(pz, z, 0.4); if (nearNet(mix(px, x, 0.15), mix(pz, z, 0.15))) continue;
                const L = Math.hypot(x - px, z - pz); let block = 1;
                for (const o of foes) { const q = P(o), h = clamp(((q.x - px) * (x - px) + (q.z - pz) * (z - pz)) / (L * L), 0, 1); if (h * L < 9 && h > 0) block = Math.min(block, sig((Math.hypot(q.x - px - (x - px) * h, q.z - pz - (z - pz) * h) - 1.3) * 5)); }
                const mine = sig((soonest(foes, x, z) - soonest(mates, x, z)) * 4);
                const u = block * (mine * worth(team, x, z) - (1 - mine) * loss(team, x, z) * 0.55) - (1 - block) * loss(team, hx, hz) - 0.006 + gauss() * k.noise * 0.5;
                if (u > res.u) { res.act = 'clear'; res.u = u; res.to = { x, z, lift: 9, speed: 23 }; }
            }
        }
        return res;
    }
    // dove porta il disco il portatore (chiamata a ogni frame da getBotMovePlan)
    function carrierTarget(s) {
        const m = mem[s.team], b = s.brain || (s.brain = {}), t = now(), still = ED && !s.isHuman && ED.patient(s); if (still) return { v: still, speed: 0.3 };
        const go = !s.isHuman && window.HIL_EXITS && window.HIL_EXITS.target(s, m); if (go) return go;      // uscita dalla zona: src/game/Breakouts.js
        if (b.tc == null || t - b.tc > 0.12) { b.tc = t; carry(s, aiOnIce(other(s.team))); }
        if (b.dx == null) return null;
        const p = P(s); return { v: new THREE.Vector3(p.x + b.dx * 7, 0, p.z + b.dz * 7), speed: 1 };
    }

    // ---------- assegna i posti ai giocatori: distanza, ruolo, e chi l'aveva prima
    function assign(spots, bots, out) {
        const pairs = [], used = new Set();
        bots.forEach(b => spots.forEach(sp => pairs.push([flat(P(b), sp.v) - (b.brainKey === sp.key ? 2.5 : 0) - (sp.role && (b.fillRole || b.role) === sp.role ? 2 : 0) - (sp.first || 0), b, sp])));
        pairs.sort((a, b) => a[0] - b[0]);
        pairs.forEach(([, b, sp]) => { if (out.has(b) || used.has(sp)) return; used.add(sp); b.brainKey = sp.key; out.set(b, { v: sp.v, speed: sp.speed || 1.05, back: !!sp.back, key: sp.key, hold: sp.hold || sp.fixed }); });
        return out;
    }

    // ---------- attacco senza il disco
    function attack(team, plan, ctx) {
        const c = plan.carrier, cp = P(c), cd = own(team, cp.z), foes = ctx.opps, m = mem[team], t = now(), bots = ctx.bots.filter(b => b !== c), D = dirOf(team);
        const human = ctx.human && ctx.human !== c ? ctx.human : null, sg = Math.sign(cp.x) || 1;
        const out0 = window.HIL_EXITS && window.HIL_EXITS.plan(team, c, foes, bots, m);
        let spots;
        if (out0) spots = window.HIL_EXITS.spots(team, m);                 // uno degli schemi di uscita (src/game/Breakouts.js)
        else if (cd < 21) {                                                     // uscita: due sponde e il centro che si propone
            // sponda dalla parte del disco poco più avanti, centro che taglia davanti, l'altra ala già alta dietro la prima linea
            const d = clamp(cd + 8, 10, 20), w = 13.2;
            spots = [{ key: 'u1', v: at(team, sg * w, d) }, { key: 'u2', v: at(team, -sg * 10.5, d + 11) }, { key: 'uc', v: at(team, -cp.x * 0.2 + Math.sin(t * 0.9) * 4, d + 4), role: 'C' }];
            if (bots.length > 3) spots.push({ key: 'uf', v: at(team, 0, d + 18), role: 'C' });
        } else if (cd < LEN() - 23 || !plan.tac) {                         // corsie: larga, centrale davanti, e uno dietro come appoggio
            spots = [{ key: 'l1', v: at(team, -sg * 10.5, Math.min(cd + 7, LEN() - 5)) }, { key: 'l2', v: at(team, sg * (Math.abs(cp.x) > 7 ? 1.5 : 11), Math.min(cd + 10, LEN() - 4)) },
                { key: 'ls', v: at(team, cp.x * 0.45, cd - 6.5), role: 'D', hold: true, first: 2 }];
            if (bots.length > 3) spots.push({ key: 'l4', v: at(team, 0, Math.min(cd + 13, LEN() - 3)) });
        } else {
            // formazione scelta: ogni posto è un punto di partenza, poi ci si sposta dove il disco può arrivare
            spots = [...plan.tac.spots.entries()].map(([b, q], i) => ({ b, key: 'z' + i, v: q.v, speed: q.speed }));
        }
        const out = new Map();
        if (spots.length && spots[0].b) spots.forEach(q => out.set(q.b, { v: q.v, speed: q.speed, key: q.key }));
        else {
            if (human) { let bi = 0, bd = 1e9; spots.forEach((q, i) => { const d = flat(q.v, P(human)); if (d < bd) { bd = d; bi = i; } }); spots.splice(bi, 1); }
            assign(spots, bots, out);
        }
        // disco largo in zona: per qualche secondo un compagno taglia sul secondo palo e un altro resta alto per lo scarico (40:00, 74:28)
        if (cd > LEN() - 17 && cd < LEN() - 1 && Math.abs(cp.x) > 4) {
            if (m.bd == null || t - m.bd > 6) { m.bd = t; m.bdOn = Math.random() < (strength(team) > 0 ? 0.85 : 0.6); }
            if (m.bdOn && t - m.bd < 3) {
                const L = [...out.entries()].filter(([b, q]) => !q.hold), far = at(team, -sg * 2.5, LEN() - 2.3), pt = at(team, -sg * 1.5, LEN() - 11.5);
                const a = L.sort((x, y) => flat(P(x[0]), far) - flat(P(y[0]), far))[0]; if (a) { a[1].v = far; a[1].speed = 1.12; a[1].hold = true; }
                const b = L.slice(1).sort((x, y) => flat(P(x[0]), pt) - flat(P(y[0]), pt))[0]; if (b && L.length > 1) b[1].v = pt;
            }
        }
        // chi resta più indietro protegge la porta; gli altri cercano spazio attorno al loro posto
        const last = [...out.entries()].sort((a, b) => own(team, a[1].v.z) - own(team, b[1].v.z))[0], safe = last && (mood(team) < 0.25) ? last[0] : null;
        const help = cd < 18 && window.HIL_EXITS ? HIL_EXITS.K.help : 0;          // in uscita ci si fa trovare liberi subito, non quando il portatore è già chiuso
        out.forEach((q, b) => {
            if (q.hold && !help || (b === safe && cd > 21)) return;
            const bp = P(b); let bu = -9, bv = q.v;
            for (const [ox, oz] of OFF) {
                const x = clamp(q.v.x + ox, -16, 16), z = clamp(q.v.z + oz, -33.6, 33.6); if (nearNet(x, z)) continue;
                const ok = pass(cp.x, cp.z, x, z, foes), space = clamp(soonest(foes, x, z), 0, 1); let u = ok * (worth(team, x, z) + 0.6 * xg(team, x, z, foes, cp.x)) + 0.03 * ok + 0.02 * space + help * ok * Math.min(1, space * 1.6);
                u -= Math.hypot(ox, oz) * 0.0022 + flat({ x, z }, bp) * 0.0006 + (b.brainOff && Math.hypot(b.brainOff[0] - ox, b.brainOff[1] - oz) < 0.1 ? -0.008 : 0);
                out.forEach((r, o) => { if (o !== b) { const d = Math.hypot(r.v.x - x, r.v.z - z); if (d < 5) u -= (5 - d) * 0.008; } });
                const dc = Math.hypot(cp.x - x, cp.z - z); if (dc < 5) u -= (5 - dc) * 0.012;
                if (u > bu) { bu = u; bv = new THREE.Vector3(x, 0, z); b._o = [ox, oz]; }
            }
            b.brainOff = b._o; q.v = bv; q.speed = Math.max(q.speed || 1, 1.04);
        });
        if (ED) ED.attack(team, out, c);
        plan.tac = Object.assign(plan.tac || { kind: 'brain' }, { spots: out });
    }
    const OFF = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, 3], [3, -3], [-3, -3], [5.5, 0], [-5.5, 0]];

    // ---------- difesa
    // fino a che distanza dalla propria porta si va a prendere il portatore, secondo lo schema
    const LIMIT = { box_passive: 36, box_aggressive: 46, forecheck_neutral: 44, forecheck_high: 70, man_to_man: 60, triangle: 24, triangle_aggressive: 34 }, HOUSE = 13;
    function defend(team, plan, ctx) {
        const c = plan.carrier; if (!c || !plan.tac) return;
        const m = mem[team], k = skill(team), cp = P(c), cv = c.velocity, cs = cv.length(), cd = own(team, cp.z), D = dirOf(team), id = plan.tac.kind, dt = 0.15;
        const short = strength(team) < 0, grit = k.grit + mood(team) + (short ? -0.25 : strength(team) > 0 ? 0.15 : 0) + (id === 'forecheck_high' ? 0.15 : id === 'box_passive' ? -0.2 : 0);
        const all = ctx.human ? ctx.bots.concat(ctx.human) : ctx.bots, humanOn = ctx.human && flat(P(ctx.human), cp) < 2.4;
        const gk = skaters.find(s => s.team === team && s.isGoalie && !s.pulled), away = gk ? Math.hypot(P(gk).x - clamp(cp.x * 0.3, -1.3, 1.3), Math.max(0, own(team, P(gk).z) - 2.6)) : 9;
        if (cd <= HOUSE) {
            // zona di porta: lo schema. In più, porta scoperta: uno sulla linea; portatore pericoloso: il primo gli va addosso
            if (away > 1.4 && cd < 11) {
                const free = ctx.bots.filter(b => b !== plan.chaser), v = at(team, (gk ? -Math.sign(P(gk).x || 1) : 0) * 0.7, 0.5); let b = null, bd = 9; free.forEach(q => { const d = flat(P(q), v) - (q === m.line ? 2 : 0); if (d < bd) { bd = d; b = q; } });
                if (b) { plan.tac.spots.set(b, { v, speed: 1.12, back: true }); plan.marks.delete(b); m.line = b; }
            }
            cutThreats(team, plan, ctx, c, m);
            m.front = null; m.f1 = plan.chaser; return;
        }
        m.line = null;
        if (short && cd < 34 && triangle(team, plan, ctx, c, all, m)) return;
        const foes = ctx.opps.filter(o => o !== c), vc = Math.max(0, -cv.z * D), goalSide = b => own(team, P(b).z) < cd - 0.6;
        const toward = new THREE.Vector3(-Math.sin(c.rotationY), 0, -Math.cos(c.rotationY)).z * -D;         // 1: guarda la nostra porta, -1: le dà le spalle
        // primo uomo: chi ci arriva prima, con un vantaggio a chi è già dalla parte della porta e a chi ci stava andando
        const ix = cp.x + cv.x * 0.45, iz = cp.z + cv.z * 0.45, cost = b => reach(b, ix, iz) - (goalSide(b) ? 0.3 : 0) - (b === m.f1 ? (m.round ? 2 : 0.35) : 0) + (b.brainKey === 'last' ? 0.15 : 0);
        const rank = all.slice().sort((a, b) => cost(a) - cost(b)), f1 = rank[0]; if (!f1) return;
        m.f1 = f1;
        const behindUs = all.filter(b => b !== f1 && own(team, P(b).z) < cd - 2).length, threats = foes.filter(o => own(team, P(o).z) < cd + 6);
        const odd = threats.length + 1 - (all.filter(goalSide).length) > 0;
        const limit = LIMIT[id] + (grit > 0.9 ? 12 : grit < 0.6 ? -6 : 4), behindNet = cd > LEN() - 0.5;
        // occasione per aggredire: portatore lento, spalle alla porta, alla balaustra o già raggiunto
        m.t = m.c === c ? (m.t || 0) + dt : 0; m.c = c;
        m.still = cs < 3.2 || vc < 1.5 ? (m.still || 0) + dt : Math.max(0, (m.still || 0) - dt * 1.5);
        const trapped = toward < -0.2 || Math.abs(cp.x) > 12.5, gapF = flat(P(f1), cp), wait = k.wait * (short ? 2 : 1);
        // portatore fermo dietro la sua porta: a volte si va a stanarlo, più spesso si aspetta alti fra gli 8 e i 14 metri (84:06)
        if (!behindNet) m.hunt = null; else if (m.hunt == null) m.hunt = Math.random() < clamp((id === 'forecheck_high' ? 0.7 : id === 'man_to_man' ? 0.45 : id === 'forecheck_neutral' ? 0.25 : 0.12) + (grit - 0.9) * 0.5 + (mood(team) > 0.2 ? 0.2 : 0), 0.05, 0.9);
        let go; if (!behindNet) m.round = 0;
        if (!goalSide(f1)) go = cd < limit + 10;                            // preso alle spalle: lo si rincorre
        else if (cd > limit) go = m.still > wait * 2;                        // fuori dalla zona di pressing: si aspetta, ma non per sempre
        else if (behindNet) go = m.still > (m.hunt ? 1 + wait * 2.2 : 7 + wait * 2);                   // fermo dietro la sua porta: prima lo si contiene, poi si gira attorno alla rete
        else if (vc > 6.5) go = gapF < 3 && (behindUs > 0 || cd < 20);       // arriva lanciato: si accompagna e si entra quando è a tiro
        else go = trapped || behindUs > 0 || m.still > wait * 0.5 || grit > 1.05;
        if (odd && cd < 30 && behindUs === 0) go = false;                    // due contro uno: il passaggio è dell'ultimo uomo
        const out = new Map(), put = (b, v, speed, back) => { if (b && !b.isHuman) out.set(b, { v, speed, back: !!back }); };
        plan.chaser = null; plan.marks = new Map();
        // la rete è in mezzo: si passa dal palo più vicino al primo uomo, l'altro lato lo chiude chi copre
        const fp = P(f1), netBetween = behindNet && Math.abs(cp.x) < 3.4 && own(team, fp.z) < LEN() + 0.2;
        const ride = ED && !odd && !humanOn && !behindNet ? ED.shoulder(team, c, f1, cd) : null;
        if (ride) put(f1, ride.v, ride.speed, ride.back);
        else if (go && netBetween && !f1.isHuman && !humanOn) { const sg = m.still > 0 && m.round ? m.round : (m.round = fp.x >= cp.x ? 1 : -1); put(f1, at(team, sg * 3.1, own(team, fp.z) < LEN() - 1.5 && Math.abs(fp.x) < 2.6 ? LEN() - 1 : LEN() + 1.6), 1.14); }
        else if (go && !f1.isHuman && !humanOn) plan.chaser = f1;
        else if (!f1.isHuman) {
            const vf = Math.max(0, -f1.velocity.z * D), gap = behindNet ? (m.hunt ? 6 : 10.5) : clamp(mix(2.2, 5.2, (cd - 14) / 32), 2.2, 5.2) - (grit - 0.9) * 1.5;
            let fd = Math.min(cd - gap - Math.max(0, vc - vf) * 0.8, limit), fx = cp.x * mix(0.72, 0.9, clamp((40 - cd) / 27, 0, 1)) + cv.x * 0.2;
            if (behindNet) fx = (Math.sign(cv.x) || Math.sign(cp.x) || 1) * 2.2;
            if (vc > 3) fd = Math.min(fd, own(team, P(f1).z) - vc * 0.12);
            if (odd && cd < 28 && threats[0]) fx = mix(cp.x, P(threats.sort((a, b) => own(team, P(a).z) - own(team, P(b).z))[0]).x, 0.26);
            if (vc > 5) { const g = P(f1).x, room = Math.max(0.6, (cd - own(team, P(f1).z)) * 0.3); fx = clamp(fx, g - room, g + room); }
            put(f1, at(team, fx, Math.max(3.5, fd)), 1.14, gapF > 3.2 || vc < vf);
        }
        cover(team, plan, ctx, c, out, all.filter(b => b !== f1), foes, cd, limit, m, short);
        plan.tac.spots = out; plan.tac.retreat = true;
    }
    // con un uomo in meno: triangolo stretto davanti alla porta, come al 32:40 della partita. Il vertice sta sulla linea fra il disco e la
    // porta senza inseguire chi è largo, i due bassi si spostano con il disco. Si esce forte solo su chi è girato di spalle o perde il controllo
    function triangle(team, plan, ctx, c, all, m) {
        const cp = P(c), cd = own(team, cp.z), r = Math.hypot(cp.x, cd), D = dirOf(team), low = cd < 22, bots = ctx.bots;
        const near = all.slice().sort((a, b) => flat(P(a), cp) - flat(P(b), cp))[0], gap = near ? flat(P(near), cp) : 9;
        const back = Math.cos(c.rotationY) * D, out = new Map(), topR = clamp(r - 4.2, 7.5, low ? 10.5 : 14), sx = cp.x * 0.2;
        plan.marks = new Map(); plan.chaser = null; m.f1 = near;
        const spots = [{ key: 't0', v: at(team, cp.x / r * topR * 0.85, cd / r * topR), speed: 1.12, back: true }];
        const lowMen = ctx.opps.filter(o => o !== c && own(team, P(o).z) < 10).sort((a, b) => P(a).x - P(b).x);
        [-1, 1].forEach((sg, i) => {
            const o = lowMen.length > 1 ? lowMen[i ? lowMen.length - 1 : 0] : lowMen.find(q => Math.sign(P(q).x) === sg); let x = sg * 2.6 + sx, d = 4.4;
            if (o) { x = clamp(mix(x, P(o).x, 0.6), -5.5, 5.5); d = clamp(mix(d, own(team, P(o).z) + 0.5, 0.5), 2.6, 7); }      // l'uomo basso si tiene a portata di stecca
            spots.push({ key: 't' + (i + 1), v: at(team, x, d), speed: 1.12, back: true });
        });
        const human = ctx.human; if (human) { let bi = 0, bd = 1e9; spots.forEach((q, i) => { const d = flat(q.v, P(human)); if (d < bd) { bd = d; bi = i; } }); spots.splice(bi, 1); }
        assign(spots.slice(0, bots.length), bots, out);
        bots.forEach(b => { if (!out.has(b)) out.set(b, { v: at(team, sx, 6.5), speed: 1.1, back: true }); });
        if (near && !near.isHuman && gap < 3.4 && (back < -0.2 || c.velocity.length() < 1.5 && gap < 2)) { plan.chaser = near; out.delete(near); }
        plan.tac.spots = out; plan.tac.retreat = true; return true;
    }
    // chi non va sul portatore: linee di passaggio e uomini pericolosi, sempre dalla parte della porta; uno resta ultimo
    function cover(team, plan, ctx, c, out, rest, foes, cd, limit, m, short) {
        const cp = P(c), left = rest.filter(b => !b.isHuman), f2 = m.f1 ? own(team, P(m.f1).z) : cd;
        if (!left.length) return;
        const danger = o => { const q = P(o); return pass(cp.x, cp.z, q.x, q.z, []) * (worth(other(team), q.x, q.z) + 0.02) + 0.02 * clamp((cd - own(team, q.z)) / 20, -1, 1); };
        const list = foes.slice().sort((a, b) => danger(b) - danger(a)), spots = [];
        const lastD = clamp(Math.min(cd - 9, ...list.map(o => own(team, P(o).z) - 1.6)), 4.5, limit - 6), deep = cd > 34;
        list.forEach((o, i) => {
            const q = P(o), od = own(team, q.z), vx = o.velocity.x * 0.3, vz = o.velocity.z * 0.3;
            // lontano dalla porta si sta sulla linea di passaggio, vicino addosso all'uomo
            const lane = deep ? 0.34 : clamp((od - 10) / 50, 0.08, 0.3), x = mix(q.x + vx, cp.x, lane), z = mix(q.z + vz, cp.z, lane), d = Math.min(own(team, z), od - 1.1);
            spots.push({ key: 'm' + (o.jerseyNum || i), v: at(team, mix(x, 0, od < 24 ? 0.14 : 0.06), clamp(Math.min(d, cd - 1), 3.2, limit + 4)), speed: 1.12, back: true });
        });
        // con un uomo in meno, o più difensori che uomini: qualcuno sta al centro davanti alla porta
        const n = left.length; let use = spots.slice(0, n);
        if (n >= 2) { use = spots.slice(0, n - 1); use.push({ key: 'last', v: at(team, clamp(cp.x * 0.25, -4, 4) + (list[n - 1] ? P(list[n - 1]).x * 0.35 : 0), lastD), speed: 1.12, back: true, role: 'D', first: 3 }); }
        else if (use.length < n) use.push({ key: 'last', v: at(team, cp.x * 0.3, Math.max(4.5, f2 - 8)), speed: 1.12, back: true });
        assign(use, left, out);
        left.forEach(b => { if (!out.has(b)) out.set(b, { v: at(team, cp.x * 0.3, Math.max(4.5, cd - 9)), speed: 1.12, back: true }); });
    }
    // in zona: chi è vicino a un avversario libero davanti alla porta gli toglie il passaggio
    function cutThreats(team, plan, ctx, c, m) {
        const cp = P(c); if (!plan.tac.spots.size) return;
        ctx.opps.forEach(o => {
            if (o === c) return; const q = P(o), od = own(team, q.z); if (od > 12 || Math.abs(q.x) > 8 || od < 0) return;
            let b = null, bd = 6; plan.tac.spots.forEach((sp, k) => { if (sp.taken) return; const d = flat(P(k), q); if (d < bd && !k.isHuman) { bd = d; b = k; } });
            if (!b || ctx.human && flat(P(ctx.human), q) < 1.8) return;
            const g = at(team, 0, 0), dx = g.x - q.x, dz = g.z - q.z, l = Math.hypot(dx, dz) || 1, lx = cp.x - q.x, lz = cp.z - q.z, ll = Math.hypot(lx, lz) || 1;
            plan.tac.spots.set(b, { v: new THREE.Vector3(q.x + dx / l * 0.75 + lx / ll * 0.55, 0, q.z + dz / l * 0.75 + lz / ll * 0.55), speed: 1.12, back: true, taken: true });
        });
    }

    // ---------- disco libero
    function loose(team, plan, ctx) {
        const bots = ctx.bots, foes = ctx.opps, p = puck.position, m = mem[team], v = puckPhysics.velocity;
        const eta = s => { const q = aiInterceptPoint(s, 12.5); return { q, t: reach(s, q.x, q.z) }; };
        let best = null, bt = 9; bots.forEach(b => { const e = eta(b); const t = e.t - (b === m.f1 ? 0.12 : 0); if (t < bt) { bt = t; best = b; } });
        const ht = ctx.human ? eta(ctx.human).t : 9, ot = foes.reduce((q, o) => Math.min(q, eta(o).t), 9), ours = Math.min(bt, ht), win = ours < ot + 0.12;
        plan.chaser = ht < bt - 0.15 ? null : best; m.f1 = best;
        const pd = own(team, p.z), sg = Math.sign(p.x) || 1, rest = bots.filter(b => b !== plan.chaser), short = strength(team) < 0, spots = [];
        // il secondo arriva subito dietro, pronto a raccogliere: dal lato della porta
        spots.push({ key: 'k2', v: at(team, p.x * 0.72 + v.x * 0.2, pd - (win ? 4 : 5.5)), speed: 1.1 });
        spots.push({ key: 'k3', v: at(team, clamp(p.x * 0.15, -3, 3), clamp(pd - 13, 4.5, 34)), speed: 1.05, role: 'D', back: true, first: 1.5 });
        spots.push(win && !short ? { key: 'k4', v: at(team, -sg * 9.5, Math.min(pd + 6, LEN() - 5)), speed: 1.05 } : { key: 'k4', v: at(team, -sg * 6, clamp(pd - 7, 4.5, 40)), speed: 1.08, back: true });
        spots.push({ key: 'k5', v: at(team, 0, Math.min(pd + 4, LEN() - 4)), speed: 1.05 });
        if (ctx.human && plan.chaser) { let bi = -1, bd = 8; spots.forEach((q, i) => { const d = flat(q.v, P(ctx.human)); if (q.key !== 'k3' && d < bd) { bd = d; bi = i; } }); if (bi >= 0) spots.splice(bi, 1); }
        plan.tac = { kind: 'loose', spots: assign(spots, rest, new Map()) };
    }

    // ---------- il disco ce l'ha un portiere (src/game/GoaliePlay.js): i suoi si aprono ai lati, uno avversario va a disturbare
    function keeper(team, plan, ctx, g) {
        const bots = ctx.bots, mine = g.team === team, spots = [], D = P(g).x >= 0 ? 1 : -1;
        plan.chaser = null; plan.marks = new Map();
        if (mine) spots.push({ key: 'g1', v: at(team, -D * 9.5, 7), speed: 1.08 }, { key: 'g2', v: at(team, D * 10.5, 9), speed: 1.08 }, { key: 'g3', v: at(team, -D * 3, 17), speed: 1.05, role: 'C' }, { key: 'g4', v: at(team, D * 9, 24), speed: 1.05 }, { key: 'g5', v: at(team, 0, 26), speed: 1 });
        else {
            let bd = 15; bots.forEach(b => { const d = flat(P(b), puck.position); if (d < bd) { bd = d; plan.chaser = b; } });
            if (ctx.human && flat(P(ctx.human), puck.position) < bd) plan.chaser = null;
            const L = LEN();
            spots.push({ key: 'k1', v: at(team, 6, L - 15), speed: 1.05 }, { key: 'k2', v: at(team, -6, L - 17), speed: 1.05 }, { key: 'k3', v: at(team, 0, L - 26), speed: 1.05, role: 'D', back: true }, { key: 'k4', v: at(team, 0, L - 19), speed: 1.05 });
        }
        if (ctx.human) { let bi = 0, bd = 1e9; spots.forEach((q, i) => { const d = flat(q.v, P(ctx.human)); if (d < bd) { bd = d; bi = i; } }); spots.splice(bi, 1); }
        plan.tac = { kind: 'loose', spots: assign(spots, bots.filter(b => b !== plan.chaser), new Map()) };
    }

    function annotate(team, plan, ctx) {
        if (!plan) return;
        const kc = currentPuckCarrier, kg = plan.mode === 'loose' && kc && kc.gkPlay && kc.gkPlay.phase && !kc.gkPlay.gone ? kc : null;
        if (kg) return keeper(team, plan, ctx, kg);
        if (plan.mode === 'attack' && plan.carrier) { mem[team].still = 0; attack(team, plan, ctx); }
        else if (plan.mode === 'defend' && plan.carrier) { mem[team].play = null; defend(team, plan, ctx); }
        else if (plan.mode === 'loose') loose(team, plan, ctx);
    }
    window.HIL_BRAIN = { annotate, decide, carrierTarget, skill, mood, est: { reach, pass, xg, worth }, own, reset() { mem.home = {}; mem.guest = {}; if (ED) ED.reset(); }, mem };
})();
