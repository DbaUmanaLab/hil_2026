// --- src/competition/competition.js ---
// Modalità Competizione: Serie A, Serie B, Liga Élite (Spagna), Ligue Élite (Francia), Coppa Italia e
// WSE European League (regolamento e motore in src/competition/wse.js).
// Script classico caricato dopo lo script principale di index.html: usa i suoi globali
// (CLUB_ROSTERS, CLUB_RATINGS, ARENA_CATALOG, HOME_CLUB_ARENAS, matchConfig,
//  launchMatchFromCurrentConfig, logoSrcOf, titleSplashScreen, ...).
//
// SERIE A
//  - Regular season: girone unico all'italiana, andata e ritorno; con un numero dispari di
//    squadre ogni giornata una squadra riposa. Niente pareggi: 3 punti alla vittoria nei
//    regolamentari, 2 a quella al supplementare/rigori, 1 alla sconfitta al supplementare/rigori.
//  - Play-off: con almeno 8 squadre quarti (al meglio delle 3), semifinali e finale (al meglio delle 5);
//    con 4-7 squadre semifinali al meglio delle 3 e finale al meglio delle 5 (es. Serie B).
//
// LIGA ÉLITE RFEP (Spagna) — regolamento federale adattato al numero di squadre presenti
//  - Regular season: girone all'italiana con andata e ritorno (con 10 squadre 18 giornate), stessi punti.
//  - Play-off per il titolo: le prime 4, semifinali 1ª-4ª e 2ª-3ª e finale, tutte al meglio delle 3.
//  - Play-out salvezza (con almeno 6 squadre, così non tocca chi va ai play-off): le ultime due al meglio
//    delle 3, negli stessi weekend delle semifinali; chi perde retrocede in Liga Oro.
//  - Fattore campo nelle serie: gara 1 (1º weekend) in casa della peggio piazzata, gara 2 (sabato del 2º
//    weekend) ed eventuale gara 3 (domenica) in casa della meglio piazzata.
//
// LIGUE ÉLITE (Francia, FFRS) — formula federale adattata al numero di squadre presenti
//  - Regular season: girone all'italiana con andata e ritorno (con 10 squadre 18 giornate), stessi punti.
//  - Play-off per il titolo di Campione di Francia, tutte le serie al meglio delle 3:
//      con almeno 8 squadre le prime 8 (quarti 1-8, 4-5, 2-7, 3-6, poi semifinali e finale);
//      con 6-7 squadre le prime 6: 1ª e 2ª direttamente in semifinale, quarti 3ª-6ª e 4ª-5ª
//      (in semifinale la 1ª incontra la peggio piazzata delle vincenti, la 2ª l'altra);
//      con 4-5 squadre semifinali e finale fra le prime 4.
//  - Play-out salvezza (con almeno 10 squadre, così non tocca chi va ai play-off): 9ª e 10ª al meglio
//    delle 3; chi perde retrocede in Nationale 1.
//
// COPPA ITALIA (regolamento e motore in src/competition/cup.js)
//  - Cinque fasi da ottobre a marzo con le squadre di Serie A e Serie B: gironi preliminari della B,
//    gare secche (14 → 7), gironi da 3 con le squadre di A eliminate ai quarti e la vincitrice dei play-out,
//    sfide con le 4 semifinaliste dello scudetto e Final Four in sede unica.
//  - I salvataggi della vecchia coppa a 8 squadre (cup senza "v") si giocano ancora col tabellone di prima.
//
//  - L'utente gioca (o simula) le partite della sua squadra; tutte le altre le simula la CPU.
//  - Salvataggi in localStorage con nome assegnato automaticamente; autosalvataggio a ogni turno.
(function () {
    const SAVE_KEY = 'hil_comp_saves';
    // campionati a girone: nomi, loghi e titoli
    const LEAGUES = {
        'SERIE A': { comp: 'serie_a', name: 'Serie A', logo: 'assets/logos/serie_a.png', final: 'Finale scudetto', po: 'Play-off scudetto', champ: "Campione d'Italia", title: "Campione d'Italia" },
        'SERIE B': { comp: 'serie_b', name: 'Serie B', logo: 'assets/logos/serie_b.png', final: 'Finale promozione', po: 'Play-off promozione', champ: 'Campione di Serie B', title: 'Campione di Serie B • promossa in Serie A' },
        // Liga Élite: tutte le serie al meglio delle 3, gara 1 in casa della peggio piazzata, play-out delle ultime due
        'RFEP': {
            comp: 'liga_rfep', name: 'Liga Élite', logo: 'assets/logos/rfep.png', final: 'Finale per il titolo', po: 'Play-off per il titolo',
            champ: 'Campione di Spagna', title: 'Campione di Spagna',
            rounds: [{ id: 'SF', label: 'Semifinali', bestOf: 3 }, { id: 'F', label: 'Finale per il titolo', bestOf: 3 }],
            lowSeedFirst: true,                                   // gara 1 dalla peggio piazzata, poi due in casa della meglio piazzata
            playout: { teams: 2, minTeams: 6, bestOf: 3, label: 'Play-out salvezza', down: 'Liga Oro' }
        },
        // Ligue Élite: serie al meglio delle 3; con 6-7 squadre le prime due vanno direttamente in semifinale
        'LIGUE ELITE': {
            comp: 'ligue_elite', name: 'Ligue Élite', logo: 'assets/logos/ligue_elite_france.png', final: 'Finale per il titolo', po: 'Play-off per il titolo',
            champ: 'Campione di Francia', title: 'Campione di Francia',
            plan(n) {
                const QF = { id: 'QF', label: 'Quarti di finale', bestOf: 3 }, SF = { id: 'SF', label: 'Semifinali', bestOf: 3 }, F = { id: 'F', label: 'Finale per il titolo', bestOf: 3 };
                if (n >= 8) return { rounds: [QF, SF, F], teams: 8, pairs: [[0, 7], [3, 4], [1, 6], [2, 5]], byes: [], slots: [4, 2, 1] };
                if (n >= 6) return { rounds: [QF, SF, F], teams: 6, pairs: [[2, 5], [3, 4]], byes: [0, 1], slots: [2, 2, 1] };
                if (n >= 4) return { rounds: [SF, F], teams: 4, pairs: [[0, 3], [1, 2]], byes: [], slots: [2, 1] };
                return { rounds: [F], teams: 2, pairs: [[0, 1]], byes: [], slots: [1] };
            },
            playout: { teams: 2, minTeams: 10, bestOf: 3, label: 'Play-out salvezza', down: 'Nationale 1' }
        }
    };
    const leagueOf = s => (s && s.league) || 'SERIE A';         // le stagioni salvate prima della Serie B sono di Serie A
    const L = s => LEAGUES[leagueOf(s)] || LEAGUES['SERIE A'];
    // turni dei play-off in base al numero di squadre del girone
    function poRounds(s) { return poPlan(s).rounds; }
    // piano dei play-off: turni, squadre qualificate, accoppiamenti del primo turno (indici in classifica),
    // ammesse direttamente al secondo turno (byes) e numero di serie per turno nel tabellone
    function poPlan(s) {
        s = s || state;
        const n = s && s.teams ? s.teams.length : 8, fin = L(s).final;
        if (L(s).plan) return L(s).plan(n);
        let rounds;
        if (L(s).rounds) rounds = n >= 4 ? L(s).rounds : L(s).rounds.slice(-1);
        else if (n >= 8) rounds = [{ id: 'QF', label: 'Quarti di finale', bestOf: 3 }, { id: 'SF', label: 'Semifinali', bestOf: 5 }, { id: 'F', label: fin, bestOf: 5 }];
        else if (n >= 4) rounds = [{ id: 'SF', label: 'Semifinali', bestOf: 3 }, { id: 'F', label: fin, bestOf: 5 }];
        else rounds = [{ id: 'F', label: fin, bestOf: 3 }];
        const teams = Math.pow(2, rounds.length);
        // tabellone fisso: 1-8 / 4-5 e 2-7 / 3-6 (con 4 squadre 1-4 / 2-3)
        const pairs = teams === 8 ? [[0, 7], [3, 4], [1, 6], [2, 5]] : (teams === 4 ? [[0, 3], [1, 2]] : [[0, 1]]);
        return { rounds, teams, pairs, byes: [], slots: rounds.map((r, i) => Math.pow(2, rounds.length - 1 - i)) };
    }
    const playoffTeams = s => poPlan(s).teams;
    // play-out salvezza (solo dove previsto e con abbastanza squadre da non toccare chi va ai play-off)
    const playoutCfg = s => { s = s || state; const po = L(s).playout; return po && s && s.teams && s.teams.length >= po.minTeams ? po : null; };
    const CUP_TEAMS = 8;
    const CUP_ROUNDS = [
        { id: 'QF', label: 'Quarti di finale' },
        { id: 'SF', label: 'Semifinali' },
        { id: 'F', label: 'Finale 1°-2° posto' }
    ];
    // competizioni mostrate nel carosello di scelta
    const COMPS = [
        {
            id: 'serie_a', league: 'SERIE A', name: 'Campionato di Serie A', short: 'Serie A', logo: 'assets/logos/serie_a.png', active: true,
            desc: 'Girone unico all\'italiana con andata e ritorno, poi i play-off scudetto a serie.',
            facts: () => leagueFacts('SERIE A')
        },
        {
            id: 'serie_b', league: 'SERIE B', name: 'Campionato di Serie B', short: 'Serie B', logo: 'assets/logos/serie_b.png', active: true,
            desc: 'Girone all\'italiana con andata e ritorno, poi i play-off promozione: semifinali e finale a serie.',
            facts: () => leagueFacts('SERIE B')
        },
        {
            id: 'coppa_italia', name: 'Coppa Italia', short: 'Coppa Italia', logo: 'assets/logos/coppa_italia.png', active: true,
            desc: "Cinque fasi da ottobre a marzo. Le squadre di Serie B partono dai gironi preliminari, poi gare secche; a dicembre entrano le squadre di A eliminate ai quarti dei play-off e la vincitrice dei play-out (gironi da 3), a gennaio le semifinaliste dello scudetto. Si chiude con la Final Four in sede unica.",
            facts: () => [[String(window.CUP ? window.CUP.eligibleTeams().length : CUP_TEAMS), 'Squadre'], ['5', 'Fasi'], ['Final Four', 'Finale']]
        },
        {
            // torneo europeo per club (World Skate Europe): sede estratta a caso, gironi e finali in quattro giorni
            id: 'wse', name: 'WSE European League', short: 'European League', logo: 'assets/logos/wse_logo.png', active: true,
            desc: "Il torneo europeo per club di World Skate Europe, in quattro giorni e in un impianto estratto a caso: campioni nazionali, 2ª e 3ª classificate, detentrice e club ospitante. Gironi all'italiana da 4 il giovedì e il venerdì, poi quarti, semifinali, finali e piazzamenti il sabato e la domenica.",
            facts: () => [['8-12', 'Squadre'], ['2-3', 'Gironi'], ['4', 'Giorni']]
        },
        {
            // campionato francese: giocabile con le squadre della Ligue Élite presenti in configurazione (almeno 4)
            id: 'ligue_elite', league: 'LIGUE ELITE', name: 'Ligue Élite (Francia)', short: 'Ligue Élite', logo: 'assets/logos/ligue_elite_france.png',
            get active() { return leagueTeams('LIGUE ELITE').length >= 4; },
            desc: "Il massimo campionato francese di roller hockey. Girone all'italiana con andata e ritorno, poi i play-off per il titolo di Campione di Francia, tutte le serie al meglio delle 3: con 6 squadre le prime due vanno direttamente in semifinale, la 3ª-6ª e la 4ª-5ª si giocano i quarti.",
            facts: () => leagueFacts('LIGUE ELITE')
        },
        {
            // campionato spagnolo: giocabile con le squadre della Liga Élite presenti in configurazione (almeno 4)
            id: 'liga_rfep', league: 'RFEP', name: 'Liga Élite RFEP (Spagna)', short: 'Liga Élite', logo: 'assets/logos/rfep.png',
            get active() { return leagueTeams('RFEP').length >= 4; },
            desc: 'Il massimo campionato spagnolo di hockey in linea. Girone all\'italiana con andata e ritorno, poi i play-off per il titolo con semifinali e finale al meglio delle 3; con almeno 6 squadre le ultime due si giocano la salvezza al play-out.',
            facts: () => leagueFacts('RFEP')
        }
    ];
    let compIdx = 0;
    const isCup = () => state && state.comp === 'coppa_italia';
    // statistiche di gioco (src/analytics/Telemetry.js): niente eventi per gli stati di Hockey Manager (embedded)
    const tele = (name, params) => { if (window.HILTelemetry && !embedded) window.HILTelemetry.event(name, params); };
    const teleComp = () => ({ comp: state.comp, team: state.user, team_league: (club(state.user) || {}).league || '', season: state.season });
    // Coppa Italia a cinque fasi (src/competition/cup.js); i salvataggi vecchi hanno il tabellone a 8 squadre
    const isCup2 = () => isCup() && state.cup && state.cup.v === 2;
    const C = () => window.CUP;
    let cupTab = 0;                                       // fase mostrata nell'hub della coppa
    const isWse = () => state && state.comp === 'wse';
    const W = () => window.WSE;
    const compOf = id => COMPS.find(c => c.id === id) || COMPS[0];

    let state = null;           // stagione in corso (serializzabile)
    let matchActive = false;    // l'utente sta giocando una partita della competizione
    let pendingFixture = null;  // { kind: 'regular'|'playoff', ref }
    let selectedTeam = null;
    let hubTab = 'table';
    let root = null;

    // ------------------------------------------------------------------ utilità
    const $ = (sel, el) => (el || root).querySelector(sel);
    const club = id => CLUB_ROSTERS[id];
    const clubName = id => (club(id) ? club(id).name : id);
    const logo = id => (typeof logoSrcOf === 'function' ? logoSrcOf(id) : `assets/logos/${id}.png`);
    const ratingOf = id => (typeof CLUB_RATINGS !== 'undefined' && CLUB_RATINGS[id]) || { off: 70, def: 70, goa: 70 };
    const arenaOf = id => (HOME_CLUB_ARENAS[id] || id);
    const arenaTitle = id => { const a = ARENA_CATALOG[arenaOf(id)]; return a ? a.shortTitle : ''; };
    // sigle delle colonne di classifica: chiavi con contesto ('V (classifica)'), perché 'P', 'V', 'VS' da sole
    // sono troppo corte o ambigue per il dizionario; in italiano resta la sigla
    const abbr = it => { const k = it + ' (classifica)', s = _t(k); return s === k ? it : s; };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function seasonLabel() {
        const d = new Date();
        const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
        return `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
    }
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
    function leagueTeams(lg) { return CLUB_IDS.filter(id => club(id) && club(id).league === lg); }
    function serieATeams() { return leagueTeams('SERIE A'); }
    function leagueFacts(lg) {
        const n = leagueTeams(lg).length;
        const s = { teams: leagueTeams(lg), league: lg };
        const facts = [[String(n), 'Squadre'], [String((n - (n % 2 ? 0 : 1)) * 2), 'Giornate'], ['Top ' + playoffTeams(s), 'Play-off']];
        if (playoutCfg(s)) facts.push([_t('Ultime {0}', playoutCfg(s).teams), 'Play-out']);
        return facts;
    }

    // ------------------------------------------------------------------ calendario (metodo del cerchio)
    function buildSchedule(teams) {
        const t = shuffle(teams.slice());
        if (t.length % 2) t.push(null);                  // null = turno di riposo
        const n = t.length, half = n / 2, rounds = [];
        const arr = t.slice();
        for (let r = 0; r < n - 1; r++) {
            const fixtures = []; let bye = null;
            for (let i = 0; i < half; i++) {
                let h = arr[i], a = arr[n - 1 - i];
                if (i === 0 && r % 2) [h, a] = [a, h];    // alterna casa/trasferta della squadra fissa
                else if (i > 0 && i % 2 === 1) [h, a] = [a, h];
                if (h === null || a === null) { bye = h || a; continue; }
                fixtures.push({ home: h, away: a, result: null });
            }
            rounds.push({ fixtures, bye });
            arr.splice(1, 0, arr.pop());                 // rotazione, il primo resta fisso
        }
        const back = rounds.map(r => ({ fixtures: r.fixtures.map(f => ({ home: f.away, away: f.home, result: null })), bye: r.bye }));
        return rounds.concat(back);
    }

    // ------------------------------------------------------------------ simulazione partite CPU
    function strength(id) { const r = ratingOf(id); return { off: r.off, def: r.def * 0.55 + r.goa * 0.45, goa: r.goa }; }
    // neutral: campo neutro (European League), niente vantaggio per chi è indicata in casa
    function simulateMatch(home, away, neutral) {
        const H = strength(home), A = strength(away);
        const lamH = 3.0 * Math.pow(H.off / A.def, 2.2) * (neutral ? 1 : 1.08);
        const lamA = 3.0 * Math.pow(A.off / H.def, 2.2);
        let hg = poisson(lamH), ag = poisson(lamA);
        if (hg !== ag) return { hg, ag, type: 'REG' };
        const pHome = 1 / (1 + Math.exp(-((H.off + H.def) - (A.off + A.def)) / 12)) + (neutral ? 0 : 0.03);
        if (Math.random() < 0.6) {                       // deciso dal golden goal
            if (Math.random() < pHome) hg++; else ag++;
            return { hg, ag, type: 'OT' };
        }
        const so = simulateShootoutScore(home, away);
        return { hg, ag, type: 'SO', soWinner: so.winner, so: [so.home, so.guest] };
    }
    function shooterProb(shooterTeam, goalieTeam) {
        return Math.min(0.62, Math.max(0.22, 0.36 + (ratingOf(shooterTeam).off - ratingOf(goalieTeam).goa) * 0.012));
    }
    function simulateShootoutScore(home, away, withKicks) {
        const pH = shooterProb(home, away), pA = shooterProb(away, home);
        let h = 0, a = 0; const kicks = [];
        for (let i = 0; i < 5; i++) {
            const kh = Math.random() < pH; h += kh; kicks.push({ side: 'home', goal: kh });
            if (h > a + (5 - i - 1) + 1 || a > h + (5 - i - 1)) break;
            const ka = Math.random() < pA; a += ka; kicks.push({ side: 'guest', goal: ka });
            if (h > a + (5 - i - 1) || a > h + (5 - i - 1)) break;
        }
        while (h === a) {                                // a oltranza
            const kh = Math.random() < pH, ka = Math.random() < pA;
            h += kh; a += ka;
            kicks.push({ side: 'home', goal: kh }, { side: 'guest', goal: ka });
        }
        return { home: h, guest: a, winner: h > a ? 'home' : 'away', kicks: withKicks ? kicks : undefined };
    }
    function winnerOf(f) {
        const r = f.result; if (!r) return null;
        if (r.hg > r.ag) return f.home; if (r.ag > r.hg) return f.away;
        return r.soWinner === 'home' ? f.home : f.away;
    }

    // ------------------------------------------------------------------ classifica
    function standings() {
        const rows = {};
        state.teams.forEach(id => { rows[id] = { id, pg: 0, v: 0, vs: 0, ps: 0, p: 0, gf: 0, gs: 0, pts: 0 }; });
        state.rounds.forEach(r => r.fixtures.forEach(f => {
            if (!f.result) return;
            const H = rows[f.home], A = rows[f.away], res = f.result, w = winnerOf(f);
            H.pg++; A.pg++;
            H.gf += res.hg; H.gs += res.ag; A.gf += res.ag; A.gs += res.hg;
            const W = rows[w], L = w === f.home ? A : H;
            if (res.type === 'REG') { W.v++; W.pts += 3; L.p++; }
            else { W.vs++; W.pts += 2; L.ps++; L.pts += 1; }
        }));
        return Object.values(rows).sort((a, b) => b.pts - a.pts || b.v - a.v || (b.gf - b.gs) - (a.gf - a.gs) || b.gf - a.gf || clubName(a.id).localeCompare(clubName(b.id)));
    }

    // ------------------------------------------------------------------ play-off
    function createPlayoffs() {
        const plan = poPlan();
        const seeds = standings().slice(0, plan.teams).map(r => r.id);
        const table = standings().map(r => r.id);
        // byes: ammesse direttamente al secondo turno (Ligue Élite con 6-7 squadre: 1ª e 2ª in semifinale)
        state.playoffs = { seeds, positions: table, round: 0, series: [], turnNo: 0, playout: null, byes: plan.byes.map(i => seeds[i]) };
        // play-out salvezza: le ultime due (la meglio piazzata è "hi"), negli stessi weekend delle semifinali
        const pc = playoutCfg();
        if (pc) {
            const last = table.slice(-pc.teams);
            state.playoffs.playout = { hi: last[0], lo: last[1], bestOf: pc.bestOf, games: [], playout: true };
        }
        state.playoffs.series.push(plan.pairs.map(([a, b]) => newSeries(seeds[a], seeds[b], 0)));
        state.phase = 'playoff';
    }
    function newSeries(hi, lo, roundIdx) { return { hi, lo, bestOf: poRounds()[roundIdx].bestOf, games: [] }; }
    function seriesWins(s) {
        let w = [0, 0];
        s.games.forEach(g => { if (g.result) { const win = winnerOf(g); w[win === s.hi ? 0 : 1]++; } });
        return w;
    }
    function seriesWinner(s) { const w = seriesWins(s), need = Math.ceil(s.bestOf / 2); return w[0] >= need ? s.hi : (w[1] >= need ? s.lo : null); }
    // la gara della serie relativa al turno corrente (anche se già giocata dall'utente)
    function turnGame(s) {
        const g = s.games.find(x => x.turn === state.playoffs.turnNo);
        if (g) return g;
        return seriesWinner(s) ? null : nextSeriesGame(s);
    }
    // posizione in classifica a fine regular season (i salvataggi più vecchi hanno solo le teste di serie)
    function seedOf(id) {
        const po = state.playoffs;
        if (!po) return 0;
        return (po.positions || po.seeds).indexOf(id) + 1;
    }
    const playoutOf = () => (state.playoffs && state.playoffs.playout) || null;
    // serie in cui gioca una squadra nel turno corrente: play-off o play-out
    function seriesOfTeam(id) {
        const s = state.playoffs ? currentPoSeries().find(x => x.hi === id || x.lo === id) : null;
        if (s) return s;
        const pl = playoutOf();
        return pl && (pl.hi === id || pl.lo === id) && !seriesWinner(pl) ? pl : null;
    }
    // chi perde il play-out retrocede
    const playoutLoser = () => { const pl = playoutOf(); const w = pl && seriesWinner(pl); return w ? (w === pl.hi ? pl.lo : pl.hi) : null; };
    // la prossima gara di una serie: la miglior classificata gioca in casa le gare dispari
    function nextSeriesGame(s) {
        if (seriesWinner(s)) return null;
        // una sola gara per serie e per turno: quella creata nel turno corrente
        const turn = state.playoffs.turnNo;
        let g = s.games.find(x => x.turn === turn) || s.games.find(x => !x.result);
        if (!g) {
            const n = s.games.length + 1;
            // di norma la meglio piazzata gioca in casa le gare dispari; nella Liga Élite gara 1 si gioca in casa
            // della peggio piazzata e le successive in casa della meglio piazzata
            const hiHome = L(state).lowSeedFirst ? n > 1 : n % 2 === 1;
            g = hiHome ? { home: s.hi, away: s.lo, result: null, n, turn } : { home: s.lo, away: s.hi, result: null, n, turn };
            s.games.push(g);
        }
        return g;
    }
    function currentPoSeries() { return state.playoffs.series[state.playoffs.round]; }
    function advancePlayoffRoundIfDone() {
        const po = state.playoffs, cur = currentPoSeries();
        if (!cur.every(s => seriesWinner(s))) return;
        // il play-out si chiude negli stessi weekend del primo turno: si aspetta anche lui
        if (po.round === 0 && po.playout && !seriesWinner(po.playout)) return;
        const winners = cur.map(seriesWinner);
        if (po.round === poRounds().length - 1) {
            state.champion = winners[0];
            state.phase = 'done';
            return;
        }
        const next = [];
        if (po.round === 0 && po.byes && po.byes.length) {
            // le ammesse direttamente: la meglio piazzata incontra la peggio piazzata delle vincenti
            const wins = winners.slice().sort((a, b) => seedOf(a) - seedOf(b));
            po.byes.forEach((b, i) => next.push(newSeries(b, wins[wins.length - 1 - i], po.round + 1)));
        } else {
            for (let i = 0; i < winners.length; i += 2) {
                const a = winners[i], b = winners[i + 1];
                next.push(seedOf(a) < seedOf(b) ? newSeries(a, b, po.round + 1) : newSeries(b, a, po.round + 1));
            }
        }
        po.round++;
        po.series.push(next);
    }

    // ------------------------------------------------------------------ Coppa Italia
    function avgRating(id) { const r = ratingOf(id); return (r.off + r.def + r.goa) / 3; }
    // l'utente più le migliori di Serie A per rating (se l'utente non è in Serie A: le migliori 8)
    function cupParticipants(user) {
        const inA = user && serieATeams().includes(user);
        const others = serieATeams().filter(id => id !== user).sort((a, b) => avgRating(b) - avgRating(a));
        return inA ? [user].concat(others.slice(0, CUP_TEAMS - 1)) : others.slice(0, CUP_TEAMS);
    }
    function createCup(user) {
        const teams = shuffle(cupParticipants(user));     // sorteggio libero
        const qf = [];
        for (let i = 0; i < teams.length; i += 2) qf.push({ home: teams[i], away: teams[i + 1], result: null });
        return { teams: teams.slice(), round: 0, rounds: [qf] };
    }
    function cupRoundLabel(i) { return CUP_ROUNDS[i] ? CUP_ROUNDS[i].label : ''; }
    function completeCupTurn() {
        const cup = state.cup, games = cup.rounds[cup.round];
        games.forEach(g => { if (!g.result) g.result = simulateMatch(g.home, g.away); });
        state.lastTurn = { kind: 'cup', round: cup.round };
        const winners = games.map(winnerOf);
        if (cup.round === CUP_ROUNDS.length - 1) {
            state.champion = winners[0];
            state.runnerUp = games[0].home === winners[0] ? games[0].away : games[0].home;
            state.phase = 'done';
            return;
        }
        const next = [];
        for (let i = 0; i < winners.length; i += 2) next.push({ home: winners[i], away: winners[i + 1], result: null });
        cup.round++;
        cup.rounds.push(next);
    }

    // ------------------------------------------------------------------ avanzamento
    function userFixture() {
        if (isWse()) return W().userFixture(state);
        if (isCup2()) return state.phase === 'cup' ? C().userFixture(state.cup, state.user) : null;
        if (isCup()) {
            if (state.phase !== 'cup') return null;
            return state.cup.rounds[state.cup.round].find(f => !f.result && (f.home === state.user || f.away === state.user)) || null;
        }
        if (state.phase === 'regular') {
            const r = state.rounds[state.roundIdx];
            return r ? r.fixtures.find(f => f.home === state.user || f.away === state.user) || null : null;
        }
        if (state.phase === 'playoff') {
            const s = seriesOfTeam(state.user);
            return s ? nextSeriesGame(s) : null;
        }
        return null;
    }
    // gioca (simulando) tutto ciò che resta del turno corrente e passa al successivo
    function completeTurn() {
        if (isWse()) {
            W().completeTurn(state);
            // la vincitrice difende il titolo nella prossima edizione giocata in modalità torneo
            if (state.phase === 'done' && !embedded) { try { localStorage.setItem('hil_wse_holder', state.champion); } catch (e) {} }
        } else if (isCup2()) {
            if (state.phase === 'cup') {
                C().completeTurn(state.cup);
                state.lastTurn = { kind: 'cup2', turn: state.cup.lastTurn };
                if (state.cup.done) { state.champion = state.cup.champion; state.runnerUp = state.cup.runnerUp; state.phase = 'done'; }
            }
        } else if (isCup()) {
            if (state.phase === 'cup') completeCupTurn();
        } else if (state.phase === 'regular') {
            const r = state.rounds[state.roundIdx];
            r.fixtures.forEach(f => { if (!f.result) f.result = simulateMatch(f.home, f.away); });
            state.lastTurn = { kind: 'regular', idx: state.roundIdx };
            state.roundIdx++;
            if (state.roundIdx >= state.rounds.length) createPlayoffs();
        } else if (state.phase === 'playoff') {
            const roundAtStart = state.playoffs.round;
            const played = [];
            currentPoSeries().forEach((s, si) => {
                const g = turnGame(s);
                if (!g) return;
                if (!g.result) g.result = simulateMatch(g.home, g.away);
                played.push({ si, n: g.n });
            });
            const pl = playoutOf();
            if (pl && !seriesWinner(pl)) {
                const g = turnGame(pl);
                if (g) {
                    if (!g.result) g.result = simulateMatch(g.home, g.away);
                    played.push({ si: 'playout', n: g.n });
                }
            }
            state.lastTurn = { kind: 'playoff', round: roundAtStart, played };
            state.playoffs.turnNo++;
            advancePlayoffRoundIfDone();
        }
        saveCurrent(true);
    }

    // ------------------------------------------------------------------ salvataggi
    function readSaves() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); } catch (e) { return []; } }
    function writeSaves(list) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
    function progressLabel(s) {
        if (s.comp === 'wse') return W().progressLabel(s);
        if (s.comp === 'coppa_italia' && s.cup && s.cup.v === 2) return window.CUP.progressLabel(s.cup);
        if (s.comp === 'coppa_italia') {
            if (s.phase === 'cup') return `Coppa Italia • ${_t(cupRoundLabel(s.cup.round))}`;
            return _t('Coppa conclusa • Vincitrice: {0}', clubName(s.champion));
        }
        if (s.phase === 'regular') return _t('Regular season • giornata {0} di {1}', Math.min(s.roundIdx + 1, s.rounds.length), s.rounds.length);
        if (s.phase === 'playoff') return _t('Play-off • {0}', _t(poRounds(s)[s.playoffs.round].label));
        return _t('Stagione conclusa • Campione: {0}', clubName(s.champion));
    }
    function saveCurrent(silent) {
        if (!state || embedded) return;
        const list = readSaves();
        const i = list.findIndex(x => x.id === state.id);
        const entry = { id: state.id, name: state.name, savedAt: Date.now(), data: state };
        if (i >= 0) list[i] = entry; else list.unshift(entry);
        const ok = writeSaves(list);
        if (!silent) toast(ok ? 'Partita salvata' : 'Salvataggio non riuscito');
    }
    function autoName(user, compId) {
        const base = `${clubName(user)} • ${compOf(compId).short} ${seasonLabel()}`;
        const same = readSaves().filter(s => s.name === base || s.name.startsWith(base + ' #')).length;
        return same ? `${base} #${same + 1}` : base;
    }

    // ------------------------------------------------------------------ interfaccia
    function ensureRoot() {
        if (root) return;
        if (!document.querySelector('link[data-comp-css]')) {
            const l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = 'src/competition/competition.css'; l.dataset.compCss = '1';
            document.head.appendChild(l);
        }
        root = document.createElement('div');
        root.id = 'comp-root';
        root.className = 'cp-hidden';
        root.innerHTML = `<div class="cp-screen cp-hidden" data-screen="select"></div>
            <div class="cp-screen cp-hidden" data-screen="teams"></div>
            <div class="cp-screen cp-hidden" data-screen="hub"></div>`;
        document.body.appendChild(root);
        root.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            const cur = root.querySelector('.cp-screen:not(.cp-hidden)');
            if (!cur) return;
            if (cur.dataset.screen === 'teams') showScreen('select');
            else exitToMenu();
        });
    }
    function showScreen(name) {
        ensureRoot();
        root.classList.remove('cp-hidden');
        root.querySelectorAll('.cp-screen').forEach(s => s.classList.toggle('cp-hidden', s.dataset.screen !== name));
        if (name === 'select') renderSelect();
        if (name === 'teams') renderTeams();
        if (name === 'hub') { renderHub(); setupHubSwitcher(); }
        const first = root.querySelector(`[data-screen="${name}"] [data-focus]`);
        if (first) first.focus({ preventScroll: true });
    }
    // Schermi piccoli: un riquadro dell'hub alla volta, con il selettore ◀ nome ▶ (niente colonna da scorrere)
    let hubPanelIdx = 1;    // 0 = classifica/tabellone, 1 = prossima partita (si parte da qui)
    const compactMq = window.matchMedia('(max-width: 900px), (max-height: 560px)');
    function setupHubSwitcher() {
        const hub = root && root.querySelector('[data-screen="hub"] .cp-hub');
        if (!hub) return;
        const panels = Array.from(hub.querySelectorAll(':scope > .cp-panel, :scope > .cp-col > .cp-panel'));
        let bar = hub.parentElement.querySelector('.cp-switch');
        if (!compactMq.matches) {
            hub.classList.remove('is-compact');
            panels.forEach(p => p.classList.remove('is-current'));
            if (bar) bar.remove();
            return;
        }
        hub.classList.add('is-compact');
        hubPanelIdx = Math.max(0, Math.min(panels.length - 1, hubPanelIdx));
        if (!bar) {
            bar = document.createElement('div');
            bar.className = 'cp-switch';
            bar.innerHTML = '<button type="button" class="cp-arrow is-small" data-sw="-1" aria-label="Riquadro precedente">&#9664;</button><div class="cp-switch-label"></div><button type="button" class="cp-arrow is-small" data-sw="1" aria-label="Riquadro successivo">&#9654;</button>';
            hub.insertAdjacentElement('beforebegin', bar);
            bar.addEventListener('click', e => {
                const b = e.target.closest('[data-sw]');
                if (!b) return;
                hubPanelIdx = (hubPanelIdx + (+b.dataset.sw) + panels.length) % panels.length;
                setupHubSwitcher();
            });
        }
        panels.forEach((p, i) => p.classList.toggle('is-current', i === hubPanelIdx));
        bar.querySelector('.cp-switch-label').innerHTML = `<b>${esc(panels[hubPanelIdx].dataset.label || '')}</b><span>${panels.map((p, i) => `<i class="${i === hubPanelIdx ? 'on' : ''}"></i>`).join('')}</span>`;
    }
    compactMq.addEventListener('change', () => { if (root && !root.classList.contains('cp-hidden')) setupHubSwitcher(); });
    // cambio lingua: ridisegna la schermata aperta (i testi composti con _t() non li ritraduce l'osservatore)
    window.addEventListener('hil:lang', () => {
        if (!root || root.classList.contains('cp-hidden')) return;
        const cur = root.querySelector('.cp-screen:not(.cp-hidden)');
        const name = cur && cur.dataset.screen;
        if (name === 'select') renderSelect();
        else if (name === 'teams') renderTeams();
        else if (name === 'hub' && state) { renderHub(); setupHubSwitcher(); }
    });
    function hideRoot() { if (root) root.classList.add('cp-hidden'); }
    function toast(msg) {
        const t = document.createElement('div');
        t.className = 'cp-toast'; t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 2200);
    }
    function exitToMenu() {
        if (state) saveCurrent(true);
        hideRoot();
        // ripristina la squadra controllata preferita delle amichevoli
        try { matchConfig.userTeam = localStorage.getItem('hil_user_team') === 'guest' ? 'guest' : 'home'; } catch (e) {}
        titleSplashScreen.classList.remove('hidden');
    }

    // --- 1. scelta della competizione + partite salvate
    function renderSelect() {
        const el = root.querySelector('[data-screen="select"]');
        const saves = readSaves();
        const c = COMPS[compIdx];
        el.innerHTML = `
            <div class="cp-head">
                <div class="cp-head-titles"><span class="cp-kicker">Modalità torneo</span><span class="cp-title">Scegli la competizione</span></div>
                <div class="cp-head-right"><button class="cp-btn" data-act="back">◀ Menu</button></div>
            </div>
            <div class="cp-carousel">
                <div class="cp-car-row">
                    <button type="button" class="cp-arrow" data-dir="-1" aria-label="Competizione precedente">&#9664;</button>
                    <div class="cp-car-disc${c.active ? '' : ' is-locked'}" data-act="pick" role="button" tabindex="0" data-focus data-keynav-own="x" aria-label="${esc(c.name)}">
                        <img src="${c.logo}" alt="${esc(c.name)}">
                        ${c.active ? '' : '<span class="cp-lock">Prossimamente</span>'}
                    </div>
                    <button type="button" class="cp-arrow" data-dir="1" aria-label="Competizione successiva">&#9654;</button>
                </div>
                <div class="cp-car-label">
                    <button type="button" class="cp-mini-arrow" data-dir="-1" aria-hidden="true" tabindex="-1">&#9664;</button>
                    <div><small>${_t('Competizione {0} di {1}', compIdx + 1, COMPS.length)}</small><b>${esc(c.name)}</b></div>
                    <button type="button" class="cp-mini-arrow" data-dir="1" aria-hidden="true" tabindex="-1">&#9654;</button>
                </div>
                <p class="cp-car-desc">${esc(c.desc)}</p>
                <div class="cp-car-facts">${c.facts().map(([v, l]) => `<div class="cp-fact"><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
                <div class="cp-car-dots">${COMPS.map((x, i) => `<i class="${i === compIdx ? 'on' : ''}"></i>`).join('')}</div>
                <button class="cp-btn is-primary" data-act="pick-btn"${c.active ? '' : ' disabled'}>Scegli la squadra ▶</button>
            </div>
            <div class="cp-panel cp-saves">
                <div class="cp-panel-title"><span>Stagioni salvate</span><b>${saves.length}</b></div>
                <div class="cp-saves-list" data-pager="y">${saves.length ? saves.map(s => `
                    <div class="cp-save-row">
                        <img src="${logo(s.data.user)}" alt="">
                        <div style="min-width:0"><div class="n">${esc(s.name)}</div>
                            <div class="s">${esc(progressLabel(s.data))} • ${new Date(s.savedAt).toLocaleString(I18N.locale,{ dateStyle: 'short', timeStyle: 'short' })}</div></div>
                        <div class="a"><button class="cp-btn is-small is-primary" data-load="${s.id}">Riprendi</button><button class="cp-btn is-small is-danger" data-del="${s.id}">Elimina</button></div>
                    </div>`).join('') : '<div class="cp-empty">Nessuna stagione salvata</div>'}</div>
            </div>`;
        el.querySelector('[data-act="back"]').onclick = exitToMenu;
        const pick = () => { if (!COMPS[compIdx].active) return; const t = compTeams(COMPS[compIdx]); if (!t.includes(selectedTeam)) selectedTeam = t[0]; showScreen('teams'); };
        const move = d => {
            compIdx = (compIdx + d + COMPS.length) % COMPS.length;
            renderSelect();
            const disc = el.querySelector('[data-act="pick"]');
            disc.classList.add(d > 0 ? 'from-right' : 'from-left');
            disc.focus({ preventScroll: true });
        };
        el.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => move(+b.dataset.dir));
        const disc = el.querySelector('[data-act="pick"]');
        disc.onclick = pick;
        el.querySelector('[data-act="pick-btn"]').onclick = pick;
        disc.onkeydown = e => {
            if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
            if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
        };
        el.querySelectorAll('[data-load]').forEach(b => b.onclick = () => {
            const s = readSaves().find(x => x.id === b.dataset.load);
            if (!s) return;
            state = s.data;
            hubTab = state.comp === 'wse' ? (state.phase === 'groups' ? 'groups' : 'ko') : state.comp === 'coppa_italia' ? 'bracket' : (state.phase === 'regular' ? 'table' : 'bracket');
            if (isCup2()) cupTab = C().currentPhase(state.cup);
            tele('competition_resume', Object.assign(teleComp(), { phase: state.phase, progress: progressLabel(state) }));
            showScreen('hub');
        });
        el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
            if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Conferma'; return; }
            writeSaves(readSaves().filter(x => x.id !== b.dataset.del));
            renderSelect();
        });
    }

    // --- 2. scelta della squadra
    function stars(id) {
        const r = ratingOf(id), avg = (r.off + r.def + r.goa) / 3;
        const n = Math.max(1, Math.min(5, Math.round((avg - 60) / 5)));
        return '★'.repeat(n) + `<i>${'★'.repeat(5 - n)}</i>`;
    }
    // squadre selezionabili: quelle del girone, oppure di Serie A e Serie B per la coppa
    function compTeams(comp) { return comp.id === 'wse' ? W().eligibleTeams() : comp.league ? leagueTeams(comp.league) : comp.id === 'coppa_italia' && window.CUP ? C().eligibleTeams() : serieATeams(); }
    function renderTeams() {
        const el = root.querySelector('[data-screen="teams"]');
        const teams = compTeams(COMPS[compIdx]);
        if (!teams.includes(selectedTeam)) selectedTeam = teams[0];
        const r = ratingOf(selectedTeam);
        const comp = COMPS[compIdx];
        const cpuNote = comp.id === 'coppa_italia'
            ? _t('Serie A e Serie B • cinque fasi da ottobre a marzo')
            : comp.id === 'wse' ? _t('Con le qualificate di Italia, Francia, Spagna e Repubblica Ceca • sede estratta a caso')
            : _t('Le altre {0} squadre sono guidate dalla CPU', teams.length - 1);
        el.innerHTML = `
            <div class="cp-head">
                <img class="cp-head-logo" src="${comp.logo}" alt="">
                <div class="cp-head-titles"><span class="cp-kicker">${esc(comp.short)} ${seasonLabel()}</span><span class="cp-title">Scegli la tua squadra</span></div>
                <div class="cp-head-right"><span class="cp-pill">${cpuNote}</span></div>
            </div>
            <div class="cp-team-layout">
                <div class="cp-panel" style="display:flex;flex-direction:column;min-height:0">
                    <div class="cp-panel-title"><span>Squadre partecipanti</span><b>${teams.length}</b></div>
                    <div class="cp-team-grid" data-pager="y">${teams.map(id => `
                        <button type="button" class="cp-team-tile${id === selectedTeam ? ' is-active' : ''}" data-team="${id}" ${id === selectedTeam ? 'data-focus' : ''}>
                            <img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || club(id).name)}</span>
                        </button>`).join('')}</div>
                </div>
                <div class="cp-panel cp-team-side">
                    <img class="crest" src="${logo(selectedTeam)}" alt="">
                    <div class="name">${esc(clubName(selectedTeam))}</div>
                    <div class="arena">${esc(arenaTitle(selectedTeam))}</div>
                    <div class="cp-ratings"><div><small>OFF</small><b>${r.off}</b></div><div><small>DEF</small><b>${r.def}</b></div><div><small>GOA</small><b>${r.goa}</b></div></div>
                    <div class="cp-stars">${stars(selectedTeam)}</div>
                </div>
            </div>
            <div class="cp-foot">
                <button class="cp-btn" data-act="back">◀ Competizioni</button>
                <span class="cp-hint">Frecce per scegliere • Invio per iniziare</span>
                <span class="cp-spacer"></span>
                <button class="cp-btn is-primary" data-act="start">${comp.id === 'coppa_italia' ? 'Sorteggio della prima fase ▶' : comp.id === 'wse' ? 'Sorteggio dei gironi ▶' : 'Inizia la stagione ▶'}</button>
            </div>`;
        el.querySelector('[data-act="back"]').onclick = () => showScreen('select');
        el.querySelector('[data-act="start"]').onclick = () => startSeason(selectedTeam);
        el.querySelectorAll('[data-team]').forEach(b => {
            b.onclick = () => { selectedTeam = b.dataset.team; renderTeams(); const f = el.querySelector('[data-focus]'); if (f) f.focus(); };
            b.ondblclick = () => startSeason(b.dataset.team);
            b.onkeydown = e => {
                const i = teams.indexOf(b.dataset.team), cols = window.innerWidth <= 900 ? 2 : 3;
                const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
                if (mv) { e.preventDefault(); selectedTeam = teams[(i + mv + teams.length) % teams.length]; renderTeams(); el.querySelector('[data-focus]').focus(); }
                if (e.key === 'Enter') { e.preventDefault(); startSeason(selectedTeam); }
            };
        });
    }
    // il livello della CPU si sceglie prima di ogni partita (presentazione della partita), non qui
    function startSeason(user) { createSeason(user); }
    function createSeason(user) {
        const comp = COMPS[compIdx];
        if (comp.id === 'coppa_italia') { startCup(user); return; }
        if (comp.id === 'wse') { startWse(user); return; }
        const teams = leagueTeams(comp.league);
        state = {
            id: 'c' + Date.now().toString(36),
            name: autoName(user, comp.id),
            comp: comp.id,
            league: comp.league,
            season: seasonLabel(),
            user,
            teams,
            rounds: buildSchedule(teams),
            roundIdx: 0,
            phase: 'regular',
            playoffs: null,
            champion: null,
            lastTurn: null
        };
        hubTab = 'table';
        saveCurrent(true);
        tele('competition_start', Object.assign(teleComp(), { teams: teams.length }));
        showScreen('hub');
        toast(_t('Nuova stagione • salvata come "{0}"', state.name));
    }
    // anno d'inizio della stagione (2026 per la 2026/27)
    const seasonYear = label => parseInt(String(label || seasonLabel()).slice(0, 4), 10);
    function startCup(user) {
        const cup = C().create({ user, year: seasonYear() });
        state = {
            id: 'c' + Date.now().toString(36),
            name: autoName(user, 'coppa_italia'),
            comp: 'coppa_italia',
            season: seasonLabel(),
            user,
            teams: cup.teams,
            cup,
            phase: 'cup',
            champion: null,
            runnerUp: null,
            lastTurn: null
        };
        hubTab = 'bracket';
        cupTab = C().currentPhase(cup);
        saveCurrent(true);
        tele('competition_start', Object.assign(teleComp(), { teams: cup.teams.length, entry_phase: C().entryPhase(cup, user) + 1 }));
        showScreen('hub');
        toast(_t('Sorteggio fatto • salvata come "{0}"', state.name));
    }

    // WSE European League: classifiche nazionali stimate dal rating, detentrice dall'ultima edizione giocata,
    // sede estratta a caso; la squadra dell'utente partecipa sempre (con una wild card se non si qualifica)
    function startWse(user) {
        const national = {};
        W().FEDS.forEach(f => { national[f.id] = W().ratingRanking(f.id); });
        let holder = null;
        try { holder = localStorage.getItem('hil_wse_holder'); } catch (e) {}
        if (holder && !club(holder)) holder = null;
        const { venue, host } = W().drawVenue();
        const entries = W().buildEntries({ national, holder, host, user, forceUser: true });
        state = Object.assign(W().create({ user, season: seasonLabel(), entries, venue, host, holder }), {
            id: 'c' + Date.now().toString(36),
            name: autoName(user, 'wse')
        });
        hubTab = 'groups';
        saveCurrent(true);
        tele('competition_start', Object.assign(teleComp(), { teams: state.teams.length, venue: state.venue }));
        showScreen('hub');
        toast(_t('Sorteggio fatto • {0} squadre • si gioca a {1}', state.teams.length, W().venueTitle(state)));
    }

    // --- 3. hub della stagione
    function scoreCell(f) {
        if (!f.result) return '<span class="sc tbd">—</span>';
        const r = f.result;
        const tag = r.type === 'OT' ? _t('supplementare') : (r.type === 'SO' ? _t('rigori {0}-{1}', r.so[0], r.so[1]) : '');
        return `<span class="sc">${r.hg} - ${r.ag}${tag ? `<em>${tag}</em>` : ''}</span>`;
    }
    function resultRow(f) {
        const w = winnerOf(f);
        const cls = id => (w ? (w === id ? 'win' : 'lose') : '');
        const user = f.home === state.user || f.away === state.user;
        return `<div class="cp-res${user ? ' is-user' : ''}">
            <div class="h ${cls(f.home)}"><span>${esc(club(f.home).shortName || clubName(f.home))}</span><img src="${logo(f.home)}" alt=""></div>
            ${scoreCell(f)}
            <div class="a ${cls(f.away)}"><img src="${logo(f.away)}" alt=""><span>${esc(club(f.away).shortName || clubName(f.away))}</span></div>
        </div>`;
    }
    function tableHtml() {
        const rows = standings();
        const nPo = playoffTeams();
        const pout = playoutCfg();
        return `<div class="cp-table-wrap" data-pager="y" data-pager-items="tbody tr"><table class="cp-table">
            <thead><tr><th>#</th><th class="l">Squadra</th><th translate="no">${abbr('PG')}</th><th translate="no">${abbr('V')}</th><th translate="no" title="${esc(_t('Vittorie al supplementare o ai rigori'))}">${abbr('VS')}</th><th translate="no" title="${esc(_t('Sconfitte al supplementare o ai rigori'))}">${abbr('PS')}</th><th translate="no">${abbr('P')}</th><th class="hide-sm">GF</th><th class="hide-sm" translate="no">${abbr('GS')}</th><th translate="no">${abbr('DR')}</th><th translate="no">${abbr('PT')}</th></tr></thead>
            <tbody>${rows.map((r, i) => `
                <tr class="${r.id === state.user ? 'is-user ' : ''}${i < nPo ? 'is-po ' : ''}${i === nPo - 1 ? 'cut ' : ''}${(state.relegate && i >= rows.length - state.relegate) || (pout && i >= rows.length - pout.teams) ? 'is-rel' : ''}">
                    <td class="pos">${i + 1}</td>
                    <td class="l"><span class="team"><img src="${logo(r.id)}" alt="">${esc(club(r.id).shortName || clubName(r.id))}</span></td>
                    <td>${r.pg}</td><td>${r.v}</td><td>${r.vs}</td><td>${r.ps}</td><td>${r.p}</td>
                    <td class="hide-sm">${r.gf}</td><td class="hide-sm">${r.gs}</td><td>${r.gf - r.gs > 0 ? '+' : ''}${r.gf - r.gs}</td>
                    <td class="pts">${r.pts}</td>
                </tr>`).join('')}</tbody></table></div>
            <div class="cp-legend"><span><b>■</b> ${_t('Zona play-off (prime {0})', nPo)}</span>${state.relegate ? `<span><b class="rel">■</b> Retrocessione in Serie B</span>` : ''}${state.promote ? `<span>La vincente dei play-off sale in Serie A</span>` : ''}${pout ? `<span><b class="rel">■</b> ${_t('{0} (ultime {1}): chi perde va in {2}', esc(_t(pout.label)), pout.teams, esc(pout.down))}</span>` : ''}<span>Vittoria 3 pt • al supplementare/rigori 2 pt • sconfitta al supplementare/rigori 1 pt</span></div>`;
    }
    function bracketHtml() {
        if (!state.playoffs) return `<div class="cp-empty" style="margin:auto">Il tabellone dei play-off sarà pronto alla fine della regular season</div>`;
        const po = state.playoffs;
        const plan = poPlan(), rounds = plan.rounds;
        return `<div class="cp-bracket" data-pager="x" data-pager-items=".cp-round">${rounds.map((rd, ri) => {
            const list = po.series[ri];
            const slots = plan.slots[ri];
            let html = `<div class="cp-round"><h4>${esc(_t('{0} • al meglio di {1}', _t(rd.label), rd.bestOf))}</h4><div class="cp-round-body">`;
            for (let k = 0; k < slots; k++) {
                const s = list && list[k];
                if (!s) { html += `<div class="cp-series"><div class="tbd">Da definire</div></div>`; continue; }
                const w = seriesWins(s), win = seriesWinner(s);
                const row = (id, n) => `<div class="row${win ? (win === id ? ' won' : ' out') : ''}"><span class="seed">${seedOf(id)}</span><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><b>${n}</b></div>`;
                html += `<div class="cp-series${s.hi === state.user || s.lo === state.user ? ' is-user' : ''}">${row(s.hi, w[0])}${row(s.lo, w[1])}</div>`;
            }
            // primo turno: chi è già al turno successivo
            if (ri === 0 && po.byes && po.byes.length) {
                html += `<div class="cp-series${po.byes.includes(state.user) ? ' is-user' : ''}">${po.byes.map(id => `<div class="row won"><span class="seed">${seedOf(id)}</span><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><b>✓</b></div>`).join('')}</div>
                    <div class="cp-res-rest">${esc(_t('Già in {0}', _t((rounds[1] || {}).label || 'semifinale').toLowerCase()))}</div>`;
            }
            return html + '</div></div>';
        }).join('')}${playoutBoxHtml()}</div>`;
    }
    // play-out salvezza nel tabellone: le due squadre con la posizione in classifica e le vittorie
    function playoutBoxHtml() {
        const pl = playoutOf(), pc = playoutCfg();
        if (!pl || !pc) return '';
        const w = seriesWins(pl), win = seriesWinner(pl);
        const row = (id, n) => `<div class="row${win ? (win === id ? ' won' : ' out') : ''}"><span class="seed">${seedOf(id)}</span><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><b>${n}</b></div>`;
        const note = win ? _t('Retrocede in {0}: {1}', esc(pc.down), esc(club(playoutLoser()).shortName || clubName(playoutLoser()))) : _t('Chi perde retrocede in {0}', esc(pc.down));
        return `<div class="cp-round cp-playout"><h4>${esc(_t('{0} • al meglio di {1}', _t(pc.label), pl.bestOf))}</h4><div class="cp-round-body">
            <div class="cp-series${pl.hi === state.user || pl.lo === state.user ? ' is-user' : ''}">${row(pl.hi, w[0])}${row(pl.lo, w[1])}</div>
            <div class="cp-res-rest">${note}</div></div></div>`;
    }
    function nextMatchHtml() {
        if (state.phase === 'done') {
            return `<div class="cp-rest"><b>Stagione conclusa</b>${esc(_t(L(state).champ))}: ${esc(clubName(state.champion))}</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="champion">Premiazione ▶</button></div>`;
        }
        const f = userFixture();
        let meta;
        const userSeries = state.phase === 'playoff' ? seriesOfTeam(state.user) : null;
        if (state.phase === 'regular') meta = _t('Giornata {0} di {1}', state.roundIdx + 1, state.rounds.length);
        else meta = _t(userSeries && userSeries.playout ? playoutCfg().label : poRounds()[state.playoffs.round].label);
        if (!f) {
            let why = 'Turno di riposo';
            if (state.phase === 'playoff') {
                const s = currentPoSeries().find(x => x.hi === state.user || x.lo === state.user);
                const pl = playoutOf();
                if (s && seriesWinner(s) === state.user) why = 'Serie vinta • in attesa';
                else if (state.playoffs.round === 0 && (state.playoffs.byes || []).includes(state.user)) why = _t('Già in {0} • in attesa', _t((poRounds()[1] || {}).label || 'semifinale').toLowerCase());
                else if (pl && (pl.hi === state.user || pl.lo === state.user)) why = playoutLoser() === state.user ? _t('Retrocessi in {0}', playoutCfg().down) : 'Salvezza conquistata';
                else why = state.playoffs.seeds.includes(state.user) ? 'Eliminati dai play-off' : 'Fuori dai play-off';
            }
            return `<div class="cp-next-meta"><span>${meta}</span><span>${esc(clubName(state.user))}</span></div>
                <div class="cp-rest"><b>${why}</b>Le partite di questo turno sono giocate dalla CPU</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="sim-turn" data-focus>Simula il turno ▶</button></div>`;
        }
        let extra = '';
        if (state.phase === 'playoff') {
            const s = userSeries;
            const w = seriesWins(s);
            extra = _t('Gara {0} • serie {1}-{2}', f.n, w[s.hi === state.user ? 0 : 1], w[s.hi === state.user ? 1 : 0]);
        }
        const side = (id, lbl) => `<div class="side${id === state.user ? ' is-user' : ''}"><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><small>${lbl}</small></div>`;
        return `<div class="cp-next-meta"><span>${meta}</span><span>${extra}</span></div>
            <div class="cp-versus">${side(f.home, 'CASA')}<span class="cp-vs">VS</span>${side(f.away, 'OSPITE')}</div>
            <div class="cp-next-arena">${esc(arenaTitle(f.home))} • ${esc(kickoffText(fixtureKickoff(f)))}</div>
            <div class="cp-next-actions">
                <button class="cp-btn is-primary" data-act="play" data-focus>Gioca ▶</button>
                <button class="cp-btn" data-act="sim">Simula partita</button>
            </div>`;
    }
    function lastResultsHtml() {
        const lt = state.lastTurn;
        if (!lt) return { title: _t('Risultati'), body: '<div class="cp-empty">Nessuna partita giocata</div>' };
        if (lt.kind === 'regular') {
            const r = state.rounds[lt.idx];
            return {
                title: _t('Risultati • giornata {0}', lt.idx + 1),
                tab: _t('giornata {0}', lt.idx + 1),     // etichetta corta per la linguetta dell'hub
                body: r.fixtures.map(resultRow).join('') + (r.bye ? `<div class="cp-res-rest">${_t('Riposa: {0}', esc(clubName(r.bye)))}</div>` : '')
            };
        }
        const list = state.playoffs.series[lt.round];
        return {
            title: _t('Risultati • {0}', _t(poRounds()[lt.round].label)),
            tab: _t(poRounds()[lt.round].label),
            body: lt.played.map(p => {
                const s = p.si === 'playout' ? playoutOf() : list[p.si];
                const g = s && s.games.find(x => x.n === p.n);
                return g ? (p.si === 'playout' ? `<div class="cp-res-rest">${esc(_t('{0} • gara {1}', _t(playoutCfg() ? playoutCfg().label : 'Play-out'), g.n))}</div>` : '') + resultRow(g) : '';
            }).join('')
        };
    }
    // partite della giornata in corso (escluse quelle della squadra dell'utente)
    function upcomingBody() {
        if (state.phase !== 'regular') return null;
        const r = state.rounds[state.roundIdx];
        if (!r) return null;
        const others = r.fixtures.filter(f => f.home !== state.user && f.away !== state.user);
        return { title: _t('Giornata {0}', state.roundIdx + 1), body: others.map(resultRow).join('') + (r.bye ? `<div class="cp-res-rest">${_t('Riposa: {0}', esc(clubName(r.bye)))}</div>` : '') };
    }
    let resTab = 'last';   // riquadro risultati: 'last' = ultimo turno giocato, 'next' = giornata in corso
    function renderHub() {
        if (isWse()) { renderWseHub(); return; }
        if (isCup2()) { renderCup2Hub(); return; }
        if (isCup()) { renderCupHub(); return; }
        const el = root.querySelector('[data-screen="hub"]');
        const phaseTxt = state.phase === 'regular' ? 'Regular season' : (state.phase === 'playoff' ? L(state).po : 'Stagione conclusa');
        const lr = lastResultsHtml();
        const up = upcomingBody();
        if (!up) resTab = 'last';
        el.innerHTML = `
            <div class="cp-head">
                <img class="cp-head-logo" src="${L(state).logo}" alt="">
                <div class="cp-head-titles"><span class="cp-kicker">${phaseTxt}</span><span class="cp-title">${L(state).name} ${esc(state.season)}</span></div>
                <div class="cp-head-right">
                    <span class="cp-pill"><img src="${logo(state.user)}" alt="">${esc(clubName(state.user))}</span>
                    <span class="cp-pill">${esc(progressLabel(state).split(' • ').slice(-1)[0])}</span>
                </div>
            </div>
            <div class="cp-hub">
                <div class="cp-panel" data-label="${hubTab === 'table' ? 'Classifica' : 'Play-off'}" style="display:flex;flex-direction:column;min-height:0">
                    <div class="cp-panel-title">
                        <div class="cp-tabs"><button class="cp-tab${hubTab === 'table' ? ' is-active' : ''}" data-tab="table">Classifica</button><button class="cp-tab${hubTab === 'bracket' ? ' is-active' : ''}" data-tab="bracket">Play-off</button></div>
                        <span>${hubTab === 'table' ? 'Regular season' : 'Tabellone'}</span>
                    </div>
                    ${hubTab === 'table' ? tableHtml() : bracketHtml()}
                </div>
                <div class="cp-col">
                    <div class="cp-panel" data-label="Prossima partita"><div class="cp-panel-title"><span>Prossima partita</span></div><div class="cp-next">${nextMatchHtml()}</div></div>
                    <div class="cp-panel" data-label="Risultati" style="display:flex;flex-direction:column;min-height:0;flex:1">
                        <div class="cp-panel-title">${up ? `<div class="cp-tabs"><button class="cp-tab${resTab === 'last' ? ' is-active' : ''}" data-res="last">${esc(lr.tab || lr.title)}</button><button class="cp-tab${resTab === 'next' ? ' is-active' : ''}" data-res="next">${esc(up.title)}</button></div><span>${resTab === 'next' ? 'Da giocare' : 'Risultati'}</span>` : `<span>${lr.title}</span>`}</div>
                        <div class="cp-results" data-pager="y">${up && resTab === 'next' ? up.body : lr.body}</div>
                    </div>
                </div>
            </div>
            <div class="cp-foot">
                <button class="cp-btn" data-act="exit">◀ Esci</button>
                <span class="cp-hint">${_t('Salvataggio automatico dopo ogni turno • "{0}"', esc(state.name))}</span>
                <span class="cp-spacer"></span>
                <button class="cp-btn" data-act="save">Salva</button>
            </div>`;
        el.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { resTab = b.dataset.res; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-res="${resTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { hubTab = b.dataset.tab; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-tab="${hubTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelector('[data-act="exit"]').onclick = exitToMenu;
        el.querySelector('[data-act="save"]').onclick = () => saveCurrent(false);
        const on = (act, fn) => { const b = el.querySelector(`[data-act="${act}"]`); if (b) b.onclick = fn; };
        on('play', playUserMatch);
        on('sim', () => { const f = userFixture(); if (f && !f.result) f.result = simulateMatch(f.home, f.away); finishTurn(); });
        on('sim-turn', finishTurn);
        on('champion', showChampion);
    }
    // --- 3b. hub della Coppa Italia: tabellone a gare secche
    function cupBracketHtml() {
        const cup = state.cup;
        const slotsPerRound = [4, 2, 1];
        return `<div class="cp-bracket cp-cup-bracket" data-pager="x" data-pager-items=".cp-round">${CUP_ROUNDS.map((rd, ri) => {
            const games = cup.rounds[ri];
            let html = `<div class="cp-round"><h4>${rd.label}</h4><div class="cp-round-body">`;
            for (let k = 0; k < slotsPerRound[ri]; k++) {
                const g = games && games[k];
                if (!g) { html += `<div class="cp-series"><div class="tbd">Da definire</div></div>`; continue; }
                const w = winnerOf(g), r = g.result;
                const goals = id => (r ? (id === g.home ? r.hg : r.ag) : '');
                const row = id => `<div class="row${w ? (w === id ? ' won' : ' out') : ''}"><span class="seed">${_t(id === g.home ? 'Casa' : 'Ospite').charAt(0)}</span><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><b>${goals(id)}</b></div>`;
                const tag = r && r.type !== 'REG' ? `<div class="cp-tag">${r.type === 'OT' ? _t('dopo supplementare') : _t('rigori {0}-{1}', r.so[0], r.so[1])}</div>` : '';
                html += `<div class="cp-series${g.home === state.user || g.away === state.user ? ' is-user' : ''}">${row(g.home)}${row(g.away)}${tag}</div>`;
            }
            if (ri === CUP_ROUNDS.length - 1) {
                html += state.champion
                    ? `<div class="cp-cup-podium"><div><span>${I18N.ord(1)}</span><img src="${logo(state.champion)}" alt=""><b>${esc(club(state.champion).shortName || clubName(state.champion))}</b></div>
                        <div><span>${I18N.ord(2)}</span><img src="${logo(state.runnerUp)}" alt=""><b>${esc(club(state.runnerUp).shortName || clubName(state.runnerUp))}</b></div></div>`
                    : `<div class="cp-cup-trophy"><img src="${compOf('coppa_italia').logo}" alt=""></div>`;
            }
            return html + '</div></div>';
        }).join('')}</div>`;
    }
    function cupNextHtml() {
        if (state.phase === 'done') {
            return `<div class="cp-rest"><b>Coppa assegnata</b>${_t('Vince {0}', esc(clubName(state.champion)))}</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="champion">Premiazione ▶</button></div>`;
        }
        const meta = cupRoundLabel(state.cup.round);
        const f = userFixture();
        if (!f) {
            return `<div class="cp-next-meta"><span>${meta}</span><span>${esc(clubName(state.user))}</span></div>
                <div class="cp-rest"><b>Eliminati dalla coppa</b>Le partite di questo turno sono giocate dalla CPU</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="sim-turn" data-focus>Simula il turno ▶</button></div>`;
        }
        const side = (id, lbl) => `<div class="side${id === state.user ? ' is-user' : ''}"><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><small>${lbl}</small></div>`;
        return `<div class="cp-next-meta"><span>${meta}</span><span>Gara secca</span></div>
            <div class="cp-versus">${side(f.home, 'CASA')}<span class="cp-vs">VS</span>${side(f.away, 'OSPITE')}</div>
            <div class="cp-next-arena">${esc(arenaTitle(f.home))} • ${esc(kickoffText(fixtureKickoff(f)))}</div>
            <div class="cp-next-actions">
                <button class="cp-btn is-primary" data-act="play" data-focus>Gioca ▶</button>
                <button class="cp-btn" data-act="sim">Simula partita</button>
            </div>`;
    }
    // --- 3c. hub della Coppa Italia a cinque fasi: una linguetta per fase
    function cup2NextHtml() {
        const cup = state.cup;
        if (state.phase === 'done') {
            return `<div class="cp-rest"><b>Coppa assegnata</b>${_t('Vince {0}', esc(clubName(state.champion)))}</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="champion">Premiazione ▶</button></div>`;
        }
        const meta = C().stageTitle(cup);
        const f = userFixture();
        if (!f) {
            const why = C().idleReason(cup, state.user);
            return `<div class="cp-next-meta"><span>${esc(meta)}</span><span>${esc(clubName(state.user))}</span></div>
                <div class="cp-rest"><b>${esc(_t(...why))}</b>Le partite di questo turno sono giocate dalla CPU</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="sim-turn" data-focus>Simula il turno ▶</button></div>`;
        }
        const side = (id, lbl) => `<div class="side${id === state.user ? ' is-user' : ''}"><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><small>${lbl}</small></div>`;
        const venue = f.venue || f.home;
        return `<div class="cp-next-meta"><span>${esc(C().gameLabel(cup, f))}</span><span>${f.venue ? esc(_t('Sede unica')) : 'Gara secca'}</span></div>
            <div class="cp-versus">${side(f.home, 'CASA')}<span class="cp-vs">VS</span>${side(f.away, 'OSPITE')}</div>
            <div class="cp-next-arena">${esc(arenaTitle(venue))} • ${esc(kickoffText(fixtureKickoff(f)))}</div>
            <div class="cp-next-actions">
                <button class="cp-btn is-primary" data-act="play" data-focus>Gioca ▶</button>
                <button class="cp-btn" data-act="sim">Simula partita</button>
            </div>`;
    }
    function renderCup2Hub() {
        const el = root.querySelector('[data-screen="hub"]');
        const cup = state.cup;
        const lr = C().lastResults(cup);
        const up = C().upcoming(cup, state.user);
        if (!up) resTab = 'last';
        const ph = C().PHASES;
        const phaseTxt = state.phase === 'done' ? 'Coppa conclusa' : C().stageTitle(cup);
        el.innerHTML = `
            <div class="cp-head">
                <img class="cp-head-logo" src="${compOf('coppa_italia').logo}" alt="">
                <div class="cp-head-titles"><span class="cp-kicker">${esc(phaseTxt)}</span><span class="cp-title">Coppa Italia ${esc(state.season)}</span></div>
                <div class="cp-head-right">
                    <span class="cp-pill"><img src="${logo(state.user)}" alt="">${esc(clubName(state.user))}</span>
                    <span class="cp-pill">${esc(_t(ph[C().currentPhase(cup)].label))} • ${esc(C().phaseDates(cup, C().currentPhase(cup)))}</span>
                </div>
            </div>
            <div class="cp-hub">
                <div class="cp-panel" data-label="${esc(_t(ph[cupTab].label))}" style="display:flex;flex-direction:column;min-height:0">
                    <div class="cp-panel-title">
                        <div class="cp-tabs">${ph.map((x, i) => `<button class="cp-tab${cupTab === i ? ' is-active' : ''}" data-cup="${i}">${esc(_t(x.label))}</button>`).join('')}</div>
                        <span>${esc(_t('{0} squadre', cup.teams.length))}</span>
                    </div>
                    ${C().phaseHtml(cup, cupTab, state.user)}
                </div>
                <div class="cp-col">
                    <div class="cp-panel" data-label="Prossima partita"><div class="cp-panel-title"><span>Prossima partita</span></div><div class="cp-next">${cup2NextHtml()}</div></div>
                    <div class="cp-panel" data-label="Risultati" style="display:flex;flex-direction:column;min-height:0;flex:1">
                        <div class="cp-panel-title">${up ? `<div class="cp-tabs"><button class="cp-tab${resTab === 'last' ? ' is-active' : ''}" data-res="last">${esc(lr.tab || lr.title)}</button><button class="cp-tab${resTab === 'next' ? ' is-active' : ''}" data-res="next">${esc(up.title)}</button></div><span>${resTab === 'next' ? 'Da giocare' : 'Risultati'}</span>` : `<span>${esc(lr.title)}</span>`}</div>
                        <div class="cp-results" data-pager="y">${up && resTab === 'next' ? up.body : lr.body}</div>
                    </div>
                </div>
            </div>
            <div class="cp-foot">
                <button class="cp-btn" data-act="exit">◀ Esci</button>
                <span class="cp-hint">${_t('Salvataggio automatico dopo ogni turno • "{0}"', esc(state.name))}</span>
                <span class="cp-spacer"></span>
                <button class="cp-btn" data-act="save">Salva</button>
            </div>`;
        el.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { resTab = b.dataset.res; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-res="${resTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelectorAll('[data-cup]').forEach(b => b.onclick = () => { cupTab = +b.dataset.cup; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-cup="${cupTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelector('[data-act="exit"]').onclick = exitToMenu;
        el.querySelector('[data-act="save"]').onclick = () => saveCurrent(false);
        const on = (act, fn) => { const b = el.querySelector(`[data-act="${act}"]`); if (b) b.onclick = fn; };
        on('play', playUserMatch);
        on('sim', () => { const f = userFixture(); if (f && !f.result) C().simulate(f); finishTurn(); });
        on('sim-turn', finishTurn);
        on('champion', showChampion);
    }
    function renderCupHub() {
        const el = root.querySelector('[data-screen="hub"]');
        const lt = state.lastTurn;
        const res = lt ? state.cup.rounds[lt.round].map(resultRow).join('') : '<div class="cp-empty">Nessuna partita giocata</div>';
        const alive = state.phase === 'done' ? (state.champion === state.user) : !!userFixture();
        el.innerHTML = `
            <div class="cp-head">
                <img class="cp-head-logo" src="${compOf('coppa_italia').logo}" alt="">
                <div class="cp-head-titles"><span class="cp-kicker">${state.phase === 'done' ? 'Coppa conclusa' : 'Eliminazione diretta • gare secche'}</span><span class="cp-title">Coppa Italia ${esc(state.season)}</span></div>
                <div class="cp-head-right">
                    <span class="cp-pill"><img src="${logo(state.user)}" alt="">${esc(clubName(state.user))}</span>
                    <span class="cp-pill">${state.phase === 'done' ? _t('Finale giocata') : esc(_t(cupRoundLabel(state.cup.round)))}${alive || state.phase === 'done' ? '' : ' • ' + _t('eliminati')}</span>
                </div>
            </div>
            <div class="cp-hub">
                <div class="cp-panel" data-label="Tabellone" style="display:flex;flex-direction:column;min-height:0">
                    <div class="cp-panel-title"><span>Tabellone</span><b>${_t('{0} squadre', state.cup.teams.length)}</b></div>
                    ${cupBracketHtml()}
                </div>
                <div class="cp-col">
                    <div class="cp-panel" data-label="Prossima partita"><div class="cp-panel-title"><span>Prossima partita</span></div><div class="cp-next">${cupNextHtml()}</div></div>
                    <div class="cp-panel" data-label="Risultati" style="display:flex;flex-direction:column;min-height:0;flex:1">
                        <div class="cp-panel-title"><span>${lt ? _t('Risultati • {0}', _t(cupRoundLabel(lt.round))) : 'Risultati'}</span></div>
                        <div class="cp-results" data-pager="y">${res}</div>
                    </div>
                </div>
            </div>
            <div class="cp-foot">
                <button class="cp-btn" data-act="exit">◀ Esci</button>
                <span class="cp-hint">${_t('Salvataggio automatico dopo ogni turno • "{0}"', esc(state.name))}</span>
                <span class="cp-spacer"></span>
                <button class="cp-btn" data-act="save">Salva</button>
            </div>`;
        el.querySelector('[data-act="exit"]').onclick = exitToMenu;
        el.querySelector('[data-act="save"]').onclick = () => saveCurrent(false);
        const on = (act, fn) => { const b = el.querySelector(`[data-act="${act}"]`); if (b) b.onclick = fn; };
        on('play', playUserMatch);
        on('sim', () => { const f = userFixture(); if (f && !f.result) f.result = simulateMatch(f.home, f.away); finishTurn(); });
        on('sim-turn', finishTurn);
        on('champion', showChampion);
    }

    // --- 3c. hub della WSE European League: gironi, fase finale, partecipanti
    function wseNextHtml() {
        if (state.phase === 'done') {
            return `<div class="cp-rest"><b>Torneo concluso</b>${esc(_t("Campione d'Europa: {0}", clubName(state.champion)))}</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="champion">Premiazione ▶</button></div>`;
        }
        const f = userFixture();
        if (!f) {
            const place = W().finalPlace(state, state.user);
            return `<div class="cp-next-meta"><span>${esc(W().stageTitle(state))}</span><span>${esc(clubName(state.user))}</span></div>
                <div class="cp-rest"><b>${place ? esc(_t('Torneo concluso • {0} posto', I18N.ord(place))) : 'Turno di riposo'}</b>Le partite di questo turno sono giocate dalla CPU</div>
                <div class="cp-next-actions"><button class="cp-btn is-primary" data-act="sim-turn" data-focus>Simula il turno ▶</button></div>`;
        }
        const side = (id, lbl) => `<div class="side${id === state.user ? ' is-user' : ''}"><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span><small>${lbl}</small></div>`;
        return `<div class="cp-next-meta"><span>${esc(W().gameLabel(state, f))}</span><span>Gara secca</span></div>
            <div class="cp-versus">${side(f.home, 'CASA')}<span class="cp-vs">VS</span>${side(f.away, 'OSPITE')}</div>
            <div class="cp-next-arena">${esc(W().venueTitle(state))} • ${esc(kickoffText(fixtureKickoff(f)))}</div>
            <div class="cp-next-actions">
                <button class="cp-btn is-primary" data-act="play" data-focus>Gioca ▶</button>
                <button class="cp-btn" data-act="sim">Simula partita</button>
            </div>`;
    }
    function renderWseHub() {
        const el = root.querySelector('[data-screen="hub"]');
        if (!['groups', 'ko', 'entries'].includes(hubTab)) hubTab = state.phase === 'groups' ? 'groups' : 'ko';
        const lr = W().lastResults(state);
        const up = W().upcoming(state);
        if (!up) resTab = 'last';
        const phaseTxt = state.phase === 'groups' ? 'Fase a gironi • giovedì e venerdì' : (state.phase === 'ko' ? 'Fase finale • sabato e domenica' : 'Torneo concluso');
        const body = hubTab === 'ko' ? W().koHtml(state) : hubTab === 'entries' ? W().entriesHtml(state) : W().groupsHtml(state);
        const tabLabel = { groups: 'Gironi', ko: 'Fase finale', entries: 'Partecipanti' }[hubTab];
        el.innerHTML = `
            <div class="cp-head">
                <img class="cp-head-logo" src="${W().LOGO}" alt="">
                <div class="cp-head-titles"><span class="cp-kicker">${phaseTxt}</span><span class="cp-title">${W().NAME} ${esc(state.season)}</span></div>
                <div class="cp-head-right">
                    <span class="cp-pill"><img src="${logo(state.user)}" alt="">${esc(clubName(state.user))}</span>
                    <span class="cp-pill" title="${esc(W().venueCity(state))}">📍 ${esc(W().venueTitle(state))}</span>
                </div>
            </div>
            <div class="cp-hub">
                <div class="cp-panel" data-label="${tabLabel}" style="display:flex;flex-direction:column;min-height:0">
                    <div class="cp-panel-title">
                        <div class="cp-tabs"><button class="cp-tab${hubTab === 'groups' ? ' is-active' : ''}" data-tab="groups">Gironi</button><button class="cp-tab${hubTab === 'ko' ? ' is-active' : ''}" data-tab="ko">Fase finale</button><button class="cp-tab${hubTab === 'entries' ? ' is-active' : ''}" data-tab="entries">Partecipanti</button></div>
                        <span>${esc(_t('{0} squadre', state.teams.length))}</span>
                    </div>
                    ${body}
                </div>
                <div class="cp-col">
                    <div class="cp-panel" data-label="Prossima partita"><div class="cp-panel-title"><span>Prossima partita</span></div><div class="cp-next">${wseNextHtml()}</div></div>
                    <div class="cp-panel" data-label="Risultati" style="display:flex;flex-direction:column;min-height:0;flex:1">
                        <div class="cp-panel-title">${up ? `<div class="cp-tabs"><button class="cp-tab${resTab === 'last' ? ' is-active' : ''}" data-res="last">${esc(lr.tab || lr.title)}</button><button class="cp-tab${resTab === 'next' ? ' is-active' : ''}" data-res="next">${esc(up.title)}</button></div><span>${resTab === 'next' ? 'Da giocare' : 'Risultati'}</span>` : `<span>${esc(lr.title)}</span>`}</div>
                        <div class="cp-results" data-pager="y">${up && resTab === 'next' ? up.body : lr.body}</div>
                    </div>
                </div>
            </div>
            <div class="cp-foot">
                <button class="cp-btn" data-act="exit">◀ Esci</button>
                <span class="cp-hint">${_t('Salvataggio automatico dopo ogni turno • "{0}"', esc(state.name))}</span>
                <span class="cp-spacer"></span>
                <button class="cp-btn" data-act="save">Salva</button>
            </div>`;
        el.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { resTab = b.dataset.res; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-res="${resTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { hubTab = b.dataset.tab; renderHub(); setupHubSwitcher(); const t = el.querySelector(`[data-tab="${hubTab}"]`); if (t) t.focus({ preventScroll: true }); });
        el.querySelector('[data-act="exit"]').onclick = exitToMenu;
        el.querySelector('[data-act="save"]').onclick = () => saveCurrent(false);
        const on = (act, fn) => { const b = el.querySelector(`[data-act="${act}"]`); if (b) b.onclick = fn; };
        on('play', playUserMatch);
        on('sim', () => { const f = userFixture(); if (f && !f.result) f.result = simulateMatch(f.home, f.away, true); finishTurn(); });
        on('sim-turn', finishTurn);
        on('champion', showChampion);
    }

    function finishTurn() {
        const wasGroups = isWse() && state.phase === 'groups';
        const wseAlive = isWse() && !!userFixture();
        const wasCupAlive = isCup() && !isCup2() && !!userFixture();
        const cup2Before = isCup2() ? { phase: state.cup.phase, exit: C().exitPhase(state.cup, state.user) } : null;
        const wasRegular = state.phase === 'regular';
        completeTurn();
        if (wasRegular && state.phase === 'playoff') {
            hubTab = 'bracket';
            const pos = standings().findIndex(r => r.id === state.user) + 1;
            const pl = playoutOf();
            const verdict = (state.playoffs.byes || []).includes(state.user) ? _t('direttamente in semifinale')
                : pos <= playoffTeams() ? _t('qualificata ai play-off')
                : (pl && (pl.hi === state.user || pl.lo === state.user) ? _t('al {0}', _t(playoutCfg().label).toLowerCase()) : (playoutCfg() ? _t('salva') : _t('fuori dai play-off')));
            toast(_t('Regular season conclusa • {0} {1} • {2}', clubName(state.user), I18N.ord(pos), verdict));
        }
        if (wasGroups && state.phase === 'ko') {
            hubTab = 'ko';
            const gi = W().groupOfTeam(state, state.user);
            const pos = W().groupTable(state, gi).findIndex(r => r.id === state.user) + 1;
            const seed = state.ko.seeds.indexOf(state.user);
            const verdict = seed < 0 ? _t('gioca per il 9°-12° posto')
                : seed >= (state.format === 8 ? 4 : 8) ? _t('gioca per il 5°-8° posto')
                : _t(state.format === 8 ? 'in semifinale' : 'ai quarti di finale');
            toast(_t('Gironi conclusi • {0} {1} nel girone {2} • {3}', clubName(state.user), I18N.ord(pos), state.groups[gi].id, verdict));
        } else if (wseAlive && state.phase !== 'done' && !userFixture()) {
            const place = W().finalPlace(state, state.user);
            if (place) toast(_t('{0} chiude la European League al {1} posto', clubName(state.user), I18N.ord(place)));
        }
        if (cup2Before) {
            const cup = state.cup;
            if (cup.phase !== cup2Before.phase || state.phase === 'done') cupTab = C().currentPhase(cup);
            const ex = C().exitPhase(cup, state.user);
            if (ex >= 0 && cup2Before.exit < 0 && state.phase !== 'done') toast(_t('{0} eliminata dalla coppa', clubName(state.user)));
            else if (ex < 0 && cup.phase !== cup2Before.phase && state.phase !== 'done' && C().entryPhase(cup, state.user) <= cup2Before.phase) toast(_t('Passaggio del turno • {0} in {1}', clubName(state.user), _t(C().PHASES[cup.phase].label).toLowerCase()));
        }
        if (wasCupAlive && state.phase !== 'done') {
            const won = state.cup.rounds[state.cup.round - 1].some(g => winnerOf(g) === state.user);
            toast(won ? _t('Passaggio del turno • {0} in {1}', clubName(state.user), _t(cupRoundLabel(state.cup.round)).toLowerCase()) : _t('{0} eliminata dalla coppa', clubName(state.user)));
        }
        showScreen('hub');
        if (state.phase === 'done') showChampion();
    }
    function showWseChampion() {
        const o = document.createElement('div');
        o.className = 'cp-overlay';
        const isUser = state.champion === state.user;
        const place = W().placeOf(state, state.user);
        const msg = isUser ? "Campioni d'Europa! Quattro giorni da leggenda."
            : place === 2 ? _t('{0} chiude al 2° posto: finale persa, ma che cammino!', esc(clubName(state.user)))
            : _t('{0} chiude la European League al {1} posto.', esc(clubName(state.user)), I18N.ord(place));
        o.innerHTML = `<div class="cp-panel cp-dialog">
            <span class="cp-kicker">${esc(W().NAME)} ${esc(state.season)} • ${esc(_t('Finale'))} • ${esc(W().venueTitle(state))}</span>
            <img class="cp-champ-crest" src="${logo(state.champion)}" alt="">
            <h2>${esc(clubName(state.champion))}<br>${esc(_t("Campione d'Europa"))}</h2>
            <p>${_t('2° posto: {0} • 3° posto: {1}', esc(clubName(state.runnerUp)), esc(clubName(state.ranking[2])))}</p>
            <p>${msg}</p>
            <div class="cp-next-actions"><button class="cp-btn" data-x="hub">Tabellone</button><button class="cp-btn is-primary" data-x="menu">Torna al menu ▶</button></div>
        </div>`;
        document.body.appendChild(o);
        o.querySelector('[data-x="hub"]').onclick = () => { o.remove(); hubTab = 'ko'; showScreen('hub'); };
        o.querySelector('[data-x="menu"]').onclick = () => { o.remove(); exitToMenu(); };
        if (window.gameAudio && window.gameAudio.playStinger) window.gameAudio.playStinger('victory');
    }
    // fine della competizione: una volta sola per stagione (la premiazione si può riaprire dall'hub)
    function teleCompEnd() {
        if (state.teleEnded) return;
        state.teleEnded = true;
        const extra = isWse() ? { place: W().placeOf(state, state.user) } : isCup2() ? { exit_phase: C().exitPhase(state.cup, state.user) + 1 } : {};
        tele('competition_end', Object.assign(teleComp(), { champion: state.champion, runner_up: state.runnerUp || '', user_won: state.champion === state.user }, extra));
        saveCurrent(true);
    }
    function showChampion() {
        teleCompEnd();
        if (isWse()) { showWseChampion(); return; }
        const o = document.createElement('div');
        o.className = 'cp-overlay';
        const isUser = state.champion === state.user;
        const cup = isCup();
        const msg = cup
            ? (isUser ? (isCup2() ? 'La Coppa Italia è vostra! Da ottobre a marzo, fino alla Final Four.' : 'La Coppa Italia è vostra! Gara secca dopo gara secca, fino in fondo.')
                : (state.runnerUp === state.user ? _t('{0} chiude al 2° posto: finale persa, ma che cammino!', esc(clubName(state.user))) : _t("{0} esce dalla coppa. Ci si riprova l'anno prossimo!", esc(clubName(state.user)))))
            : (isUser ? (({ RFEP: 'Campioni di Spagna! Una stagione da ricordare.', 'LIGUE ELITE': 'Campioni di Francia! Una stagione da ricordare.' })[leagueOf(state)] || 'Scudetto! Una stagione da ricordare.')
                : (playoutLoser() === state.user ? _t('{0} perde il play-out e retrocede. Si riparte dalla {1}!', esc(clubName(state.user)), esc(playoutCfg().down)) : _t("{0} chiude la stagione. Ci si riprova l'anno prossimo!", esc(clubName(state.user)))));
        o.innerHTML = `<div class="cp-panel cp-dialog">
            <span class="cp-kicker">${cup ? (isCup2() ? _t('Coppa Italia {0} • Final Four', esc(state.season)) : _t('Coppa Italia {0} • Finale 1°-2° posto', esc(state.season))) : `${L(state).name} ${esc(state.season)} • ${esc(_t(L(state).final))}`}</span>
            <img class="cp-champ-crest" src="${logo(state.champion)}" alt="">
            <h2>${esc(clubName(state.champion))}<br>${cup ? 'Vince la Coppa Italia' : esc(L(state).title)}</h2>
            ${cup ? `<p>${_t('2° posto: {0}', esc(clubName(state.runnerUp)))}</p>` : ''}
            ${!cup && playoutLoser() ? `<p>${_t('{0}: {1} retrocede in {2}', esc(_t(playoutCfg().label)), esc(clubName(playoutLoser())), esc(playoutCfg().down))}</p>` : ''}
            <p>${msg}</p>
            <div class="cp-next-actions"><button class="cp-btn" data-x="hub">${cup ? 'Tabellone' : 'Classifica'}</button><button class="cp-btn is-primary" data-x="menu">Torna al menu ▶</button></div>
        </div>`;
        document.body.appendChild(o);
        o.querySelector('[data-x="hub"]').onclick = () => o.remove();
        o.querySelector('[data-x="menu"]').onclick = () => { o.remove(); exitToMenu(); };
        if (window.gameAudio && window.gameAudio.playStinger) window.gameAudio.playStinger('victory');
    }

    // ------------------------------------------------------------------ partita dell'utente
    function kitDistance(a, b) {
        const c = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
        const x = c(a), y = c(b);
        return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
    }
    function playUserMatch() {
        const f = userFixture();
        if (!f) return;
        const H = club(f.home), A = club(f.away);
        const homeKit = Object.keys(H.kits)[0];
        const awayKit = Object.keys(A.kits).sort((k1, k2) => kitDistance(A.kits[k2].primary, H.kits[homeKit].primary) - kitDistance(A.kits[k1].primary, H.kits[homeKit].primary))[0];
        matchConfig.homeClub = f.home;
        matchConfig.guestClub = f.away;
        matchConfig.homeKit = homeKit;
        matchConfig.guestKit = awayKit;
        matchConfig.arena = isWse() ? state.venue : arenaOf(f.venue || f.home);      // European League e gironi/Final Four di coppa: sede unica
        matchConfig.continental = isWse();      // coppa europea: arbitri e divisa World Skate anche fra squadre della stessa nazione
        matchConfig.userTeam = f.home === state.user ? 'home' : 'guest';   // non tocca la preferenza salvata
        const ko = fixtureKickoff(f);
        matchConfig.timeOfDay = ko.daytime ? 'day' : 'night';      // partita pomeridiana o serale
        const label = isWse() ? `${W().SHORT} • ${W().gameLabel(state, f)}`
            : isCup2() ? `Coppa Italia • ${C().gameLabel(state.cup, f)}`
            : isCup() ? `Coppa Italia • ${_t(cupRoundLabel(state.cup.round))}`
            : (state.phase === 'regular' ? `${L(state).name} • ${_t('Giornata {0}', state.roundIdx + 1)}` : `${L(state).name} • ${_t(poRounds()[state.playoffs.round].label)}`);
        const start = () => {
            pendingFixture = f;
            matchActive = true;
            // niente fun fact qui: compaiono solo entrando nelle modalità dalla schermata di avvio
            hideRoot();
            launchMatchFromCurrentConfig();
        };
        // presentazione della partita come nelle amichevoli: livello della CPU proposto (l'ultimo usato) e modificabile
        if (!window.MatchIntro) { start(); return; }
        if (typeof preloadArenaModule === 'function') preloadArenaModule(matchConfig.arena);
        window.MatchIntro.open({
            kind: 'competition',
            label: `${label} • ${ko.label}`,
            onBack: () => { const b = root.querySelector('[data-act="play"]'); if (b) b.focus({ preventScroll: true }); },
            onPlay: id => { if (typeof setFreeMatchDifficulty === 'function') setFreeMatchDifficulty(id); start(); }
        });
    }
    function onUserMatchFinished(res) {
        matchActive = false;
        if (pendingFixture && !pendingFixture.result) {
            pendingFixture.result = { hg: res.hg, ag: res.ag, type: res.type };
            if (res.type === 'SO') { pendingFixture.result.soWinner = res.soWinner === 'home' ? 'home' : 'away'; pendingFixture.result.so = res.so; }
        }
        pendingFixture = null;
        finishTurn();
    }
    // Prova a secco: questo risultato della partita dell'utente assegna il titolo? Si chiude il turno su una
    // copia della stagione (senza salvare, come il motore "embedded" dello Hockey Manager) e si guarda se la
    // competizione finisce. Restituisce { champion, label } oppure null. La stagione vera non cambia.
    function previewChampion(res) {
        if (!matchActive || !state || !pendingFixture || state.phase === 'done') return null;
        const real = state, realFixture = pendingFixture;
        let out = null;
        realFixture.__hilProbe = true;
        try {
            const copy = JSON.parse(JSON.stringify(real));
            const find = o => {
                if (!o || typeof o !== 'object') return null;
                if (o.__hilProbe) return o;
                for (const k in o) { const r = find(o[k]); if (r) return r; }
                return null;
            };
            const f = find(copy);
            if (!f) return null;
            delete f.__hilProbe;
            f.result = { hg: res.hg, ag: res.ag, type: res.type };
            if (res.type === 'SO') { f.result.soWinner = res.soWinner === 'home' ? 'home' : 'away'; f.result.so = res.so; }
            state = copy; embedded++;
            completeTurn();
            if (state.phase === 'done' && state.champion) out = Object.assign({ champion: state.champion }, championBanner());
        } catch (e) {
            console.warn('[competizione] prova del titolo non riuscita', e);
            out = null;
        } finally {
            if (state !== real) embedded--;
            state = real;
            delete realFixture.__hilProbe;
        }
        return out;
    }
    // striscione della premiazione: scritta grande, riga sotto (competizione e stagione), logo e nazione (fascia
    // coi colori della bandiera in alto)
    function championBanner() {
        const season = state.season || seasonLabel();
        if (isWse()) return { label: championLabel(), sub: `${W().NAME} ${season}`, logo: W().LOGO, country: 'EU' };
        if (isCup()) return { label: championLabel(), sub: `Coppa Italia ${season}`, logo: compOf('coppa_italia').logo, country: 'IT' };
        const lg = leagueOf(state);
        return { label: championLabel(), sub: `${L(state).name} ${season}`, logo: L(state).logo, country: ({ RFEP: 'ES', 'LIGUE ELITE': 'FR' })[lg] || 'IT' };
    }
    // scritta dello striscione della premiazione (es. "Campione d'Italia", "Vincitrice Coppa Italia")
    function championLabel() {
        if (isWse()) return _t('Campione {0}', W().SHORT);
        if (isCup()) return _t('Vincitrice Coppa Italia');
        return _t(L(state).champ);
    }

    function onUserMatchAbandoned() {
        matchActive = false;
        pendingFixture = null;
        showScreen('hub');
        toast('Partita abbandonata • non è stata conteggiata');
    }

    // ------------------------------------------------------------------ rigori (simulati, mostrati a schermo)
    function runShootout(done) {
        const home = matchConfig.homeClub, guest = matchConfig.guestClub;
        const so = simulateShootoutScore(home, guest, true);
        const o = document.createElement('div');
        o.className = 'cp-overlay';
        const row = (id, side) => `<div class="cp-so-row"><img src="${logo(id)}" alt=""><span>${esc(club(id).shortName || clubName(id))}</span>
            <div class="wrap"><div class="cp-so-kicks" data-side="${side}"></div></div><b data-score="${side}">0</b></div>`;
        o.innerHTML = `<div class="cp-panel cp-dialog">
            <span class="cp-kicker">Parità dopo il supplementare</span>
            <h2>Tiri di rigore</h2>
            <div class="cp-so">${row(home, 'home')}${row(guest, 'guest')}</div>
            <p data-so-msg>Si calcia…</p>
            <div class="cp-next-actions"><button class="cp-btn is-primary" data-x="ok" disabled>Continua ▶</button></div>
        </div>`;
        document.body.appendChild(o);
        const score = { home: 0, guest: 0 };
        let i = 0;
        const step = () => {
            if (i >= so.kicks.length) {
                o.querySelector('[data-so-msg]').textContent = _t('Vince ai rigori {0} ({1}-{2})', clubName(so.winner === 'home' ? home : guest), so.home, so.guest);
                const btn = o.querySelector('[data-x="ok"]');
                btn.disabled = false; btn.focus();
                btn.onclick = () => { o.remove(); done({ home: so.home, guest: so.guest, winner: so.winner }); };
                return;
            }
            const k = so.kicks[i++];
            const dot = document.createElement('i');
            dot.className = k.goal ? 'g' : 'm';
            dot.textContent = k.goal ? '✓' : '✕';
            o.querySelector(`.cp-so-kicks[data-side="${k.side}"]`).appendChild(dot);
            if (k.goal) { score[k.side]++; o.querySelector(`[data-score="${k.side}"]`).textContent = score[k.side]; }
            if (window.gameAudio) { if (k.goal && window.gameAudio.playGoalHorn) window.gameAudio.playGoalHorn(); }
            setTimeout(step, 750);
        };
        setTimeout(step, 700);
    }

    // ------------------------------------------------------------------ motore riusabile (Hockey Manager)
    // Esegue le funzioni qui sopra su uno stato esterno (una Serie A o una Coppa Italia della carriera)
    // senza toccare la stagione della modalità torneo e senza salvarla.
    let embedded = 0;
    function onState(s, fn) {
        return (...args) => {
            const prev = state;
            state = s; embedded++;
            try { return fn(...args); } finally { embedded--; state = prev; }
        };
    }
    // le gare che si giocano nel turno corrente (riferimenti: dopo completeTurn hanno il risultato)
    function turnFixtures() {
        if (isWse()) return W().turnFixtures(state);
        if (isCup2()) return state.phase === 'cup' ? C().turnFixtures(state.cup) : [];
        if (isCup()) return state.phase === 'cup' ? state.cup.rounds[state.cup.round].slice() : [];
        if (state.phase === 'regular') { const r = state.rounds[state.roundIdx]; return r ? r.fixtures.slice() : []; }
        if (state.phase === 'playoff') {
            const list = currentPoSeries().map(turnGame);
            const pl = playoutOf();
            if (pl && !seriesWinner(pl)) list.push(turnGame(pl));
            return list.filter(Boolean);
        }
        return [];
    }
    // finalista sconfitto della Serie A (null finché la finale non è decisa)
    function leagueRunnerUp() {
        if (!state.playoffs || state.phase !== 'done') return null;
        const f = state.playoffs.series[poRounds().length - 1][0];
        return f.hi === state.champion ? f.lo : f.hi;
    }
    function leagueFinalists() {
        const po = state.playoffs;
        if (!po || po.round !== poRounds().length - 1 || !po.series[po.round]) return [];
        const f = po.series[po.round][0];
        return [f.hi, f.lo];
    }
    // ------------------------------------------------------------------ orario delle partite
    // Ogni partita ha un orario stabile (dipende da squadre e turno): sabato sera per lo più, poi sabato
    // pomeriggio, domenica e qualche infrasettimanale. Si gioca "di giorno" se la partita finisce prima del
    // tramonto del mese (ora legale compresa): decide la luce in pista (matchConfig.timeOfDay).
    const SUNSET = [17.1, 17.7, 18.3, 20.0, 20.5, 21.0, 21.0, 20.4, 19.5, 18.6, 17.0, 16.7];   // gen..dic, Italia
    const KICKOFF_SLOTS = {
        6: [[20.75, 4], [18, 2], [16, 2], [20.5, 1]],          // sabato: [ora, peso]
        0: [[15.5, 2], [17, 1], [18, 2]],                     // domenica
        other: [[20.75, 3], [21, 1]]                          // infrasettimanale
    };
    const WEEKDAY = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
    const dayShort = (w, tr) => (tr ? _t(WEEKDAY[w]) : WEEKDAY[w]).slice(0, 3);   // Sab / Sat
    function hashKey(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
        return h;
    }
    // month 0..11; weekday 0 (dom) ..6 (sab), o null per sceglierlo (competizioni senza calendario)
    function kickoff(key, month, weekday) {
        const h = hashKey(String(key));
        if (weekday == null) weekday = [6, 6, 6, 6, 0, 0, 5][h % 7];
        const slots = KICKOFF_SLOTS[weekday] || KICKOFF_SLOTS.other;
        let r = (h >>> 8) % slots.reduce((a, sl) => a + sl[1], 0), hour = slots[0][0];
        for (const [hh, w] of slots) { if (r < w) { hour = hh; break; } r -= w; }
        const hh = Math.floor(hour), mm = Math.round((hour - hh) * 60);
        const time = `${hh}:${String(mm).padStart(2, '0')}`;
        const daytime = hour + 0.75 < SUNSET[((month % 12) + 12) % 12];
        return { weekday, dayName: dayShort(weekday), hour, time, label: `${dayShort(weekday, true)} ${time}`, daytime, icon: daytime ? '☀' : '☾' };
    }
    // competizione senza calendario: mese stimato dalla fase (campionato ottobre-marzo, play-off aprile-maggio, coppa gennaio)
    function fixtureMonth() {
        if (isCup()) return 0;
        if (state.phase === 'playoff') return state.playoffs.round === 0 ? 3 : 4;
        const fr = state.roundIdx / Math.max(1, state.rounds.length);
        return [9, 10, 11, 0, 1, 2][Math.min(5, Math.floor(fr * 6))];
    }
    function fixtureKickoff(f) {
        if (isWse()) return W().kickoff(state, f);
        if (isCup2()) return C().kickoff(state.cup, f);
        const day = !isCup() && state.phase === 'playoff' && L(state).lowSeedFirst && f.n ? (f.n === 3 ? 0 : 6) : null;
        return kickoff([state.comp, state.season, f.home, f.away, f.n || '', isCup() ? state.cup.round : state.roundIdx].join('|'), fixtureMonth(), day);
    }
    const kickoffText = ko => `${ko.icon} ${ko.label}`;

    // ------------------------------------------------------------------ contesto per la telecronaca
    // risultati di una squadra in ordine di gioco ('W'/'L'), ultime n
    function formOf(id, n = 5) {
        if (isWse()) return W().formOf(state, id, n);
        if (isCup2()) return C().formOf(state.cup, id, n);
        const games = [];
        if (isCup()) state.cup.rounds.forEach(r => r.forEach(f => games.push(f)));
        else {
            (state.rounds || []).forEach(r => r.fixtures.forEach(f => games.push(f)));
            if (state.playoffs) state.playoffs.series.forEach(rs => rs.forEach(s => s.games.forEach(g => games.push(g))));
            if (playoutOf()) playoutOf().games.forEach(g => games.push(g));
        }
        return games.filter(f => f.result && (f.home === id || f.away === id)).map(f => (winnerOf(f) === id ? 'W' : 'L')).slice(-n);
    }
    function matchContext(home, away) {
        if (isWse()) return W().matchContext(state, home, away);
        if (isCup2()) return C().matchContext(state.cup, home, away);
        const ctx = { league: leagueOf(state), leagueName: L(state).name, user: state.user, teams: {} };
        if (isCup()) {
            ctx.kind = 'cup';
            ctx.roundId = (CUP_ROUNDS[state.cup.round] || {}).id || '';
        } else if (state.phase === 'playoff') {
            const r = poRounds()[state.playoffs.round];
            const pl = playoutOf();
            const inPlayout = pl && ((pl.hi === home && pl.lo === away) || (pl.hi === away && pl.lo === home));
            ctx.kind = 'playoff';
            ctx.roundId = inPlayout ? 'PO' : r.id;
            const ser = inPlayout ? pl : currentPoSeries().find(x => (x.hi === home && x.lo === away) || (x.hi === away && x.lo === home));
            if (ser) {
                const w = seriesWins(ser);
                ctx.series = { wins: { [ser.hi]: w[0], [ser.lo]: w[1] }, game: w[0] + w[1] + 1, bestOf: ser.bestOf };
            }
        } else {
            ctx.kind = 'league';
            ctx.round = state.roundIdx + 1;
            ctx.rounds = state.rounds.length;
        }
        const table = isCup() ? [] : standings();
        ctx.total = table.length;
        [home, away].forEach(id => {
            const i = table.findIndex(r => r.id === id);
            const r = table[i];
            ctx.teams[id] = Object.assign({ form: formOf(id) }, r ? { pos: i + 1, pts: r.pts, pg: r.pg, gf: r.gf, gs: r.gs } : {});
        });
        return ctx;
    }

    // NB: resta in italiano (Hockey Manager la salva nei messaggi della carriera): tradurre dove la si mostra
    function turnLabel() {
        if (isWse()) return W().turnLabel(state);
        if (isCup2()) return C().turnLabel(state.cup);
        if (isCup()) return state.phase === 'cup' ? `Coppa Italia • ${cupRoundLabel(state.cup.round)}` : 'Coppa Italia';
        if (state.phase === 'regular') return `${L(state).name} • Giornata ${state.roundIdx + 1} di ${state.rounds.length}`;
        if (state.phase === 'playoff') return `${L(state).name} • ${poRounds()[state.playoffs.round].label}`;
        return L(state).name;
    }
    const engine = {
        CUP_ROUNDS, LEAGUES, CUP_LOGO: compOf('coppa_italia').logo,
        poRounds: s => poRounds(s), playoffTeams: s => playoffTeams(s),
        leagueName: s => L(s).name, leagueLogo: s => L(s).logo,
        serieATeams, leagueTeams,
        // girone all'italiana: 'SERIE A' o 'SERIE B'; user può non farne parte (null)
        newLeague(user, season, league, teams) {
            league = league || 'SERIE A';
            teams = teams || leagueTeams(league);
            return { comp: L({ league }).comp, league, season, user, teams, rounds: buildSchedule(teams), roundIdx: 0, phase: 'regular', playoffs: null, champion: null, lastTurn: null };
        },
        // Coppa Italia a cinque fasi: opts.A = Serie A nell'ordine della stagione precedente, opts.B = Serie B
        newCup(user, season, opts) {
            opts = opts || {};
            const cup = window.CUP.create({ user, year: seasonYear(season), A: opts.A, B: opts.B });
            return { comp: 'coppa_italia', season, user, teams: cup.teams, cup, phase: 'cup', champion: null, runnerUp: null, lastTurn: null };
        },
        isCup2: s => !!(s && s.cup && s.cup.v === 2),
        simulateMatch, winnerOf,
        userFixture: s => onState(s, userFixture)(),
        turnFixtures: s => onState(s, turnFixtures)(),
        completeTurn: s => onState(s, completeTurn)(),
        standings: s => onState(s, standings)(),
        seriesFor: (s, id) => onState(s, () => state.playoffs ? currentPoSeries().find(x => x.hi === id || x.lo === id) || null : null)(),
        seriesWins: (s, ser) => onState(s, seriesWins)(ser),
        seriesWinner: (s, ser) => onState(s, seriesWinner)(ser),
        leagueRunnerUp: s => onState(s, leagueRunnerUp)(),
        leagueFinalists: s => onState(s, leagueFinalists)(),
        turnLabel: s => onState(s, turnLabel)(),
        kickoff,
        matchContext: (s, home, away) => onState(s, matchContext)(home, away),
        progressLabel: s => progressLabel(s),
        // HTML già stilizzato da competition.css
        tableHtml: s => onState(s, tableHtml)(),
        bracketHtml: s => onState(s, bracketHtml)(),
        cupBracketHtml: (s, phase) => (s.cup && s.cup.v === 2 ? window.CUP.phaseHtml(s.cup, phase == null ? window.CUP.currentPhase(s.cup) : phase, s.user) : onState(s, cupBracketHtml)()),
        resultRow: (s, f) => onState(s, resultRow)(f),
        lastResults: s => onState(s, () => isCup2() ? C().lastResults(state.cup) : isCup()
            ? (state.lastTurn ? { title: _t('Risultati • {0}', _t(cupRoundLabel(state.lastTurn.round))), body: state.cup.rounds[state.lastTurn.round].map(resultRow).join('') } : { title: _t('Risultati'), body: '<div class="cp-empty">Nessuna partita giocata</div>' })
            : lastResultsHtml())(),
        ensureCss() {
            if (document.querySelector('link[data-comp-css]')) return;
            const l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = 'src/competition/competition.css'; l.dataset.compCss = '1';
            document.head.appendChild(l);
        }
    };

    window.Competition = {
        engine,
        open() { ensureRoot(); showScreen('select'); },
        isMatchActive: () => matchActive,
        // ultima stagione salvata, per il menu principale
        lastSave() {
            const s = readSaves().sort((a, b) => b.savedAt - a.savedAt)[0];
            return s ? { name: s.name, progress: progressLabel(s.data) } : null;
        },
        // classifica, forma e serie della partita in corso (per la telecronaca)
        matchContext: () => (matchActive && state && pendingFixture ? matchContext(pendingFixture.home, pendingFixture.away) : null),
        onUserMatchFinished,
        onUserMatchAbandoned,
        previewChampion,
        runShootout,
        // esposti per i test
        _simulateMatch: simulateMatch,
        _buildSchedule: buildSchedule
    };
})();
