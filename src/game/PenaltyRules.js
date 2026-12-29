// --- src/game/PenaltyRules.js ---
// Accumulo dei falli ed espulsioni (regolamento FISR 2020, 6.1; in Europa World Skate 2026, 6.1). Solo regole, senza scena:
//   judge(history, who, type, kind)  come si punisce questo fallo, viste le penalità già prese da chi lo commette.
//                                    -> { kind, reason, warn }  warn: che cosa rischia alla prossima
//   secs(kind, europe)               secondi di inferiorità della squadra;  mins(kind, europe): minuti a referto
//   out(kind)                        il giocatore non rientra più in partita
//   subServes(kind)                  la penalità la sconta un compagno
// Tipi: minor 2' • misconduct 2' scontati da un compagno e 10' a chi ha commesso il fallo • ejection 2' scontati da un compagno e
// partita finita per chi l'ha commesso • expulsion fallo grave: 5' che non finiscono con un gol e partita finita.
// In Europa 90 secondi e 4'.
(function () {
    const STICK = new Set(['Colpo di bastone', 'Bastone alto']), MISCONDUCT = 600;
    const same = (a, b) => a.team === b.team && String(a.num) === String(b.num) && a.name === b.name;
    function judge(history, who, type, kind) {
        const past = (history || []).filter(p => same(p, who)), n = past.length + 1, stick = past.filter(p => STICK.has(p.type)).length + (STICK.has(type) ? 1 : 0);
        if (kind === 'expulsion') return { kind, reason: 'grave', warn: null };
        if (who.goalie) return { kind: 'minor', reason: null, warn: null };           // il portiere resta in porta: sconta un compagno
        if (n >= 4) return { kind: 'ejection', reason: 'quarta', warn: null };
        if (STICK.has(type) && stick >= 3) return { kind: 'ejection', reason: 'stecca', warn: null };
        const warn = n === 3 ? 'espulsione' : stick === 2 ? 'stecca' : n === 2 ? 'dieci' : null;
        return { kind: n === 3 ? 'misconduct' : 'minor', reason: n === 3 ? 'terza' : null, warn };
    }
    const major = kind => kind === 'expulsion';
    const secs = (kind, europe) => (major(kind) ? (europe ? 240 : 300) : europe ? 90 : 120);
    const mins = (kind, europe) => secs(kind, europe) / 60 + (kind === 'misconduct' ? MISCONDUCT / 60 : 0);
    const out = kind => kind === 'ejection' || kind === 'expulsion';
    window.HIL_RULES = { judge, secs, mins, out, subServes: kind => kind !== 'minor', MISCONDUCT };
})();
