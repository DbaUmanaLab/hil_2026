// --- src/game/Tactics.js ---
// SCHEMI DI GIOCO: ogni squadra (anche quella della CPU) ha uno schema offensivo, uno difensivo, uno per il
// power play (4 contro 3) e uno per il penalty killing (3 contro 4).
//  - si scelgono nella presentazione della partita (src/ui/MatchIntro.js) per entrambe le squadre e si cambiano
//    a partita in corso dal menu di pausa (pagina "Schemi di gioco"); le scelte dell'utente restano salvate per
//    squadra (localStorage 'hil_tactics');
//  - la CPU li cambia da sola se non riesce a tirare o se subisce troppo (coachUpdate);
//  - in partita: annotate() aggiunge al piano dell'AI di squadra (updateAiTeamPlans in index.html) i posti della
//    formazione e chi va in pressing; carrierTarget(), shootFactor(), passBonus() e onPass() orientano il
//    portatore. Senza questo file l'AI gioca come prima.
// Script classico: a runtime usa i globali dello script principale di index.html (puck, skaters, goalOffsetZ,
// aiAttackDir, getUserTeam, getCpuTeam, allowedSkaters, matchStats, scoreHome/scoreGuest, CLUB_RATINGS, ...).
(function () {
    'use strict';
    const tr = (s, ...a) => (window._t ? window._t(s, ...a) : s.replace(/\{(\d+)\}/g, (m, i) => a[i]));
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    // globali dello script principale di index.html (anche let/const, che non stanno su window): un lettore per nome
    const getters = {};
    const G = name => (getters[name] || (getters[name] = new Function('try { return ' + name + '; } catch (e) { return undefined; }')))();

    // =====================================================================
    // CATALOGO
    // Posti delle formazioni: x laterale in metri (negativo = lato dell'ala sinistra), d profondità in metri dalla
    // linea di porta (avversaria per attacco e power play, propria per difesa e penalty killing; negativo = dietro
    // la porta). r: ruolo che quel posto preferisce.
    // =====================================================================
    const CATS = [
        { key: 'off', label: 'Attacco', sub: 'Possesso e costruzione' },
        { key: 'def', label: 'Difesa', sub: 'Senza il disco' },
        { key: 'pp', label: 'Power play', sub: '4 contro 3' },
        { key: 'pk', label: 'Penalty killing', sub: '3 contro 4' }
    ];
    const CYCLE_LOOP = [[-7, 2], [-3, -2.4], [3, -2.4], [7, 2], [3.5, 6.5], [-3.5, 6.5]];
    const TACTICS = {
        off: [
            { id: 'diamond', label: 'Rombo 1-2-1', short: 'Rombo',
                desc: 'Difensore alto al centro, ali larghissime sulle balaustre e il centro davanti al portiere per fare velo e raccogliere i rimbalzi. Passaggi rapidi e tiri dalla distanza.',
                spots: [{ x: 0, d: 13, r: 'D' }, { x: -8, d: 7.5, r: 'LW' }, { x: 8, d: 7.5, r: 'RW' }, { x: 0, d: 3.2, r: 'C' }] },
            { id: 'box22', label: 'Quadrato 2-2', short: 'Quadrato',
                desc: 'Due giocatori alti e due vicini alla porta avversaria. Più copertura contro i contropiedi: ideale per gestire il vantaggio senza rischiare.',
                spots: [{ x: -5, d: 13.5, r: 'D' }, { x: 5, d: 13.5, r: 'C' }, { x: -3.5, d: 3.8, r: 'LW' }, { x: 3.5, d: 3.8, r: 'RW' }] },
            { id: 'cycle', label: 'Cycle (giro dietro porta)', short: 'Cycle',
                desc: 'Il disco gira negli angoli e dietro la porta con una rotazione a tre, per stancare i difensori e aprire linee di passaggio verso lo slot.',
                spots: [{ x: 0, d: 13, r: 'D' }] },
            { id: 'giveandgo', label: 'Dai e vai con cambio lato', short: 'Dai e vai',
                desc: 'Passaggi orizzontali rapidi da un lato all\'altro per spostare il portiere da un palo all\'altro prima del tiro al volo (one-timer). Chi passa taglia verso la porta.',
                spots: [{ x: 0, d: 12, r: 'D' }, { x: -7.5, d: 5, r: 'LW' }, { x: 7.5, d: 5, r: 'RW' }, { x: 0, d: 4, r: 'C' }] }
        ],
        def: [
            { id: 'box_passive', label: 'Box passivo', short: 'Box passivo',
                desc: 'Quadrato stretto davanti al portiere: si chiude lo slot e si lasciano agli avversari solo tiri dalla distanza o dagli angoli.',
                spots: [{ x: -3, d: 2.8, r: 'D' }, { x: 3, d: 2.8, r: 'C' }, { x: -3.4, d: 8, r: 'LW' }, { x: 3.4, d: 8, r: 'RW' }] },
            { id: 'box_aggressive', label: 'Box aggressivo', short: 'Box aggressivo',
                desc: 'Lo stesso quadrato un po\' più alto: chi è più vicino esce a contrastare il portatore appena entra nella zona.',
                spots: [{ x: -3.2, d: 3.4, r: 'D' }, { x: 3.2, d: 3.4, r: 'C' }, { x: -3.8, d: 9.2, r: 'LW' }, { x: 3.8, d: 9.2, r: 'RW' }] },
            { id: 'forecheck_high', label: '1-2-1 pressione alta', short: '1-2-1 alto',
                desc: 'Un attaccante pressa il portatore fino dietro la porta avversaria, due giocatori coprono le balaustre e il difensore resta arretrato a protezione della porta.',
                spots: [{ x: 0, d: 15.5, r: 'C', press: true }, { x: -8, d: 10, r: 'LW' }, { x: 8, d: 10, r: 'RW' }, { x: 0, d: 4.5, r: 'D' }] },
            { id: 'forecheck_neutral', label: '1-2-1 attesa a metà pista', short: '1-2-1 neutro',
                desc: 'Si aspetta a metà pista per intercettare i passaggi: il pressing sul portatore parte solo quando supera la metà campo.',
                spots: [{ x: 0, d: 16, r: 'C' }, { x: -7.5, d: 12, r: 'LW' }, { x: 7.5, d: 12, r: 'RW' }, { x: 0, d: 5.5, r: 'D' }] },
            { id: 'man_to_man', label: 'Uomo su uomo', short: 'Uomo su uomo',
                desc: 'Ogni giocatore marca stretto un avversario. Molto efficace contro chi fa girare il disco veloce, ma stanca di più.',
                spots: [] }
        ],
        pp: [
            { id: 'umbrella', label: 'Ombrello', short: 'Ombrello',
                desc: 'Un regista alto al centro, due ali alte quasi sulla sua linea e un giocatore davanti al portiere: una linea a tre molto larga per muovere la difesa e liberare il tiro.',
                spots: [{ x: 0, d: 12.5, r: 'D' }, { x: -7, d: 10, r: 'LW' }, { x: 7, d: 10, r: 'RW' }, { x: 0, d: 2.8, r: 'C' }] },
            { id: 'pp13', label: '1-3 (rombo offensivo)', short: '1-3',
                desc: 'Simile all\'ombrello, ma con un giocatore fisso dietro la linea di porta per triangolazioni strette intorno all\'area del portiere.',
                spots: [{ x: 0, d: 12.5, r: 'D' }, { x: -6.5, d: 6, r: 'LW' }, { x: 6.5, d: 6, r: 'RW' }, { x: 1.2, d: -1.8, r: 'C' }] }
        ],
        pk: [
            { id: 'triangle', label: 'Triangolo compatto', short: 'Triangolo',
                desc: 'Due difensori bassi ai lati dello slot e un attaccante al vertice che chiude le linee di passaggio. Il triangolo ruota compatto seguendo il disco.',
                spots: [{ x: -2.9, d: 3.4, r: 'D' }, { x: 2.9, d: 3.4, r: 'LW' }, { x: 0, d: 8.5, r: 'C' }] },
            { id: 'triangle_aggressive', label: 'Triangolo aggressivo', short: 'Triangolo aggr.',
                desc: 'Lo stesso triangolo, ma il vertice va a pressare il regista avversario per forzare l\'errore e spingere il disco negli angoli.',
                spots: [{ x: -2.9, d: 3.6, r: 'D' }, { x: 2.9, d: 3.6, r: 'LW' }, { x: 0, d: 10, r: 'C', press: true }] }
        ]
    };
    const byId = {};
    Object.keys(TACTICS).forEach(cat => TACTICS[cat].forEach(t => { t.cat = cat; byId[t.id] = t; }));
    const valid = (cat, id) => !!(byId[id] && byId[id].cat === cat);

    // =====================================================================
    // SCELTE: predefinite per squadra (dai rating), poi quelle salvate dall'utente
    // =====================================================================
    const STORE = 'hil_tactics';
    function loadSaved() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
    function saveFor(clubId, t) {
        try { const all = loadSaved(); all[clubId] = Object.assign({}, t); localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { /* niente */ }
    }
    function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function defaultsFor(clubId) {
        const RT = G('CLUB_RATINGS') || {};
        const r = RT[clubId] || { off: 70, def: 70, goa: 70 };
        const avg = (r.off + r.def + r.goa) / 3, h = hash(String(clubId));
        const off = r.off >= r.def + 3 ? 'diamond' : r.def >= r.off + 3 ? 'box22' : ['diamond', 'cycle', 'giveandgo'][h % 3];
        const def = avg >= 78 ? 'forecheck_high' : avg < 64 ? 'box_passive' : r.def > r.off ? 'box_aggressive' : (h >> 3) % 4 === 0 ? 'man_to_man' : 'forecheck_neutral';
        return { off, def, pp: (h >> 5) % 3 === 0 ? 'pp13' : 'umbrella', pk: avg >= 78 ? 'triangle_aggressive' : 'triangle' };
    }
    function initialFor(clubId) {
        const t = defaultsFor(clubId), saved = loadSaved()[clubId];
        if (saved) CATS.forEach(c => { if (valid(c.key, saved[c.key])) t[c.key] = saved[c.key]; });
        return t;
    }

    // stato della partita (o della presentazione che la precede)
    const state = { clubs: { home: null, guest: null }, home: null, guest: null };
    function prepare(homeClub, guestClub) {
        if (state.clubs.home !== homeClub || !state.home) state.home = initialFor(homeClub);
        if (state.clubs.guest !== guestClub || !state.guest) state.guest = initialFor(guestClub);
        state.clubs = { home: homeClub, guest: guestClub };
        return state;
    }
    // inizio partita: si tengono le scelte fatte nella presentazione (stesse squadre), altrimenti quelle salvate
    function beginMatch(homeClub, guestClub) {
        prepare(homeClub, guestClub);
        coach.reset();
        T.time = 0;
        lastOwn.home = lastOwn.guest = -1e9;
        (G('skaters') || []).forEach(s => { s.tacCutUntil = 0; s.tacSpot = null; });
    }
    function get(team) { return state[team] || defaultsFor(state.clubs[team] || ''); }
    function clubOf(team) {
        const mc = G('matchConfig');
        return state.clubs[team] || (mc ? (team === 'home' ? mc.homeClub : mc.guestClub) : '');
    }
    // by: 'user' (salvata per la squadra) o 'cpu' (solo per questa partita)
    function set(team, cat, id, by) {
        if (!valid(cat, id)) return false;
        if (!state[team]) state[team] = initialFor(clubOf(team));
        if (state[team][cat] === id) return false;
        state[team][cat] = id;
        if (by !== 'cpu') saveFor(clubOf(team), state[team]);
        window.dispatchEvent(new CustomEvent('hil:tactics', { detail: { team, cat, id, by } }));
        return true;
    }

    // =====================================================================
    // GEOMETRIA
    // =====================================================================
    const dirOf = team => (team === 'home' ? -1 : 1);                 // verso d'attacco (come aiAttackDir)
    const goalZ = () => G('goalOffsetZ') || 31;
    const sideSign = team => (team === 'home' ? 1 : -1);              // come le corsie delle ali nell'AI
    // posto (x, d) nella zona d'attacco o nella propria zona → coordinate della pista
    function attackPoint(team, x, d, v) {
        const dir = dirOf(team);
        return (v || new THREE.Vector3()).set(x * sideSign(team), 0, dir * goalZ() - dir * d);
    }
    function defendPoint(team, x, d, v) {
        const dir = dirOf(team);
        return (v || new THREE.Vector3()).set(x * sideSign(team), 0, -dir * goalZ() + dir * d);
    }
    // profondità di un punto dalla porta avversaria / dalla propria porta (metri)
    const depthAttack = (team, p) => (p.z - dirOf(team) * goalZ()) * -dirOf(team);
    const depthOwn = (team, p) => (p.z + dirOf(team) * goalZ()) * dirOf(team);
    const roleOf = s => s.fillRole || s.role;
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

    function situation(team) {
        const allowed = G('allowedSkaters');
        if (typeof allowed !== 'function') return 'even';
        const a = allowed(team), b = allowed(team === 'home' ? 'guest' : 'home');
        return a > b ? 'pp' : a < b ? 'pk' : 'even';
    }

    // assegna i posti: chi è già "fisso" (portatore, giocatore umano) occupa il posto più vicino (tranne quelli
    // con keep, che restano sempre coperti); gli altri si distribuiscono per distanza, con una preferenza per il
    // proprio ruolo e per il posto che avevano prima
    function assign(spots, bots, fixed) {
        const free = spots.slice();
        fixed.forEach(f => {
            if (!f) return;
            let bi = -1, bd = Infinity;
            free.forEach((sp, i) => { if (sp.keep) return; const d = flat(sp.v, f.mesh.position); if (d < bd) { bd = d; bi = i; } });
            if (bi >= 0) free.splice(bi, 1);
        });
        const pairs = [];
        bots.forEach(b => free.forEach(sp => {
            let cost = flat(sp.v, b.mesh.position);
            if (sp.r === roleOf(b)) cost -= 3;
            if (b.tacSpot === sp.key) cost -= 2.5;                       // isteresi: niente scambi continui
            pairs.push({ b, sp, cost });
        }));
        pairs.sort((a, c) => a.cost - c.cost);
        const out = new Map(), usedS = new Set();
        pairs.forEach(p => {
            if (out.has(p.b) || usedS.has(p.sp)) return;
            out.set(p.b, { v: p.sp.v, speed: p.sp.speed || 0.95 });
            p.b.tacSpot = p.sp.key;
            usedS.add(p.sp);
        });
        return out;
    }

    function cyclePoint(team, u, v) {
        const n = CYCLE_LOOP.length;
        const k = ((u % n) + n) % n, i = Math.floor(k), f = k - i;
        const a = CYCLE_LOOP[i], b = CYCLE_LOOP[(i + 1) % n];
        return attackPoint(team, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, v);
    }

    // =====================================================================
    // PIANO TATTICO (chiamato da updateAiTeamPlans ~7 volte al secondo per squadra)
    // ctx: { bots, human, opps, carrier }
    // Imposta plan.tac = { kind, spots: Map(skater → { v, speed }) }; per le difese a zona sceglie chi va in
    // pressing (plan.chaser, anche nessuno) e svuota le marcature; per l'uomo su uomo marcature strette.
    // =====================================================================
    // ---------- transizione negativa: appena perso il disco non si corre subito in difesa
    // Per qualche secondo il più vicino aggredisce il portatore, un altro chiude la linea di passaggio verso il
    // compagno più pericoloso e gli altri marcano lato porta chi è vicino; poi i posti scivolano a poco a poco in
    // quelli dello schema difensivo. Durata secondo lo schema (più lunga col pressing alto) e la difficoltà della
    // CPU. Niente transizione in inferiorità numerica (si torna subito nel triangolo) né col portatore già vicino
    // alla nostra porta.
    const lastOwn = { home: -1e9, guest: -1e9 };                          // ultimo istante col disco (T.time)
    const FALL_BACK = { box_passive: 3.0, box_aggressive: 3.8, forecheck_neutral: 3.4, forecheck_high: 5.2, man_to_man: 4.0 };   // secondi di gioco
    function transitionWeight(team, id, cd) {
        if (situation(team) === 'pk') return 0;
        const cpuFn = G('getCpuTeam'), mc = G('matchConfig');
        const diffK = typeof cpuFn === 'function' && cpuFn() === team && mc ? ({ easy: 0.75, normal: 1, hard: 1.25 }[mc.difficulty] || 1) : 1;
        const dur = (FALL_BACK[id] || 3) * diffK;
        const since = T.time - lastOwn[team];
        if (since >= dur) return 0;
        const hold = dur * 0.45;                                         // pressione piena, poi ritorno graduale
        const w = since <= hold ? 1 : 1 - (since - hold) / (dur - hold);
        return w * clamp((cd - 8) / 10, 0, 1);
    }
    // ---------- portatore fermo o che tergiversa: qualunque sia lo schema, dopo un po' il più vicino va a pressarlo.
    // Gli schemi a zona aspettano il portatore in posizione e senza questa regola chi resta fermo col disco nella sua
    // difesa non veniva mai attaccato. "Fermo" = lento (sotto 2,2 m/s) o senza guadagnare terreno verso la nostra porta.
    // L'attesa dipende dalla difficoltà della CPU; il pressing dura finché il portatore non riparte deciso.
    const idleState = { home: { c: null, t: 0, at: 0, d: 0 }, guest: { c: null, t: 0, at: 0, d: 0 } };
    const IDLE_PATIENCE = { easy: 2.4, normal: 1.4, hard: 0.8 };
    const NET_FRONT_DEPTH = 17;                                          // metri dalla nostra porta: zona di difesa
    function carrierIdle(team, c, cd) {
        const st = idleState[team], now = T.time;
        const dt = Math.min(0.5, Math.max(0, now - st.at));
        st.at = now;
        if (st.c !== c) { st.c = c; st.t = 0; st.d = cd; return 0; }
        const slow = c.velocity ? c.velocity.length() < 2.2 : false;
        const advancing = st.d - cd > dt * 2.5;                         // si avvicina alla nostra porta ad almeno 2,5 m/s
        st.d = cd;
        st.t = slow || !advancing ? st.t + dt : Math.max(0, st.t - dt * 2);
        return st.t;
    }
    function idlePatience(team) {
        const cpuFn = G('getCpuTeam'), mc = G('matchConfig');
        const isCpu = typeof cpuFn === 'function' && cpuFn() === team;
        return (isCpu && mc && IDLE_PATIENCE[mc.difficulty]) || IDLE_PATIENCE.normal;
    }

    function counterPress(team, plan, ctx, map, w, c, humanOnIt) {
        const cp = c.mesh.position;
        const own = defendPoint(team, 0, 0);
        const goalSide = (p, gap) => { const v = own.clone().sub(p).setY(0); const l = v.length() || 1; return p.clone().setY(0).addScaledVector(v, gap / l); };
        const blend = (target, b) => { const sc = map.get(b); return { v: sc ? target.clone().lerp(sc.v, 1 - w) : target, speed: 1.08 }; };
        const nearestTo = (list, p) => { let b = null, bd = Infinity; list.forEach(k => { const d = flat(k.mesh.position, p); if (d < bd) { bd = d; b = k; } }); return b; };
        const press = humanOnIt ? null : nearestTo(ctx.bots, cp);
        let rest = ctx.bots.filter(b => b !== press);
        const out = new Map();
        // ricevitori più pericolosi prima: i più vicini alla nostra porta
        const receivers = ctx.opps.filter(o => o !== c).sort((a, b) => depthOwn(team, a.mesh.position) - depthOwn(team, b.mesh.position));
        receivers.forEach((o, i) => {
            if (!rest.length) return;
            const op = o.mesh.position;
            // il primo: sulla linea di passaggio, poco oltre metà strada; gli altri: marcatura lato porta
            const target = i === 0 ? goalSide(cp.clone().lerp(op, 0.55), 0.6) : goalSide(op, 1.6);
            const b = nearestTo(rest, target);
            rest = rest.filter(k => k !== b);
            out.set(b, blend(target, b));
        });
        rest.forEach(b => { if (map.get(b)) out.set(b, map.get(b)); });
        plan.chaser = press;
        plan.marks = new Map();
        plan.tac.spots = out;
        plan.tac.transition = w;
    }

    function annotate(team, plan, ctx) {
        const P = G('puck') ? G('puck').position : null;
        if (!P || !plan) return;
        const sit = situation(team);
        const tac = get(team);
        const now = T.time;
        if (plan.mode === 'attack') lastOwn[team] = now;
        if (plan.mode === 'attack' && plan.carrier) {
            if (sit === 'pk') return;                                    // in inferiorità: si libera e basta
            const c = plan.carrier;
            if (depthAttack(team, c.mesh.position) > 24) return;           // ancora in transizione: AI di sempre
            const id = sit === 'pp' ? tac.pp : tac.off;
            const def = byId[id];
            // nel Cycle il difensore alto resta sempre a protezione: il portatore fa parte della rotazione
            const spots = def.spots.map((sp, i) => ({ key: id + i, r: sp.r, keep: id === 'cycle', v: attackPoint(team, sp.x, sp.d), speed: 0.95 }));
            if (id === 'cycle') {
                const u = now / 2.2;                                     // la rotazione avanza di un posto ogni 2,2 s
                [0, 2, 4].forEach((o, k) => spots.push({ key: 'cyc' + k, r: k === 0 ? 'C' : k === 1 ? 'LW' : 'RW', v: cyclePoint(team, u + o), speed: 1.0 }));
            }
            const fixed = [c];
            if (ctx.human && ctx.human !== c) fixed.push(ctx.human);
            const bots = ctx.bots.filter(b => b !== c);
            const map = assign(spots, bots, fixed);
            // dai e vai: chi ha appena passato taglia verso la porta
            bots.forEach(b => {
                if (b.tacCutUntil > now) map.set(b, { v: attackPoint(team, 0.8 * (b.mesh.position.x >= 0 ? 1 : -1) * sideSign(team), 3.6), speed: 1.12 });
            });
            plan.tac = { kind: id, spots: map };
            return;
        }
        if (plan.mode === 'defend' && plan.carrier) {
            const c = plan.carrier, cp = c.mesh.position;
            const cd = depthOwn(team, cp);                               // quanto il portatore è vicino alla nostra porta
            const bots = ctx.bots;
            const nearest = list => { let b = null, bd = Infinity; list.forEach(k => { const d = flat(k.mesh.position, cp); if (d < bd) { bd = d; b = k; } }); return b; };
            const humanOnIt = ctx.human && flat(ctx.human.mesh.position, cp) < 2.2;
            let id = tac.def;
            if (sit === 'pk') id = tac.pk;
            if (id === 'man_to_man') {
                // marcature a uomo stabili: ognuno tiene il suo avversario finché è in pista
                const marks = new Map(), taken = new Set();
                bots.forEach(b => { const o = b.tacMark; if (o && o.onIce && ctx.opps.includes(o) && !taken.has(o)) { marks.set(b, o); taken.add(o); } });
                const freeB = bots.filter(b => !marks.has(b));
                const freeO = ctx.opps.filter(o => !taken.has(o));
                const pairs = [];
                freeB.forEach(b => freeO.forEach(o => pairs.push({ b, o, d: flat(b.mesh.position, o.mesh.position) })));
                pairs.sort((a, b) => a.d - b.d);
                pairs.forEach(p => { if (marks.has(p.b) || taken.has(p.o)) return; marks.set(p.b, p.o); taken.add(p.o); p.b.tacMark = p.o; });
                // chi marca il portatore lo pressa; gli altri stanno addosso al loro uomo
                let chaser = null;
                marks.forEach((o, b) => { if (o === c) chaser = b; });
                plan.chaser = humanOnIt ? null : (chaser || plan.chaser);
                // appena perso il disco: aggredisce il più vicino al portatore, anche se marcava un altro
                if (!humanOnIt && transitionWeight(team, id, cd) > 0) {
                    let near = null, nd = Infinity;
                    bots.forEach(k => { const d = flat(k.mesh.position, cp); if (d < nd) { nd = d; near = k; } });
                    if (near) plan.chaser = near;
                }
                if (plan.chaser) marks.delete(plan.chaser);
                plan.marks = marks;
                plan.markGap = 1.0;
                plan.markLerp = 0.05;
                plan.tac = { kind: id, spots: new Map() };
                return;
            }
            const def = byId[id];
            if (!def) return;
            const shift = clamp(P.x * 0.2, -1.8, 1.8) * sideSign(team);   // la zona scivola verso il lato del disco
            let spots = def.spots.map((sp, i) => ({ key: id + i, r: sp.r, press: sp.press, v: defendPoint(team, sp.x + shift, sp.d), speed: 1.0 }));
            let chaser = null;
            if (id === 'box_passive') chaser = cd < 9.5 ? nearest(bots) : null;
            else if (id === 'box_aggressive') chaser = cd < 16 ? nearest(bots) : null;
            else if (id === 'forecheck_high') {
                chaser = nearest(bots);
                // le ali coprono le balaustre fra il portatore e la nostra porta, il difensore resta dietro
                const wd = clamp(cd - 6, 8, 40);
                spots = spots.filter(sp => !sp.press).map(sp => sp.r === 'D' ? sp
                    : Object.assign(sp, { v: defendPoint(team, (sp.v.x * sideSign(team) < 0 ? -8.5 : 8.5), wd) }));
                spots.forEach(sp => { if (sp.r === 'D') sp.v.x = clamp(P.x * 0.3, -4, 4); });
            } else if (id === 'forecheck_neutral') {
                // si aspetta a metà pista: il pressing parte quando il portatore entra nella nostra metà
                if (cd < goalZ() + 2) chaser = nearest(bots);
                else spots.forEach(sp => {
                    if (sp.r === 'C') { sp.v = defendPoint(team, 0, goalZ()); sp.v.x = clamp(P.x * 0.4, -5, 5); }     // a centro pista, in linea col disco
                    else if (sp.r !== 'D') sp.v = defendPoint(team, sp.v.x * sideSign(team) < 0 ? -7.5 : 7.5, goalZ() - 5);
                });
                if (chaser) spots = spots.filter(sp => sp.r !== 'C');
            } else if (id === 'triangle' || id === 'triangle_aggressive') {
                // vertice fra il disco e lo slot; i due bassi scivolano verso l'angolo del disco
                const vtx = spots.find(sp => sp.press || sp.r === 'C');
                if (vtx) vtx.v = defendPoint(team, clamp(P.x * 0.35, -4, 4) * sideSign(team), id === 'triangle' ? 8.5 : 10);
                spots.forEach(sp => { if (sp !== vtx) sp.v.x += clamp(P.x * 0.12, -1, 1); });
                const corner = Math.abs(cp.x) > 6 && cd < 7;
                if (id === 'triangle_aggressive' && cd < 20) chaser = nearest(bots);
                else if (id === 'triangle' && cd > 7 && cd < 14) chaser = nearest(bots);
                else if (corner) chaser = nearest(bots);
                if (chaser && vtx && id === 'triangle_aggressive') spots = spots.filter(sp => sp !== vtx);
            }
            // portatore fermo da troppo: pressing comunque (il vertice o il centro lasciano il loro posto)
            if (!chaser && carrierIdle(team, c, cd) > idlePatience(team)) {
                chaser = nearest(bots);
                if (chaser) spots = spots.filter(sp => sp !== spots.find(s2 => s2.press || s2.r === 'C'));
            } else if (chaser) carrierIdle(team, c, cd);
            // difesa della porta, qualunque schema: col portatore nella nostra zona il più vicino gli va addosso
            // e un secondo si mette fra lui e la porta (senza, gli schemi a zona aspettavano al loro posto e chi
            // puntava dritto al portiere arrivava al tiro indisturbato)
            const own = defendPoint(team, 0, 0);
            const inZone = cd < NET_FRONT_DEPTH;
            if (inZone && !chaser && !humanOnIt) chaser = nearest(bots);
            let blocker = null, blockAt = null;
            if (inZone) {
                const toGoal = own.clone().sub(cp).setY(0);
                const dg = toGoal.length();
                if (dg > 2.2) {
                    // sulla linea portatore-porta, 2-3,5 m davanti a lui ma mai dentro l'area del portiere
                    blockAt = cp.clone().setY(0).addScaledVector(toGoal, Math.min(3.5, Math.max(2, dg * 0.35)) / dg);
                    const pool = bots.filter(b => b !== chaser);
                    let bd = Infinity;
                    pool.forEach(b => { const d = flat(b.mesh.position, blockAt); if (d < bd) { bd = d; blocker = b; } });
                }
            }
            if (humanOnIt) chaser = null;
            plan.chaser = chaser;
            plan.marks = new Map();                                      // difesa a zona: niente marcature
            const fixed = [];
            if (ctx.human) fixed.push(ctx.human);
            const map = assign(spots, bots.filter(b => b !== chaser && b !== blocker), fixed);
            plan.tac = { kind: id, spots: map };
            const w = transitionWeight(team, id, cd);
            if (w > 0) counterPress(team, plan, ctx, assign(spots, bots, fixed), w, c, humanOnIt);
            if (blocker && blockAt && blocker !== plan.chaser) plan.tac.spots.set(blocker, { v: blockAt, speed: 1.12 });
        }
    }

    // portatore: nel Cycle porta il disco negli angoli e dietro la porta invece di puntare dritto allo slot
    function carrierTarget(s) {
        const team = s.team;
        if (situation(team) !== 'even' || get(team).off !== 'cycle') return null;
        const p = s.mesh.position;
        if (depthAttack(team, p) > 15) return null;
        // punto dell'anello più vicino, poi quello successivo nel verso della rotazione
        let bi = 0, bd = Infinity;
        CYCLE_LOOP.forEach((pt, i) => { const d = flat(attackPoint(team, pt[0], pt[1]), p); if (d < bd) { bd = d; bi = i; } });
        const nx = CYCLE_LOOP[(bi + (bd < 2.5 ? 1 : 0)) % CYCLE_LOOP.length];
        return attackPoint(team, nx[0], nx[1]);
    }

    // il passaggio appena fatto arriva dall'altro lato della pista? (per il tiro al volo del dai e vai)
    function crossPassFresh(s) {
        const lp = G('lastPassInfo');
        const clk = G('clock');
        if (!lp || !lp.from || lp.team !== s.team || lp.from === s || !clk) return false;
        if (clk.getElapsed() - lp.time > 0.9) return false;
        return Math.abs(lp.from.mesh.position.x - s.mesh.position.x) > 6;
    }
    // moltiplicatore della probabilità di tiro del portatore AI
    function shootFactor(s, distGoal) {
        const team = s.team, sit = situation(team), t = get(team);
        const id = sit === 'pp' ? t.pp : sit === 'pk' ? null : t.off;
        const far = distGoal >= 13, mid = distGoal >= 7 && distGoal < 13;
        switch (id) {
            case 'diamond': return far ? 1.6 : 1;
            case 'box22': return far ? 0.75 : 1;
            case 'cycle': return far ? 0.35 : mid ? 0.6 : 1.15;
            case 'giveandgo': return crossPassFresh(s) ? 2.2 : (mid || far) ? 0.6 : 1;
            case 'umbrella': return far ? 1.5 : 1;
            case 'pp13': return far ? 0.8 : 1.2;
            default: return 1;
        }
    }
    // bonus al punteggio di un passaggio dell'AI verso il compagno m (lead: dove lo riceverà)
    function passBonus(s, m, lead) {
        const team = s.team, sit = situation(team), t = get(team);
        const id = sit === 'pp' ? t.pp : sit === 'pk' ? null : t.off;
        const dA = depthAttack(team, lead);
        const p = s.mesh.position;
        switch (id) {
            case 'cycle': return dA < 7 && Math.abs(lead.x) < 4 ? 3 : 0;                       // verso lo slot
            case 'giveandgo': return Math.sign(lead.x) !== Math.sign(p.x) && Math.abs(lead.x - p.x) > 5 ? 3.5 : 0;   // cambio lato
            case 'diamond': return dA > 10 && Math.abs(lead.x) < 3 ? 1.5 : 0;                   // al difensore alto per il tiro
            case 'umbrella': return dA > 8 ? 2 : 0;                                            // giro sulla linea a tre
            case 'pp13': return dA < 1 || (dA < 6 && Math.abs(lead.x) < 3) ? 2.5 : 0;           // dietro porta e slot
            default: return 0;
        }
    }
    function onPass(s) {
        if (situation(s.team) === 'even' && get(s.team).off === 'giveandgo' && depthAttack(s.team, s.mesh.position) < 18) s.tacCutUntil = T.time + 1.6;
        if (s.team) coach.passes[s.team] = (coach.passes[s.team] || 0) + 1;
    }
    // l'uomo su uomo stanca di più
    function staminaFactor(team) { return get(team).def === 'man_to_man' ? 1.15 : 1; }

    // =====================================================================
    // ALLENATORE DELLA CPU: ogni ~20 s di gioco guarda tiri, gol e passaggi dell'ultimo periodo di tempo e,
    // se serve, cambia schema (al massimo ogni ~35 s per categoria). Avvisa con un messaggio a schermo.
    // =====================================================================
    const coach = {
        reset() {
            this.acc = 0; this.last = null; this.lastChange = { off: -99, def: -99, pp: -99, pk: -99 };
            this.passes = { home: 0, guest: 0 }; this.window = []; this.ppTime = 0; this.pkTime = 0; this.log = [];
            this.tried = { off: [], def: [], pp: [], pk: [] };              // schemi già provati (niente avanti e indietro)
        }
    };
    coach.reset();
    function snapshot(cpu) {
        const ms = G('matchStats') || {};
        const user = cpu === 'home' ? 'guest' : 'home';
        const score = { home: G('scoreHome') || 0, guest: G('scoreGuest') || 0 };
        return { sf: ms[cpu + 'Shots'] || 0, sa: ms[user + 'Shots'] || 0, gf: score[cpu], ga: score[user], up: coach.passes[user] || 0 };
    }
    function cpuChange(cpu, cat, id, why) {
        if (!id || T.time - coach.lastChange[cat] < 35) return false;
        const from = state[cpu] && state[cpu][cat];
        if (!set(cpu, cat, id, 'cpu')) return false;
        if (from && !coach.tried[cat].includes(from)) coach.tried[cat].push(from);
        coach.lastChange[cat] = T.time;
        coach.log.push({ t: Math.round(T.time), cat, id, why });
        const toast = G('showHudToast');
        const catLabel = (CATS.find(c => c.key === cat) || {}).label || cat;
        if (typeof toast === 'function') toast(tr('CPU • {0}: {1}', tr(catLabel).toUpperCase(), tr(byId[id].short).toUpperCase()));
        return true;
    }
    // prossimo schema da provare: il primo della lista di preferenza non ancora tentato in questa partita;
    // provati tutti, si ricomincia (tenendo fuori quello attuale)
    function nextOf(cat, cur, prefer) {
        const all = prefer.concat(TACTICS[cat].map(t => t.id)).filter((id, i, a) => valid(cat, id) && id !== cur && a.indexOf(id) === i);
        let pick = all.find(id => !coach.tried[cat].includes(id));
        if (!pick) { coach.tried[cat] = []; pick = all[0]; }
        return pick;
    }
    function coachUpdate(dt) {
        T.time += dt;
        const cpuFn = G('getCpuTeam');
        if (typeof cpuFn !== 'function') return;
        const cpu = cpuFn();
        if (!cpu || !state[cpu]) return;
        const sit = situation(cpu);
        if (sit === 'pp') coach.ppTime += dt; else if (sit === 'pk') coach.pkTime += dt;
        coach.acc += dt;
        if (coach.acc < 20) return;
        coach.acc = 0;
        const now = snapshot(cpu);
        const prev = coach.last || { sf: 0, sa: 0, gf: 0, ga: 0, up: 0 };
        coach.last = now;
        const d = { sf: now.sf - prev.sf, sa: now.sa - prev.sa, gf: now.gf - prev.gf, ga: now.ga - prev.ga, up: now.up - prev.up };
        coach.window.push(d);
        if (coach.window.length > 3) coach.window.shift();
        const sum = k => coach.window.reduce((a, w) => a + w[k], 0);
        const t = state[cpu];
        const diff = now.gf - now.ga;
        const per = G('currentPeriod') || 1, totP = G('TOTAL_PERIODS') || 2, gt = G('gameTime') || 0, dur = G('PERIOD_DURATION_SECONDS') || 1200;
        const late = per >= totP && gt < dur * 0.35;

        // finale di partita: si gestisce il vantaggio o si attacca a testa bassa
        if (late && diff >= 2) {
            cpuChange(cpu, 'off', 'box22', 'vantaggio');
            cpuChange(cpu, 'def', 'box_passive', 'vantaggio');
            return;
        }
        if (late && diff < 0) {
            cpuChange(cpu, 'off', t.off === 'diamond' ? 'cycle' : 'diamond', 'rimonta');
            cpuChange(cpu, 'def', 'forecheck_high', 'rimonta');
            return;
        }
        // power play sterile / penalty killing che subisce
        if (coach.ppTime > 12 && d.sf <= 1) { cpuChange(cpu, 'pp', nextOf('pp', t.pp, []), 'power play sterile'); coach.ppTime = 0; }
        if (coach.pkTime > 8 && (d.ga > 0 || d.sa >= 3)) { cpuChange(cpu, 'pk', nextOf('pk', t.pk, []), 'penalty killing'); coach.pkTime = 0; }
        // subisce troppo: chiude lo slot, oppure marca a uomo chi fa girare tanto il disco
        if (d.ga > 0 || sum('sa') >= 6) {
            // chi fa girare tanto il disco si marca a uomo; altrimenti prima si chiude lo slot
            const prefer = sum('up') >= 14 ? ['man_to_man', 'box_passive'] : ['box_passive', 'box_aggressive', 'forecheck_neutral', 'man_to_man'];
            if (cpuChange(cpu, 'def', nextOf('def', t.def, prefer), 'subisce')) return;
        }
        // non riesce ad andare al tiro: cambia il modo di costruire
        if (coach.window.length >= 2 && sum('sf') <= 2 && (diff <= 0 || sum('sf') === 0)) {
            cpuChange(cpu, 'off', nextOf('off', t.off, ['cycle', 'giveandgo', 'diamond', 'box22']), 'pochi tiri');
        }
    }

    // =====================================================================
    // INTERFACCIA: schede degli schemi (presentazione della partita, menu di pausa)
    // =====================================================================
    // Lavagna dello schema: mezza pista vista dall'alto, porta in alto. Giocatori con il ruolo, avversari in
    // rosso, frecce curve: passaggio (bianco tratteggiato), movimento (arancio), tiro (oro).
    function svgDiagram(t) {
        const X = x => 100 + x * 7.2, Y = d => 30 + d * 6.1;
        const own = t.cat === 'def' || t.cat === 'pk';
        let s = `<svg viewBox="0 0 200 178" class="tc-svg" aria-hidden="true">
            <defs>
                <linearGradient id="tcIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c66ad"/><stop offset="1" stop-color="#173a6b"/></linearGradient>
                <marker id="tcAw" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker>
                <marker id="tcAo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fb923c"/></marker>
                <marker id="tcAg" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fde047"/></marker>
            </defs>
            <path d="M4 178V34Q4 4 34 4H166Q196 4 196 34V178" fill="url(#tcIce)" class="tc-rink"/>
            ${[-1, 1].map(k => `<circle cx="${X(k * 6.5)}" cy="${Y(6.5)}" r="17" class="tc-fo"/><circle cx="${X(k * 6.5)}" cy="${Y(6.5)}" r="1.8" class="tc-fod"/>`).join('')}
            <line x1="4" y1="${Y(0)}" x2="196" y2="${Y(0)}" class="tc-gl"/>
            <path d="M${X(-1.8)} ${Y(0)}A13 13 0 0 0 ${X(1.8)} ${Y(0)}Z" class="tc-crease"/>
            <rect x="${X(-1.1)}" y="${Y(-1.3)}" width="${7.2 * 2.2}" height="${6.1 * 1.3}" rx="2" class="tc-goal"/>`;
        const P = (x, d) => [X(x), Y(d)];
        // freccia curva da (x1,d1) a (x2,d2); bend: quanto si incurva (px, segno = lato); accorciata per non coprire il gettone
        const arrow = (x1, d1, x2, d2, kind, bend = 0, trimEnd = 10) => {
            const [ax, ay] = P(x1, d1), [bx, by] = P(x2, d2);
            const mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay) || 1;
            const cx = mx - (by - ay) / len * bend, cy = my + (bx - ax) / len * bend;
            const pull = (px, py, qx, qy, k) => { const l = Math.hypot(qx - px, qy - py) || 1; return [px + (qx - px) / l * k, py + (qy - py) / l * k]; };
            const [sx, sy] = pull(ax, ay, cx, cy, 9), [ex, ey] = pull(bx, by, cx, cy, trimEnd);
            const mk = kind === 'move' ? 'tcAo' : kind === 'shot' ? 'tcAg' : 'tcAw';
            return `<path d="M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" class="tc-arrow is-${kind}" marker-end="url(#${mk})"/>`;
        };
        const tok = (x, d, role, cls) => `<g class="tc-p ${cls || ''}" transform="translate(${X(x).toFixed(1)} ${Y(d).toFixed(1)})"><circle r="8.2"/>${role ? `<text y="2.6" class="${role.length > 1 ? 'is-2' : ''}">${role}</text>` : ''}</g>`;
        const opp = (x, d) => tok(x, d, '', 'is-opp');
        const zone = pts => `<polygon points="${pts.map(p => P(p.x, p.d).join(',')).join(' ')}" class="tc-zone"/>`;
        const sp = t.spots;
        let marks = '', players = '';
        switch (t.id) {
            case 'diamond':
                marks += arrow(-8, 7.5, 0, 13, 'pass', -10) + arrow(0, 13, 0, 1.2, 'shot', 0, 4);
                break;
            case 'box22':
                marks += zone(sp.slice(0, 2).concat([sp[3], sp[2]])) + arrow(-5, 13.5, 5, 13.5, 'pass', 8) + arrow(5, 13.5, 3.5, 3.8, 'pass', -6);
                break;
            case 'cycle': {
                const pts = CYCLE_LOOP.concat([CYCLE_LOOP[0]]).map(p => P(p[0], p[1]).join(',')).join(' ');
                marks += `<polyline points="${pts}" class="tc-loop"/>`;
                [0, 2, 4].forEach(i => { const p = CYCLE_LOOP[i], q = CYCLE_LOOP[i + 1]; marks += arrow(p[0], p[1], q[0], q[1], 'move', 0, 3); });
                players += tok(-7, 2, 'LW') + tok(3, -2.4, 'C') + tok(3.5, 6.5, 'RW');
                break;
            }
            case 'giveandgo':
                marks += arrow(-7.5, 5, 7.5, 5, 'pass', 12) + arrow(-7.5, 5, -1.4, 2.4, 'move', -6, 3) + arrow(7.5, 5, 0.9, 0.9, 'shot', 0, 4);
                break;
            case 'box_passive':
            case 'box_aggressive':
                marks += zone([sp[0], sp[1], sp[3], sp[2]]);
                if (t.id === 'box_aggressive') { players += opp(7.4, 13.6); marks += arrow(3.8, 9.2, 7.4, 13.6, 'move', 4); }
                else players += opp(0, 15);
                break;
            case 'forecheck_high':
                players += opp(1.5, 19.5);
                marks += arrow(0, 15.5, 1.5, 19.5, 'move', 3) + `<line x1="${X(-8)}" y1="${Y(10)}" x2="${X(-8)}" y2="${Y(17)}" class="tc-lane"/><line x1="${X(8)}" y1="${Y(10)}" x2="${X(8)}" y2="${Y(17)}" class="tc-lane"/>`;
                break;
            case 'forecheck_neutral':
                marks += `<line x1="4" y1="${Y(16)}" x2="196" y2="${Y(16)}" class="tc-mid"/>`;
                players += opp(-3, 20);
                break;
            case 'man_to_man':
                [[-6.5, 6.5], [6.5, 6.5], [0, 12], [-2, 2.8]].forEach(([x, d]) => {
                    marks += `<line x1="${X(x)}" y1="${Y(d)}" x2="${X(x)}" y2="${Y(d + 2.9)}" class="tc-tie"/>`;
                    players += opp(x, d + 2.9);
                });
                players += tok(-6.5, 6.5, 'LW') + tok(6.5, 6.5, 'RW') + tok(0, 12, 'C') + tok(-2, 2.8, 'D');
                break;
            case 'umbrella':
                marks += arrow(0, 12.5, -7, 10, 'pass', -6) + arrow(0, 12.5, 7, 10, 'pass', 6) + arrow(7, 10, 0.9, 0.9, 'shot', 0, 4);
                break;
            case 'pp13':
                marks += arrow(1.2, -1.8, -6.5, 6, 'pass', 8) + arrow(1.2, -1.8, 6.5, 6, 'pass', -8) + arrow(-6.5, 6, 0, 3.6, 'pass', 4, 4);
                break;
            case 'triangle':
            case 'triangle_aggressive':
                marks += zone(sp);
                players += opp(0, t.id === 'triangle' ? 14 : 15.5);
                if (t.id === 'triangle_aggressive') marks += arrow(0, 10, 0, 15.5, 'move', 0);
                break;
        }
        if (t.id !== 'cycle' && t.id !== 'man_to_man') sp.forEach(p => { players += tok(p.x, p.d, p.r, p.press ? 'is-press' : ''); });
        if (t.id === 'cycle') players += tok(0, 13, 'D');
        s += marks + players;
        s += `<text x="100" y="173" class="tc-cap">${esc(tr(own ? 'davanti alla tua porta' : 'zona d\'attacco'))}</text>`;
        return s + '</svg>';
    }

    // categoria mostrata nelle schede (una alla volta)
    let uiCat = 'off';
    // html delle schede delle quattro categorie + gli schemi della categoria aperta; editable: si può scegliere
    function catTabsHtml(team) {
        const cur = get(team);
        return `<div class="tc-cats" role="tablist">${CATS.map(k => `<button type="button" role="tab" class="tc-cattab${k.key === uiCat ? ' is-on' : ''}" data-tc-tab="${k.key}" aria-selected="${k.key === uiCat}">
                <small>${esc(tr(k.sub))}</small><b>${esc(tr(k.label))}</b><em>${esc(tr(byId[cur[k.key]].short))}</em></button>`).join('')}</div>`;
    }
    function panelHtml(team, editable, withTabs = true) {
        const cur = get(team);
        const c = CATS.find(k => k.key === uiCat) || CATS[0];
        const opts = TACTICS[c.key];
        const sel = byId[cur[c.key]];
        return `${withTabs ? catTabsHtml(team) : ''}
            <section class="tc-cat" data-cat="${c.key}">
            <div class="tc-opts" style="--n:${opts.length}">${opts.map(t => {
                const on = cur[c.key] === t.id;
                return `<button type="button" class="tc-opt${on ? ' is-on' : ''}" data-tc-cat="${c.key}" data-tc-id="${t.id}"${editable ? '' : ' disabled'}${on ? ' aria-pressed="true"' : ''}>
                    <span class="tc-pic">${svgDiagram(t)}${on ? `<i class="tc-badge">✓ ${esc(tr('In uso'))}</i>` : ''}</span>
                    <span class="tc-name">${esc(tr(t.label))}</span>
                </button>`;
            }).join('')}</div>
            <div class="tc-detail" aria-live="polite"><b>${esc(tr(sel.label))}</b><span>${esc(tr(sel.desc))}</span></div>
        </section>`;
    }
    // righe compatte "Attacco: Rombo · Difesa: Box ..." (presentazione della partita)
    function summaryHtml(team) {
        const cur = get(team);
        return CATS.map(c => `<span class="tc-chip"><small>${esc(tr(c.key === 'off' ? 'ATT' : c.key === 'def' ? 'DIF' : c.key === 'pp' ? 'PP' : 'PK'))}</small>${esc(tr(byId[cur[c.key]].short))}</span>`).join('');
    }
    // onChange(cat, id): schema cambiato; onTab(cat): aperta un'altra categoria (entrambe ridisegnano)
    function bindPanel(root, team, onChange, onTab) {
        const detail = root.querySelector('.tc-detail');
        const showDetail = id => {
            const t = byId[id];
            if (!detail || !t) return;
            detail.innerHTML = `<b>${esc(tr(t.label))}</b><span>${esc(tr(t.desc))}</span>`;
        };
        const selId = () => { const on = root.querySelector('.tc-opt.is-on'); return on && on.dataset.tcId; };
        root.querySelectorAll('[data-tc-id]').forEach(b => {
            b.addEventListener('click', () => {
                if (b.disabled) return;
                if (set(team, b.dataset.tcCat, b.dataset.tcId, 'user') && onChange) onChange(b.dataset.tcCat, b.dataset.tcId);
            });
            // descrizione dello schema sotto il cursore / col fuoco (tastiera e gamepad), altrimenti quello in uso
            ['mouseenter', 'focus'].forEach(ev => b.addEventListener(ev, () => showDetail(b.dataset.tcId)));
            ['mouseleave', 'blur'].forEach(ev => b.addEventListener(ev, () => showDetail(selId())));
        });
        root.querySelectorAll('[data-tc-tab]').forEach(b => {
            b.addEventListener('click', () => {
                if (uiCat === b.dataset.tcTab) return;
                uiCat = b.dataset.tcTab;
                if (onTab) onTab(uiCat);
            });
        });
    }
    const focusEl = el => { if (!el) return; if (window.UIKit && window.UIKit.focus) window.UIKit.focus(el); else try { el.focus({ preventScroll: true }); } catch (e) { /* niente */ } };
    // categoria da aprire: in power play / inferiorità quella che vale in quel momento
    function defaultCat(team) { const sit = situation(team); return sit === 'pp' || sit === 'pk' ? sit : 'off'; }

    // finestra degli schemi (presentazione della partita): schede per Casa e Ospiti, entrambe modificabili
    function openPicker(opts) {
        opts = opts || {};
        const mc = G('matchConfig') || {};
        prepare(mc.homeClub, mc.guestClub);
        const userFn = G('getUserTeam');
        const user = typeof userFn === 'function' ? userFn() : 'home';
        let side = opts.side || user;
        uiCat = opts.cat || 'off';
        const R = G('CLUB_ROSTERS') || {};
        const name = t => (R[state.clubs[t]] || {}).name || t;
        const o = document.createElement('div');
        o.className = 'cp-overlay tc-overlay';
        const render = () => {
            o.innerHTML = `<div class="tc-panel" role="dialog" aria-modal="true" aria-label="${esc(tr('Schemi di gioco'))}" data-fit="12">
                <div class="tc-head">
                    <span class="mi-kicker">${esc(tr('Schemi di gioco'))}</span>
                    <div class="tc-tabs">${['home', 'guest'].map(t => `<button type="button" class="tc-tab${t === side ? ' is-on' : ''}" data-tc-side="${t}"${t === side ? ' data-focus' : ''}>
                        <small>${esc(tr(t === 'home' ? 'Casa' : 'Ospiti'))} • ${esc(t === user ? tr('Tu') : 'CPU')}</small><b translate="no">${esc(name(t))}</b></button>`).join('')}</div>
                    <p class="tc-note">${esc(side === user ? tr('Gli schemi della tua squadra: li segue anche la CPU che muove i tuoi compagni. Puoi cambiarli in partita dal menu di pausa.') : tr('Gli schemi con cui parte la CPU: in partita li cambierà da sola se non riesce a tirare o se subisce troppo.'))}</p>
                </div>
                ${catTabsHtml(side)}
                <div class="tc-body" data-pager="y" data-pager-items=".tc-opt, .tc-detail">${panelHtml(side, true, false)}</div>
                <div class="mi-actions"><button type="button" class="mi-btn is-go" data-tc-close data-keyback>${esc(tr('Fatto'))}</button></div>
            </div>`;
            o.querySelectorAll('[data-tc-side]').forEach(b => b.onclick = () => { side = b.dataset.tcSide; render(); focusEl(o.querySelector(`[data-tc-side="${side}"]`)); });
            bindPanel(o, side,
                () => { render(); focusEl(o.querySelector('.tc-opt.is-on')); },
                cat => { render(); focusEl(o.querySelector(`[data-tc-tab="${cat}"]`)); });
            o.querySelector('[data-tc-close]').onclick = close;
            if (window.UIKit && window.UIKit.fitAll) requestAnimationFrame(() => window.UIKit.fitAll());
        };
        let done = false;
        function close() {
            if (done) return;
            done = true;
            o.classList.remove('is-in');
            setTimeout(() => o.remove(), 180);
            if (opts.onClose) opts.onClose();
        }
        o.addEventListener('click', e => { if (e.target === o) close(); });
        render();
        document.body.appendChild(o);
        requestAnimationFrame(() => o.classList.add('is-in'));
        const f = o.querySelector('[data-focus]');
        if (f) { if (window.UIKit && window.UIKit.focus) window.UIKit.focus(f); else f.focus({ preventScroll: true }); }
        return o;
    }

    // pagina del menu di pausa: la propria squadra modificabile, quella della CPU in sola lettura
    function renderPause(container, keepCat) {
        if (!container) return;
        const userFn = G('getUserTeam');
        const user = typeof userFn === 'function' ? userFn() : 'home';
        const cpu = user === 'home' ? 'guest' : 'home';
        if (!keepCat) uiCat = defaultCat(user);
        const R = G('CLUB_ROSTERS') || {};
        const sit = situation(user);
        const sitTxt = sit === 'pp' ? tr('Sei in power play: vale lo schema di power play.') : sit === 'pk' ? tr('Sei in inferiorità numerica: vale lo schema di penalty killing.') : '';
        const cpuLog = coach.log.length ? coach.log[coach.log.length - 1] : null;
        container.innerHTML = `${sitTxt ? `<p class="tc-note is-sit">${esc(sitTxt)}</p>` : ''}
            <div class="tc-body is-pause">${panelHtml(user, true)}</div>
            <div class="tc-cpu"><h4>${esc(tr('Avversario (CPU)'))} • <span translate="no">${esc((R[state.clubs[cpu]] || {}).name || '')}</span></h4>
                <div class="tc-chips">${summaryHtml(cpu)}</div>
                ${cpuLog ? `<small>${esc(tr('Ultimo cambio della CPU: {0}', tr(byId[cpuLog.id].label)))}</small>` : ''}</div>`;
        const refit = () => { if (window.UIKit && window.UIKit.refreshPagers) window.UIKit.refreshPagers(); };
        bindPanel(container, user,
            () => { renderPause(container, true); refit(); focusEl(container.querySelector('.tc-opt.is-on')); },
            cat => { renderPause(container, true); refit(); focusEl(container.querySelector(`[data-tc-tab="${cat}"]`)); });
    }

    const T = {
        CATS, TACTICS, byId, state, time: 0,
        defaultsFor, prepare, beginMatch, get, set, situation,
        annotate, carrierTarget, shootFactor, passBonus, onPass, staminaFactor, coachUpdate,
        openPicker, renderPause, summaryHtml, svgDiagram, coachLog: () => coach.log.slice()
    };
    window.HIL_TACTICS = T;
})();
