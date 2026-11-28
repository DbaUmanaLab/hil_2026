// --- src/competition/cup.js ---
// COPPA ITALIA (FISR) a cinque fasi, da ottobre a marzo. Script classico caricato dopo competition.js:
// usa window.Competition.engine (simulazione, righe dei risultati) e i globali di index.html (CLUB_ROSTERS,
// CLUB_RATINGS, CLUB_IDS, ARENA_CATALOG, HOME_CLUB_ARENAS, logoSrcOf). La usano la modalità torneo
// (competition.js) e Hockey Manager (calendario della stagione).
//
// REGOLAMENTO (stagione 2026/27, adattato alle squadre presenti nel gioco)
//  1. Prima fase (3º weekend di ottobre): le squadre di Serie B (e quelle di A fuori dalle prime nove della
//     stagione precedente) in gironi preliminari da 3-4 in sede unica, sola andata. Passano 14 squadre: le
//     migliori per posizione nel girone, poi punti, differenza reti e reti fatte a partita.
//  2. Seconda fase (2º weekend di novembre): le 14 qualificate in gare secche (1ª-14ª, 2ª-13ª, ...): 7 passano.
//  3. Terza fase (2º weekend di dicembre): entrano le 4 squadre di A eliminate ai quarti dei play-off scudetto
//     della stagione precedente e la vincitrice dei play-out (qui: la 9ª di A). 12 squadre in 4 gironi da 3 in
//     sede unica (casa della squadra di A), sorteggiati in modo che nessun girone sia di una sola categoria:
//     passa la prima di ogni girone.
//  4. Quarta fase (ultimo sabato di gennaio): entrano le 4 semifinaliste dello scudetto della stagione
//     precedente, ognuna contro una vincitrice dei gironi (sorteggio, in casa la squadra di A), gara secca.
//  5. Final Four (1º weekend di marzo): sede unica (estratta fra le quattro), semifinali il sabato e finale la
//     domenica. Tutte le gare senza pareggio: supplementare a golden goal e rigori.
//  Nella modalità torneo la "stagione precedente" è stimata dal rating (con un po' di caso); in Hockey Manager
//  si usano i risultati veri della Serie A appena conclusa.
(function () {
    const NAME = 'Coppa Italia';
    const LOGO = 'assets/logos/coppa_italia.png';
    const PHASES = [
        { id: 'P1', label: 'Prima fase', kind: 'groups' },
        { id: 'P2', label: 'Seconda fase', kind: 'ko' },
        { id: 'P3', label: 'Terza fase', kind: 'groups' },
        { id: 'P4', label: 'Quarta fase', kind: 'ko' },
        { id: 'F4', label: 'Final Four', kind: 'f4' }
    ];
    const Q1 = 14;                       // qualificate dalla prima fase
    const Q2 = 7;                        // qualificate dalla seconda fase
    const P3_GROUPS = 4;
    const SUNSET = [17.1, 17.7, 18.3, 20.0, 20.5, 21.0, 21.0, 20.4, 19.5, 18.6, 17.0, 16.7];   // gen..dic, Italia
    const WEEKDAY = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
    const GROUP_IDS = 'ABCDEFGH';

    const ENG = () => window.Competition.engine;
    const club = id => CLUB_ROSTERS[id];
    const clubName = id => (club(id) ? club(id).name : id);
    const short = id => (club(id) ? club(id).shortName || club(id).name : id);
    const logo = id => (typeof logoSrcOf === 'function' ? logoSrcOf(id) : `assets/logos/${id}.png`);
    const ratingOf = id => (typeof CLUB_RATINGS !== 'undefined' && CLUB_RATINGS[id]) || { off: 70, def: 70, goa: 70 };
    const avg = id => { const r = ratingOf(id); return (r.off + r.def + r.goa) / 3; };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const tr = (s, ...a) => (typeof _t === 'function' ? _t(s, ...a) : s);
    const arenaOf = id => (HOME_CLUB_ARENAS[id] || id);
    const arenaTitle = id => { const a = ARENA_CATALOG[arenaOf(id)]; return a ? a.shortTitle : ''; };
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    const leagueTeams = lg => CLUB_IDS.filter(id => club(id) && club(id).league === lg);
    const winnerOf = f => ENG().winnerOf(f);

    // ------------------------------------------------------------------ partecipanti
    function eligibleTeams() { return leagueTeams('SERIE A').concat(leagueTeams('SERIE B')); }
    // classifica della Serie A "della stagione precedente" stimata dal rating (modalità torneo)
    function ratingRankA(teams) {
        return (teams || leagueTeams('SERIE A')).map(id => ({ id, v: avg(id) + (Math.random() - 0.5) * 6 })).sort((a, b) => b.v - a.v).map(x => x.id);
    }
    // opts: { user, year, A: Serie A in ordine di piazzamento della stagione precedente, B: Serie B }
    function create(opts) {
        const A = (opts.A && opts.A.length ? opts.A : ratingRankA()).slice();
        const B = (opts.B || leagueTeams('SERIE B')).slice();
        const cup = {
            v: 2, year: opts.year, user: opts.user || null,
            entry: { p1: B.concat(A.slice(9)), p3: A.slice(4, 9), p4: A.slice(0, 4) },
            phase: 0, turn: 0, turns: [], groups: {}, qual: {}, byes: {}, skipped: {}, host: null,
            champion: null, runnerUp: null, third: [], done: false, lastTurn: null
        };
        cup.teams = cup.entry.p4.concat(cup.entry.p3, cup.entry.p1);
        build(cup, 0);
        return cup;
    }

    // ------------------------------------------------------------------ calendario a girone (sola andata)
    function roundRobin(teams) {
        const t = teams.slice();
        if (t.length % 2) t.push(null);
        const n = t.length, rounds = [];
        for (let r = 0; r < n - 1; r++) {
            const games = [];
            for (let i = 0; i < n / 2; i++) {
                let h = t[i], a = t[n - 1 - i];
                if ((r + i) % 2) [h, a] = [a, h];
                if (h !== null && a !== null) games.push([h, a]);
            }
            rounds.push(games);
            t.splice(1, 0, t.pop());
        }
        return rounds;
    }
    function addGroupTurns(cup, p, groups) {
        const rr = groups.map(g => roundRobin(g.teams));
        const nr = Math.max(...rr.map(x => x.length));
        for (let r = 0; r < nr; r++) {
            const fixtures = [];
            groups.forEach((g, gi) => (rr[gi][r] || []).forEach(([h, a]) => {
                // in sede unica: gioca "in casa" la squadra ospitante, se è in campo
                const swap = a === g.venue;
                fixtures.push({ home: swap ? a : h, away: swap ? h : a, result: null, g: g.id, venue: g.venue });
            }));
            cup.turns.push({ p, r, fixtures });
        }
    }

    // ------------------------------------------------------------------ costruzione delle fasi
    function build(cup, p) {
        cup.phase = p;
        if (p === 0) {
            const T = cup.entry.p1;
            if (T.length <= Q1) { cup.qual[0] = T.slice().sort((a, b) => avg(b) - avg(a)); cup.skipped[0] = true; return build(cup, 1); }
            const G = Math.ceil(T.length / 4);
            const sorted = T.slice().sort((a, b) => avg(b) - avg(a));
            const groups = Array.from({ length: G }, (_, i) => ({ id: GROUP_IDS[i], teams: [] }));
            for (let k = 0; k < sorted.length; k += G) {                      // fasce per rating, sorteggio in ogni fascia
                const pot = shuffle(sorted.slice(k, k + G));
                const order = shuffle(groups.slice()).sort((a, b) => a.teams.length - b.teams.length);
                pot.forEach((id, i) => order[i].teams.push(id));
            }
            groups.forEach(g => { g.venue = g.teams[Math.floor(Math.random() * g.teams.length)]; });
            cup.groups[0] = groups;
            addGroupTurns(cup, 0, groups);
            return;
        }
        if (p === 1) {
            const Q = cup.qual[0];
            if (Q.length <= Q2) { cup.qual[1] = Q.slice(); cup.skipped[1] = true; return build(cup, 2); }
            const nMatch = Q.length - Q2;
            const byes = Q.slice(0, Q.length - 2 * nMatch), rest = Q.slice(byes.length);
            cup.byes[1] = byes;
            const fixtures = [];
            for (let i = 0; i < nMatch; i++) fixtures.push({ home: rest[i], away: rest[rest.length - 1 - i], result: null, seedH: byes.length + i + 1, seedA: Q.length - i });
            cup.turns.push({ p: 1, r: 0, fixtures });
            return;
        }
        if (p === 2) {
            const A3 = cup.entry.p3.slice(), B3 = cup.qual[1].slice();
            const all = A3.concat(B3);
            const G = all.length >= 2 * P3_GROUPS ? P3_GROUPS : Math.max(1, Math.floor(all.length / 2));
            let groups = null;
            for (let attempt = 0; attempt < 200; attempt++) {
                const gs = Array.from({ length: G }, (_, i) => ({ id: GROUP_IDS[i], teams: [] }));
                const heads = shuffle(A3.slice(0, G));                         // una squadra di A per girone
                heads.forEach((id, i) => gs[i].teams.push(id));
                shuffle(A3.slice(G).concat(B3)).forEach(id => gs.slice().sort((a, b) => a.teams.length - b.teams.length)[0].teams.push(id));
                const mixedPossible = A3.length && B3.length;
                const ok = !mixedPossible || gs.every(g => g.teams.some(id => A3.includes(id)) && g.teams.some(id => !A3.includes(id)));
                groups = gs;
                if (ok) break;
            }
            // sede: la squadra di A meglio piazzata del girone (altrimenti la prima sorteggiata)
            groups.forEach(g => { g.venue = g.teams.filter(id => A3.includes(id)).sort((a, b) => A3.indexOf(a) - A3.indexOf(b))[0] || g.teams[0]; });
            cup.groups[2] = groups;
            addGroupTurns(cup, 2, groups);
            return;
        }
        if (p === 3) {
            const SF = cup.entry.p4.slice(), Wn = shuffle(cup.qual[2].slice());
            const n = Math.min(SF.length, Wn.length);
            const fixtures = [];
            for (let i = 0; i < n; i++) fixtures.push({ home: SF[i], away: Wn[i], result: null });
            cup.byes[3] = SF.slice(n).concat(Wn.slice(n));
            if (!fixtures.length) { cup.qual[3] = cup.byes[3]; cup.skipped[3] = true; return build(cup, 4); }
            cup.turns.push({ p: 3, r: 0, fixtures });
            return;
        }
        if (p === 4) {
            const F = shuffle(cup.qual[3].slice());
            cup.host = F[Math.floor(Math.random() * F.length)];
            if (F.length < 4) {                                                // con meno di 4 squadre: solo la finale
                cup.turns.push({ p: 4, r: 1, fixtures: [{ home: F[0], away: F[1] || F[0], result: null, venue: cup.host, t: 'F' }] });
                return;
            }
            cup.turns.push({ p: 4, r: 0, fixtures: [
                { home: F[0], away: F[1], result: null, venue: cup.host, t: 'SF' },
                { home: F[2], away: F[3], result: null, venue: cup.host, t: 'SF' }
            ] });
        }
    }

    // ------------------------------------------------------------------ classifiche dei gironi
    function phaseFixtures(cup, p) { return cup.turns.filter(t => t.p === p).reduce((a, t) => a.concat(t.fixtures), []); }
    function groupTable(cup, p, gid) {
        const g = (cup.groups[p] || []).find(x => x.id === gid);
        if (!g) return [];
        const games = phaseFixtures(cup, p).filter(f => f.g === gid);
        const rows = {};
        g.teams.forEach(id => { rows[id] = { id, pg: 0, v: 0, vs: 0, ps: 0, p: 0, gf: 0, gs: 0, pts: 0, grp: gid }; });
        games.forEach(f => {
            if (!f.result) return;
            const H = rows[f.home], A = rows[f.away], r = f.result, w = winnerOf(f);
            H.pg++; A.pg++;
            H.gf += r.hg; H.gs += r.ag; A.gf += r.ag; A.gs += r.hg;
            const W = rows[w], L = w === f.home ? A : H;
            if (r.type === 'REG') { W.v++; W.pts += 3; L.p++; }
            else { W.vs++; W.pts += 2; L.ps++; L.pts += 1; }
        });
        const h2h = (a, b) => { const f = games.find(x => x.result && ((x.home === a.id && x.away === b.id) || (x.home === b.id && x.away === a.id))); return f ? (winnerOf(f) === a.id ? -1 : 1) : 0; };
        return Object.values(rows).sort((a, b) => b.pts - a.pts || h2h(a, b) || (b.gf - b.gs) - (a.gf - a.gs) || b.gf - a.gf || b.v - a.v || avg(b.id) - avg(a.id));
    }
    // graduatoria della prima fase: posizione nel girone, poi punti, differenza reti e reti fatte a partita
    function p1Ranking(cup) {
        const rows = [];
        (cup.groups[0] || []).forEach(g => groupTable(cup, 0, g.id).forEach((r, i) => rows.push(Object.assign({ pos: i }, r))));
        const per = (r, k) => (r.pg ? r[k] / r.pg : 0);
        return rows.sort((a, b) => a.pos - b.pos || per(b, 'pts') - per(a, 'pts') || ((b.gf - b.gs) / (b.pg || 1)) - ((a.gf - a.gs) / (a.pg || 1)) || per(b, 'gf') - per(a, 'gf') || avg(b.id) - avg(a.id));
    }

    // ------------------------------------------------------------------ turni
    const curTurn = cup => cup.turns[cup.turn] || null;
    function turnFixtures(cup) { const t = curTurn(cup); return t && !cup.done ? t.fixtures.slice() : []; }
    function userFixture(cup, user) {
        user = user || cup.user;
        const t = curTurn(cup);
        if (!t || cup.done || !user) return null;
        return t.fixtures.find(f => !f.result && (f.home === user || f.away === user)) || null;
    }
    const neutralOf = f => !!(f.venue && f.venue !== f.home);
    function simulate(f) { f.result = ENG().simulateMatch(f.home, f.away, neutralOf(f)); return f.result; }
    function finishPhase(cup) {
        const p = cup.phase;
        if (p === 0) cup.qual[0] = p1Ranking(cup).slice(0, Q1).map(r => r.id);
        else if (p === 1) {
            const fx = phaseFixtures(cup, 1);
            cup.qual[1] = (cup.byes[1] || []).concat(fx.map(winnerOf));
        } else if (p === 2) cup.qual[2] = (cup.groups[2] || []).map(g => groupTable(cup, 2, g.id)[0].id);
        else if (p === 3) cup.qual[3] = phaseFixtures(cup, 3).map(winnerOf).concat(cup.byes[3] || []);
        build(cup, p + 1);
    }
    function completeTurn(cup) {
        const t = curTurn(cup);
        if (!t || cup.done) return;
        t.fixtures.forEach(f => { if (!f.result) simulate(f); });
        cup.lastTurn = cup.turn;
        cup.turn++;
        if (cup.turn < cup.turns.length) return;
        if (cup.phase === 4) {
            if (t.r === 0) {                                                   // semifinali giocate: la finale la domenica
                const [a, b] = t.fixtures.map(winnerOf);
                cup.third = t.fixtures.map(f => (winnerOf(f) === f.home ? f.away : f.home));
                cup.turns.push({ p: 4, r: 1, fixtures: [{ home: a, away: b, result: null, venue: cup.host, t: 'F' }] });
                return;
            }
            const f = t.fixtures[0];
            cup.champion = winnerOf(f);
            cup.runnerUp = cup.champion === f.home ? f.away : f.home;
            cup.done = true;
            return;
        }
        finishPhase(cup);
    }

    // ------------------------------------------------------------------ date e orari
    // n-esimo sabato del mese (n = -1: ultimo); mese 1..12
    function saturday(y, m, n) {
        if (n < 0) { const d = new Date(Date.UTC(y, m, 0)); while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() - 1); return d; }
        const d = new Date(Date.UTC(y, m - 1, 1));
        while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() + 1);
        d.setUTCDate(d.getUTCDate() + 7 * (n - 1));
        return d;
    }
    const PHASE_DAY = [y => saturday(y, 10, 3), y => saturday(y, 11, 2), y => saturday(y, 12, 2), y => saturday(y + 1, 1, -1), y => saturday(y + 1, 3, 1)];
    // giorno (0 sabato, 1 domenica) e ora di un turno/gara; i gironi in sede unica giocano tre turni nel weekend
    function slotOf(cup, t, idx) {
        if (PHASES[t.p].kind === 'groups') return [[0, 16], [0, 20.5], [1, 15.5]][t.r] || [1, 15.5];
        if (t.p === 4) return t.r === 0 ? [0, idx ? 20 : 16.5] : [1, 17];
        // gare secche: ora stabile per squadre e turno (sabato, per lo più sera)
        const f = t.fixtures[idx] || {};
        const key = `${cup.year}|${t.p}|${f.home}|${f.away}`;
        let h = 2166136261;
        for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
        return [0, [20.75, 20.75, 18, 16, 20.5][h % 5]];
    }
    function turnOfFixture(cup, f) { return cup.turns.find(t => t.fixtures.includes(f)) || curTurn(cup) || cup.turns[cup.turns.length - 1]; }
    function dateOf(cup, t, idx) {
        const [dd] = slotOf(cup, t, idx || 0);
        const d = PHASE_DAY[t.p](cup.year);
        d.setUTCDate(d.getUTCDate() + dd);
        return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() };
    }
    // data del turno corrente (per il calendario di Hockey Manager): { y, m (1-12), d }
    function turnDate(cup) { const t = curTurn(cup); return t ? dateOf(cup, t, 0) : null; }
    function kickoff(cup, f) {
        const t = turnOfFixture(cup, f);
        const idx = Math.max(0, t.fixtures.indexOf(f));
        const [, hour] = slotOf(cup, t, idx);
        const dt = dateOf(cup, t, idx);
        const hh = Math.floor(hour), mm = Math.round((hour - hh) * 60);
        const time = `${hh}:${String(mm).padStart(2, '0')}`;
        const daytime = hour + 0.75 < SUNSET[dt.m - 1];
        const day = tr(WEEKDAY[dt.w]).slice(0, 3);
        return { weekday: dt.w, dayName: WEEKDAY[dt.w], hour, time, date: dt, label: `${day} ${dt.d}/${dt.m} ${time}`, daytime, icon: daytime ? '☀' : '☾' };
    }
    function phaseDates(cup, p) {
        const d = PHASE_DAY[p](cup.year), e = new Date(d.getTime());
        const two = PHASES[p].kind !== 'ko';
        if (two) e.setUTCDate(e.getUTCDate() + 1);
        return two ? `${d.getUTCDate()}-${e.getUTCDate()}/${e.getUTCMonth() + 1}` : `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
    }

    // ------------------------------------------------------------------ etichette (in italiano: tradurre dove si mostrano)
    function stageName(cup, t) {
        if (!t && cup.done) return 'Coppa conclusa';
        t = t || curTurn(cup);
        if (!t) return 'Coppa conclusa';
        const ph = PHASES[t.p];
        if (ph.kind === 'groups') return `${ph.label} • Giornata ${t.r + 1} di 3`;
        if (t.p === 4) return t.r === 0 ? 'Final Four • Semifinali' : 'Final Four • Finale';
        return ph.label;
    }
    const turnLabel = cup => `${NAME} • ${stageName(cup)}`;
    function stageTitle(cup, t) {
        if (!t && cup.done) return tr('Coppa conclusa');
        t = t || curTurn(cup);
        if (!t) return tr('Coppa conclusa');
        const ph = PHASES[t.p];
        if (ph.kind === 'groups') return `${tr(ph.label)} • ${tr('Giornata {0} di {1}', t.r + 1, 3)}`;
        if (t.p === 4) return `${tr('Final Four')} • ${tr(t.r === 0 ? 'Semifinali' : 'Finale')}`;
        return tr(ph.label);
    }
    function progressLabel(cup) {
        if (cup.done) return tr('Coppa conclusa • Vincitrice: {0}', clubName(cup.champion));
        return `${tr(NAME)} • ${stageTitle(cup)}`;
    }
    function gameLabel(cup, f) {
        const t = turnOfFixture(cup, f);
        if (f.g) return `${tr(PHASES[t.p].label)} • ${tr('Girone {0}', f.g)} • ${tr('giornata {0}', t.r + 1)}`;
        if (f.t) return `${tr('Final Four')} • ${tr(f.t === 'F' ? 'Finale' : 'Semifinale')}`;
        return tr(PHASES[t.p].label);
    }
    const isFinal = (cup, f) => !!(f && f.t === 'F');
    // in quale fase entra una squadra (0 = prima fase)
    function entryPhase(cup, id) { return cup.entry.p4.includes(id) ? 3 : cup.entry.p3.includes(id) ? 2 : cup.entry.p1.includes(id) ? 0 : -1; }
    // fase in cui la squadra è stata eliminata (-1 se ancora in corsa o vincitrice)
    function exitPhase(cup, id) {
        const e = entryPhase(cup, id);
        if (e < 0) return -1;
        for (let p = e; p <= 3; p++) {
            if (cup.qual[p] == null) return -1;                                // fase non ancora conclusa
            if (!cup.qual[p].includes(id)) return p;
        }
        if (cup.done && cup.champion !== id) return 4;
        if (cup.phase === 4 && cup.third.includes(id)) return 4;
        return -1;
    }
    // stato della squadra quando non ha una gara nel turno corrente (testo da tradurre)
    function idleReason(cup, id) {
        const e = entryPhase(cup, id);
        if (e < 0) return ['Non partecipa'];
        const x = exitPhase(cup, id);
        if (x >= 0) return x === 4 && cup.runnerUp === id ? ['Finale persa'] : ['Eliminati: {0}', tr(PHASES[x].label).toLowerCase()];
        if (cup.done) return ['Coppa vinta'];
        if (cup.phase < e) return ['In gara dalla {0}', tr(PHASES[e].label).toLowerCase()];
        const t = curTurn(cup);
        if (t && PHASES[t.p].kind === 'groups' && t.fixtures.some(f => f.result && (f.home === id || f.away === id))) return ['Gara del girone già giocata'];
        if (t && PHASES[t.p].kind === 'groups') return ['Turno di riposo nel girone'];
        if ((cup.byes[cup.phase] || []).includes(id)) return ['Qualificati direttamente alla fase successiva'];
        return ['Qualificati • in attesa del turno'];
    }

    // ------------------------------------------------------------------ contesto per la telecronaca
    function allFixtures(cup) { return cup.turns.reduce((a, t) => a.concat(t.fixtures), []); }
    function formOf(cup, id, n = 5) {
        return allFixtures(cup).filter(f => f.result && (f.home === id || f.away === id)).map(f => (winnerOf(f) === id ? 'W' : 'L')).slice(-n);
    }
    function matchContext(cup, home, away) {
        const all = allFixtures(cup);
        const f = all.find(x => !x.result && x.home === home && x.away === away) || all.find(x => x.home === home && x.away === away);
        const t = f ? turnOfFixture(cup, f) : curTurn(cup);
        const ctx = { kind: 'cup', league: 'COPPA', leagueName: NAME, user: cup.user, teams: {}, roundId: f && f.t ? f.t : (t ? PHASES[t.p].id : '') };
        if (f && f.g) {
            ctx.group = f.g;
            const table = groupTable(cup, t.p, f.g);
            ctx.total = table.length;
            [home, away].forEach(id => { const i = table.findIndex(r => r.id === id), r = table[i]; ctx.teams[id] = Object.assign({ form: formOf(cup, id) }, r && r.pg ? { pos: i + 1, pts: r.pts, pg: r.pg } : {}); });
        } else [home, away].forEach(id => { ctx.teams[id] = { form: formOf(cup, id) }; });
        return ctx;
    }

    // ------------------------------------------------------------------ HTML (stili di competition.css)
    const resultRow = (s, f) => ENG().resultRow(s, f);
    const abbr = it => { const k = it + ' (classifica)', v = tr(k); return esc(v === k ? it : v); };
    const isA = (cup, id) => cup.entry.p3.includes(id) || cup.entry.p4.includes(id);
    function teamChip(id, user) { return `<span class="cup-chip${id === user ? ' is-user' : ''}"><img src="${logo(id)}" alt="">${esc(short(id))}</span>`; }
    function groupsHtml(cup, p, user) {
        const groups = cup.groups[p] || [];
        // chi passa: prima fase = le 14 migliori della graduatoria (provvisoria), terza fase = la prima di ogni girone
        const pass = p === 0 ? new Set(p1Ranking(cup).slice(0, Q1).map(r => r.id)) : null;
        const cards = groups.map(g => {
            const rows = groupTable(cup, p, g.id);
            return `<div class="wse-group"><h5>${esc(tr('Girone {0}', g.id))}<small>📍 ${esc(arenaTitle(g.venue))}</small></h5><table class="cp-table wse-table">
                <thead><tr><th>#</th><th class="l">Squadra</th><th translate="no">${abbr('PG')}</th><th translate="no">${abbr('V')}</th><th translate="no" title="${esc(tr('Vittorie al supplementare o ai rigori'))}">${abbr('VS')}</th><th translate="no" title="${esc(tr('Sconfitte al supplementare o ai rigori'))}">${abbr('PS')}</th><th translate="no">${abbr('P')}</th><th translate="no">${abbr('DR')}</th><th translate="no">${abbr('PT')}</th></tr></thead>
                <tbody>${rows.map((r, i) => `<tr class="${r.id === user ? 'is-user ' : ''}${(pass ? pass.has(r.id) : i === 0) ? 'is-po ' : ''}${!pass && i === 0 ? 'cut' : ''}">
                    <td class="pos">${i + 1}</td>
                    <td class="l"><span class="team"><img src="${logo(r.id)}" alt="">${esc(short(r.id))}${p === 2 && isA(cup, r.id) ? ' <em class="cup-cat">A</em>' : ''}</span></td>
                    <td>${r.pg}</td><td>${r.v}</td><td>${r.vs}</td><td>${r.ps}</td><td>${r.p}</td><td>${r.gf - r.gs > 0 ? '+' : ''}${r.gf - r.gs}</td><td class="pts">${r.pts}</td>
                </tr>`).join('')}</tbody></table></div>`;
        }).join('');
        const legend = p === 0
            ? tr('Passano 14 squadre: per posizione nel girone, poi punti, differenza reti e reti fatte a partita')
            : tr('Gironi da 3 in sede unica (casa della squadra di Serie A) • passa la prima di ogni girone');
        return `<div class="wse-groups g${Math.min(groups.length, 3)}" data-pager="y" data-pager-items=".wse-group">${cards}</div>
            <div class="cp-legend"><span><b>■</b> ${esc(legend)}</span><span>${esc(tr('Vittoria 3 pt • al supplementare/rigori 2 pt • sconfitta al supplementare/rigori 1 pt'))}</span></div>`;
    }
    function gameBox(cup, f, user, label) {
        const w = winnerOf(f), r = f.result;
        const goals = id => (r ? (id === f.home ? r.hg : r.ag) : '');
        const row = id => `<div class="row${w ? (w === id ? ' won' : ' out') : ''}"><span class="seed">${isA(cup, id) ? 'A' : 'B'}</span><img src="${logo(id)}" alt=""><span>${esc(short(id))}</span><b>${goals(id)}</b></div>`;
        const tag = r && r.type !== 'REG' ? `<div class="cp-tag">${r.type === 'OT' ? esc(tr('dopo supplementare')) : esc(tr('rigori {0}-{1}', r.so[0], r.so[1]))}</div>` : '';
        return `<div class="cp-series${f.home === user || f.away === user ? ' is-user' : ''}${f.t === 'F' ? ' wse-final' : ''}">${label ? `<div class="wse-gl">${esc(label)}</div>` : ''}${row(f.home)}${row(f.away)}${tag}</div>`;
    }
    function koHtml(cup, p, user) {
        const fx = phaseFixtures(cup, p);
        const byes = cup.byes[p] || [];
        const games = fx.map(f => gameBox(cup, f, user, `${kickoff(cup, f).label} • ${arenaTitle(f.venue || f.home)}`)).join('');
        const byeBox = byes.length ? `<div class="cp-res-rest">${esc(tr('Qualificate direttamente'))}</div><div class="cup-chips">${byes.map(id => teamChip(id, user)).join('')}</div>` : '';
        return `<div class="cp-bracket cup-ko"><div class="cp-round"><h4>${esc(tr(PHASES[p].label))} • ${esc(tr('gara secca'))} • ${esc(phaseDates(cup, p))}</h4><div class="cp-round-body">${games}${byeBox}</div></div></div>`;
    }
    function f4Html(cup, user) {
        const semis = cup.turns.find(t => t.p === 4 && t.r === 0), fin = cup.turns.find(t => t.p === 4 && t.r === 1);
        const col = (title, t, slots) => `<div class="cp-round"><h4>${esc(title)}</h4><div class="cp-round-body">${Array.from({ length: slots }, (_, i) => {
            const f = t && t.fixtures[i];
            return f ? gameBox(cup, f, user, kickoff(cup, f).label) : `<div class="cp-series"><div class="tbd">${esc(tr('Da definire'))}</div></div>`;
        }).join('')}</div></div>`;
        const podium = cup.done
            ? `<div class="cp-cup-podium"><div><span>${I18N.ord(1)}</span><img src="${logo(cup.champion)}" alt=""><b>${esc(short(cup.champion))}</b></div><div><span>${I18N.ord(2)}</span><img src="${logo(cup.runnerUp)}" alt=""><b>${esc(short(cup.runnerUp))}</b></div></div>`
            : `<div class="cp-cup-trophy"><img src="${LOGO}" alt=""></div>`;
        const where = cup.host ? `${tr('Sede unica')}: ${arenaTitle(cup.host)} • ${phaseDates(cup, 4)}` : `${tr('Sede unica')} • ${phaseDates(cup, 4)}`;
        return `<div class="cp-bracket cp-cup-bracket" data-pager="x" data-pager-items=".cp-round">${col(`${tr('Semifinali')} • ${tr('Sabato')}`, semis, 2)}<div class="cp-round"><h4>${esc(tr('Finale'))} • ${esc(tr('Domenica'))}</h4><div class="cp-round-body">${fin ? gameBox(cup, fin.fixtures[0], user, kickoff(cup, fin.fixtures[0]).label) : `<div class="cp-series"><div class="tbd">${esc(tr('Da definire'))}</div></div>`}${podium}</div></div></div>
            <div class="cp-legend"><span>📍 ${esc(where)}</span></div>`;
    }
    // fase non ancora iniziata: chi entra e quando
    function pendingHtml(cup, p, user) {
        const lines = [];
        if (p === 2) lines.push([tr('Entrano le 4 eliminate ai quarti dei play-off scudetto e la vincitrice dei play-out:'), cup.entry.p3], [tr('più le 7 qualificate della seconda fase'), []]);
        else if (p === 3) lines.push([tr('Entrano le 4 semifinaliste dello scudetto della stagione precedente:'), cup.entry.p4], [tr('contro le 4 vincitrici dei gironi della terza fase (sorteggio, in casa la squadra di Serie A)'), []]);
        else if (p === 4) lines.push([tr('Le 4 vincitrici della quarta fase in sede unica: semifinali il sabato, finale la domenica'), []]);
        else if (p === 1) lines.push([tr('Le 14 qualificate della prima fase in gare secche: passano in 7'), []]);
        return `<div class="cup-pending"><div class="cup-when">${esc(tr(PHASES[p].label))} • ${esc(phaseDates(cup, p))}</div>${lines.map(([txt, ids]) => `<p>${esc(txt)}</p>${ids.length ? `<div class="cup-chips">${ids.map(id => teamChip(id, user)).join('')}</div>` : ''}`).join('')}</div>`;
    }
    function phaseHtml(cup, p, user) {
        user = user || cup.user;
        if (cup.skipped[p]) return `<div class="cp-empty" style="margin:auto">${esc(tr('Fase non disputata: tutte le squadre passano al turno successivo'))}</div>`;
        const started = cup.turns.some(t => t.p === p);
        if (!started) return pendingHtml(cup, p, user);
        if (PHASES[p].kind === 'groups') return groupsHtml(cup, p, user);
        if (PHASES[p].kind === 'ko') return koHtml(cup, p, user);
        return f4Html(cup, user);
    }
    // fase da mostrare all'apertura: quella in corso (a coppa finita la Final Four)
    const currentPhase = cup => (cup.done ? 4 : cup.phase);
    function gamesHtml(cup, games) {
        let prev = null;
        return games.map(f => {
            const head = f.g ? tr('Girone {0}', f.g) : f.t ? tr(f.t === 'F' ? 'Finale' : 'Semifinale') : '';
            const h = head && head !== prev ? `<div class="cp-res-rest">${esc(head)}</div>` : '';
            prev = head;
            return h + resultRow({ user: cup.user }, f);
        }).join('');
    }
    function lastResults(cup) {
        if (cup.lastTurn == null) return { title: tr('Risultati'), body: `<div class="cp-empty">${esc(tr('Nessuna partita giocata'))}</div>` };
        const t = cup.turns[cup.lastTurn];
        const stage = stageTitle(cup, t);
        return { title: tr('Risultati • {0}', stage), tab: stage, body: gamesHtml(cup, t.fixtures) };
    }
    function upcoming(cup, user) {
        if (cup.done) return null;
        user = user || cup.user;
        const t = curTurn(cup);
        const games = t ? t.fixtures.filter(f => !f.result && f.home !== user && f.away !== user) : [];
        if (!games.length) return null;
        return { title: stageTitle(cup, t), body: gamesHtml(cup, games) };
    }

    window.CUP = {
        NAME, LOGO, PHASES,
        eligibleTeams, ratingRankA, create,
        userFixture, turnFixtures, completeTurn, simulate, neutralOf, turnDate, kickoff,
        stageName, stageTitle, turnLabel, progressLabel, gameLabel, isFinal, entryPhase, exitPhase, idleReason,
        groupTable, formOf, matchContext, phaseHtml, currentPhase, lastResults, upcoming, phaseDates
    };
})();
