// --- src/data/player-stats.js ---
// Valori tecnici dei giocatori e rating delle squadre: UNICA fonte delle formule, usata dal gioco
// (src/data/teams-loader.js, index.html) e dall'editor del database (editor/, non distribuito).
//
// Formato di src/data/teams.json (versione 2), per squadra:
//   "players": [ { id, num, name, first, pos, nat, gender, height, weight, face, hairColor, facialHair,
//                  g, a, stats: { ... } } ]
//   "lineup":  { goalie: id, backupGoalie: id|null, lines: [ { C, LW, RW, D }, x3 ] }   (id dei giocatori)
// expandTeam() lo trasforma nella struttura che il gioco usa da sempre (goalie, backupGoalies, lines,
// reserves) e ricalcola i rating della squadra (off, def, goa) dai valori dei giocatori.
//
// Valori 1-99; 70 è il giocatore "medio" (nessun effetto in partita: vedi effect()).
(function (root) {
    'use strict';

    const SKATER_STATS = [
        { key: 'speed', label: 'Velocità', desc: 'Velocità massima e accelerazione sui pattini' },
        { key: 'strength', label: 'Forza fisica', desc: 'Cariche più efficaci, resiste meglio ai contrasti e protegge il disco' },
        { key: 'shotPower', label: 'Potenza di tiro', desc: 'Velocità del disco al tiro' },
        { key: 'accuracy', label: 'Precisione di tiro', desc: 'Quanto il tiro va dove mira' },
        { key: 'passing', label: 'Passaggio', desc: 'Precisione e velocità dei passaggi' },
        { key: 'defense', label: 'Difesa', desc: 'Capacità di rubare il disco col bastone' },
        { key: 'stamina', label: 'Resistenza', desc: 'Si stanca più lentamente e recupera prima in panchina' }
    ];
    const GOALIE_STATS = [
        { key: 'reflexes', label: 'Riflessi', desc: 'Prontezza nel leggere i tiri' },
        { key: 'positioning', label: 'Piazzamento', desc: 'Si mette nel punto giusto davanti alla porta' },
        { key: 'agility', label: 'Agilità', desc: 'Rapidità negli spostamenti laterali e nelle uscite' }
    ];
    const POSITIONS = [
        { key: 'G', label: 'Portiere' },
        { key: 'C', label: 'Centro' },
        { key: 'LW', label: 'Ala sinistra' },
        { key: 'RW', label: 'Ala destra' },
        { key: 'D', label: 'Difensore' }
    ];
    const LINE_ROLES = ['C', 'LW', 'RW', 'D'];
    const LINE_W = [0.42, 0.33, 0.25];       // peso delle tre linee nei rating (come Hockey Manager)
    const MIN = 1, MAX = 99, AVG = 70;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const clampStat = v => clamp(Math.round(+v || 0), MIN, MAX);
    const isGoaliePos = pos => pos === 'G';
    const defsFor = pos => (isGoaliePos(pos) ? GOALIE_STATS : SKATER_STATS);

    // valori completi di un giocatore: quelli scritti nel file; i mancanti dalla valutazione generica
    // (p.ovr, giocatori generati da Hockey Manager) o dalla media
    function statsOf(p, posHint) {
        p = p || {};
        const pos = p.pos || posHint || 'C';
        const src = p.stats || {};
        const base = p.ovr != null ? +p.ovr : AVG;
        const out = {};
        defsFor(pos).forEach(d => { out[d.key] = clampStat(src[d.key] != null ? src[d.key] : base); });
        return out;
    }

    // indici di attacco, difesa e porta (0-99)
    const offIdx = s => 0.3 * s.shotPower + 0.25 * s.accuracy + 0.25 * s.speed + 0.2 * s.passing;
    const defIdx = s => 0.4 * s.defense + 0.35 * s.strength + 0.15 * s.speed + 0.1 * s.stamina;
    const goaIdx = s => 0.4 * s.reflexes + 0.35 * s.positioning + 0.25 * s.agility;

    // valutazione complessiva (OVR) del giocatore
    function overall(p) {
        const pos = (p && p.pos) || 'C';
        const s = statsOf(p, pos);
        if (isGoaliePos(pos)) return Math.round(goaIdx(s));
        if (pos === 'D') return Math.round(0.35 * offIdx(s) + 0.65 * defIdx(s));
        return Math.round(0.7 * offIdx(s) + 0.3 * defIdx(s));
    }

    // rating della squadra dalla formazione: lines = [[C, LW, RW, D] x3] di giocatori, goalie = giocatore
    function ratingsFromLineup(goalie, lines) {
        let off = 0, def = 0, wTot = 0;
        (lines || []).slice(0, 3).forEach((line, i) => {
            if (!line || line.length < 4) return;
            const w = LINE_W[i] || 0;
            const fw = line.slice(0, 3).map(p => statsOf(p, 'C'));
            const d = statsOf(line[3], 'D');
            const fOff = fw.reduce((a, s) => a + offIdx(s), 0) / fw.length;
            const fDef = fw.reduce((a, s) => a + defIdx(s), 0) / fw.length;
            off += w * (0.85 * fOff + 0.15 * offIdx(d));
            def += w * (0.6 * defIdx(d) + 0.4 * fDef);
            wTot += w;
        });
        if (wTot > 0) { off /= wTot; def /= wTot; } else { off = AVG; def = AVG; }
        const goa = goalie ? goaIdx(statsOf(goalie, 'G')) : AVG;
        return { off: Math.round(off), def: Math.round(def), goa: Math.round(goa) };
    }

    // ---------- formazione (lineup) dai giocatori della squadra, con le stesse regole dell'editor
    // Restituisce gli oggetti giocatore: { goalie, backup, lines: [[C,LW,RW,D] x3], reserves, issues: [] }
    function resolveLineup(t) {
        const players = (t.players || []).filter(p => p && p.id);
        const byId = {};
        players.forEach(p => { byId[p.id] = p; });
        const L = t.lineup || {};
        const issues = [];
        const goalies = players.filter(p => isGoaliePos(p.pos));
        const skaters = players.filter(p => !isGoaliePos(p.pos));

        let goalie = byId[L.goalie] && isGoaliePos(byId[L.goalie].pos) ? byId[L.goalie] : null;
        if (!goalie) {
            goalie = goalies[0] || null;
            issues.push(goalie ? 'Portiere titolare non scelto: uso ' + goalie.name : 'La squadra non ha portieri');
        }
        let backup = byId[L.backupGoalie] && isGoaliePos(byId[L.backupGoalie].pos) && byId[L.backupGoalie] !== goalie ? byId[L.backupGoalie] : null;
        if (!backup && L.backupGoalie == null) backup = goalies.find(p => p !== goalie) || null;

        const used = new Set();
        const lines = [0, 1, 2].map(i => {
            const src = (L.lines || [])[i] || {};
            return LINE_ROLES.map(role => {
                const p = byId[src[role]];
                if (p && !isGoaliePos(p.pos)) { used.add(p); return p; }
                return null;
            });
        });
        // lo stesso giocatore due volte nella stessa linea non va: il secondo posto si libera
        lines.forEach(line => line.forEach((p, j) => { if (p && line.indexOf(p) !== j) line[j] = null; }));
        // posti vuoti: giocatori non ancora schierati (prima chi ha quel ruolo), poi chi gioca già in
        // un'altra linea (mai due volte nella stessa)
        lines.forEach((line, i) => line.forEach((p, j) => {
            if (p) return;
            const role = LINE_ROLES[j];
            const wantD = role === 'D';
            const free = skaters.filter(x => !used.has(x));
            const other = skaters.filter(x => line.indexOf(x) < 0);
            const pick = free.find(x => x.pos === role) || free.find(x => (x.pos === 'D') === wantD) || free[0]
                || other.find(x => x.pos === role) || other.find(x => (x.pos === 'D') === wantD) || other[0] || null;
            if (pick) { used.add(pick); line[j] = pick; }
            issues.push('Linea ' + (i + 1) + ': posto ' + role + (pick ? ' riempito con ' + pick.name : ' vuoto'));
        }));
        const reserves = skaters.filter(p => !used.has(p));
        const otherGoalies = goalies.filter(p => p !== goalie && p !== backup);
        return { goalie, backup, otherGoalies, lines, reserves, issues };
    }

    const pts = p => (+p.g || 0) + (+p.a || 0);
    // giocatore come lo vede il gioco (stessi campi di prima + aspetto e valori tecnici)
    function gamePlayer(p, role) {
        const o = Object.assign({}, p);
        delete o.stats;
        o.stats = statsOf(p, p.pos);
        o.ovr = overall(p);
        if (role) o.role = role;
        if (o.g != null || o.a != null) { o.g = +o.g || 0; o.a = +o.a || 0; o.pts = pts(p); }
        return o;
    }

    // Squadra del file → struttura del gioco. Le squadre nel vecchio formato (goalie/lines/reserves)
    // passano così come sono, con i valori dei giocatori completati.
    function expandTeam(t) {
        const out = Object.assign({}, t);
        if (Array.isArray(t.players)) {
            const L = resolveLineup(t);
            const dummyG = { num: '0', name: 'PORTIERE', first: '', pos: 'G' };
            out.goalie = gamePlayer(L.goalie || dummyG);
            out.backupGoalies = [L.backup].concat(L.otherGoalies).filter(Boolean).map(p => gamePlayer(p));
            out.lines = L.lines.map(line => line.map((p, j) => gamePlayer(p || { num: '0', name: 'GIOCATORE', first: '', pos: LINE_ROLES[j] }, LINE_ROLES[j])));
            out.reserves = L.reserves.map(p => gamePlayer(p));
            out.lineupIssues = L.issues;
        } else {
            out.goalie = gamePlayer(Object.assign({ pos: 'G' }, t.goalie));
            out.backupGoalies = (t.backupGoalies || []).map(p => gamePlayer(Object.assign({ pos: 'G' }, p)));
            out.lines = (t.lines || []).map(line => line.map(p => gamePlayer(Object.assign({ pos: p.role }, p), p.role)));
            out.reserves = (t.reserves || []).map(p => gamePlayer(Object.assign({ pos: 'C' }, p)));
        }
        // i rating si ricalcolano dai giocatori (quelli scritti nel file valgono solo per il vecchio formato)
        out.ratings = Array.isArray(t.players) ? ratingsFromLineup(out.goalie, out.lines) : Object.assign({ off: AVG, def: AVG, goa: AVG }, t.ratings);
        return out;
    }

    // ---------- effetto in partita: moltiplicatore 1 ± amount secondo quanto il valore si scosta dalla media
    // (70 → 1; 99 → 1 + amount; 40 → 1 - amount)
    const dev = v => clamp(((+v || AVG) - AVG) / 29, -1.05, 1);
    const effect = (v, amount) => 1 + dev(v) * amount;

    const API = {
        SKATER_STATS, GOALIE_STATS, POSITIONS, LINE_ROLES, LINE_W, MIN, MAX, AVG,
        defsFor, statsOf, overall, offIdx, defIdx, goaIdx, ratingsFromLineup, resolveLineup,
        expandTeam, gamePlayer, dev, effect, clampStat, isGoaliePos
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    else root.HIL_STATS = API;
})(typeof window !== 'undefined' ? window : this);
