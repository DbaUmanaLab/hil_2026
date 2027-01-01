// --- src/game/GoalEndings.js ---
// Come finisce il primo piano dopo un gol: dopo il gesto del marcatore i compagni fanno ogni volta una cosa diversa.
// Chi è nuovo passa davanti: le ultime esultanze viste (anche nella partita di prima) non tornano finché non ne sono passate altre.
//   fresh(kind, list, keep)            sceglie da list un id che non è fra gli ultimi keep visti di quel tipo ('fine', 'gesto') e se lo segna
//   choose({ mates, back, goalie })    -> id del finale adatto a quanti compagni ci sono
//   gests(n)                           -> n gesti diversi per i compagni che non sono nel finale
//   seat(id, slot)                     -> { x, f, yaw, clip } posto attorno al marcatore (slot -1: il marcatore) o null se non vi partecipa
//                                         x: verso destra dell'obiettivo, f: verso l'obiettivo, yaw: 'cam' guarda l'obiettivo, 'in' il centro
(function () {
    const W = window.HIL_WIN_MOVES, M = window.HIL_MATCH_MOVES, F = window.HIL_FINAL_MOVES, C = window.HIL_CONTACT_MOVES;
    if (!W || !M || !F || !C) return;
    const clip = id => C[id] || W[id] || F[id] || M[id];
    const IN = (x, f, id) => ({ x, f, yaw: 'in', clip: id }), CAM = (x, f, id) => ({ x, f, yaw: 'cam', clip: id });
    // c: centro del gruppo rispetto al marcatore [x, f]; far e up: la telecamera si allontana e si alza; need: compagni che servono
    const ENDINGS = {
        solo: { need: 0, seats: [] },                                                            // resta il suo gesto, i compagni esultano dietro
        braccetto: { need: 1, hug: 1, seats: [] },                                               // un compagno lo prende sotto braccio (index.html, partyOnIce)
        casco: { need: 1, hug: 1, c: [-0.4, 0], far: 0.35, up: 0, seats: [IN(0.4, 0, 'cascocontro'), IN(-0.4, 0, 'cascocontro')] },
        trio: { need: 2, hug: 1, c: [0, 0.3], far: 0.9, up: 0.2, seats: [IN(0, -0.6, 'trio'), IN(-0.55, 0.25, 'trio'), IN(0.55, 0.25, 'pacchecasco')] },
        petto: { need: 1, c: [-0.3, 0], far: 0.75, up: 0, seats: [IN(0.43, 0, 'petto'), IN(-0.43, 0, 'petto')] },
        pacche: { need: 2, c: [0, 0], far: 0.8, up: 0.1, seats: [CAM(0, 0, 'centro'), IN(-0.68, -0.1, 'pacchecasco'), IN(0.68, -0.1, 'pacchecasco')] },
        stecche: { need: 2, c: [0, 0], far: 1.5, up: 0.1, seats: [CAM(0, 0, 'steccasu'), CAM(-0.95, -0.15, 'steccasu'), CAM(0.95, -0.15, 'steccasu')] },
        gruppo: { need: 3, c: [0, 0], far: 1.3, up: 0.35, seats: [CAM(0, 0, 'centro'), IN(-0.74, 0.1, 'stretto'), IN(0.74, 0.1, 'steccaalta'), IN(0, -0.74, 'stretto')] }
    };
    const GESTS = ['pugnosu', 'steccasu', 'bracciaaperte', 'mucchio', 'steccaalta1', 'aperte'];
    const KEY = 'hil_esultanze', seen = { fine: [], gesto: [] };
    try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in seen) if (Array.isArray(o[k])) seen[k] = o[k].slice(-20); } catch (e) { /* si riparte da capo */ }

    function fresh(kind, list, keep) {
        const last = seen[kind].slice(-Math.min(keep, list.length - 1)), pool = list.length > 1 ? list.filter(id => !last.includes(id)) : list;
        const id = pool[Math.floor(Math.random() * pool.length)];
        seen[kind] = seen[kind].concat(id).slice(-20);
        try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* senza memoria fra le partite */ }
        return id;
    }
    function choose({ mates, back, goalie }) {
        if (back || goalie) return fresh('fine', ['solo'], 1);                                                       // di schiena col nome in vista, o il portiere: niente gruppo
        const can = Object.keys(ENDINGS).filter(id => ENDINGS[id].need <= mates), prev = ENDINGS[seen.fine[seen.fine.length - 1]];
        const calm = prev && prev.hug ? can.filter(id => !ENDINGS[id].hug) : can;               // mai due abbracci di fila
        return fresh('fine', calm.length ? calm : can, 4);
    }
    function gests(n) {
        const a = GESTS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return Array.from({ length: n }, (_, i) => a[i % a.length]);
    }
    const seat = (id, slot) => (ENDINGS[id] && ENDINGS[id].seats[slot + 1]) || null;
    window.HIL_GOAL_ENDINGS = { ENDINGS, GESTS, clip, fresh, choose, gests, seat };
})();
