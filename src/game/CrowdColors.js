// --- src/game/CrowdColors.js ---
// Chi c'è sugli spalti e di che colore è vestito (usato da src/game/People.js per ogni tifoso):
//   pick({ child, female, random })  -> { side: 'home' | 'guest' | null (neutro), wears: porta i colori della squadra,
//                                         top, trim: abito di tutti i giorni per chi non li porta }
// Una parte del pubblico è neutra: famiglie, curiosi, gente del posto. Anche fra i tifosi non tutti hanno la maglia.
(function () {
    // ogni 25 persone, in ordine sparso: così le quote tornano sempre, senza partite in cui il caso colora mezza tribuna
    const GROUP = [['home', true, 6], ['home', false, 5], ['guest', true, 3], ['guest', false, 1], [null, false, 10]];
    let bag = [];
    function next(r) {
        if (!bag.length) for (const [side, wears, n] of GROUP) for (let i = 0; i < n; i++) bag.push({ side, wears });
        return bag.splice(Math.floor(r() * bag.length), 1)[0];
    }
    // tinte vive delle due squadre in campo: chi non ne porta i colori non deve sembrare un tifoso per caso
    function clubHues() {
        const themes = typeof TEAM_DATA !== 'undefined' && TEAM_DATA.rosterThemes, cfg = typeof matchConfig !== 'undefined' && matchConfig;
        return themes && cfg ? [cfg.homeClub, cfg.guestClub].map(id => themes[id] && vivid(themes[id].primary)).filter(h => h != null) : [];
    }
    function vivid(c) { const h = new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace); return h.s > 0.45 && h.l > 0.25 && h.l < 0.75 ? h.h : null; }
    function clashes(c, hues) { const h = vivid(c); return h != null && hues.some(k => { const d = Math.abs(h - k); return Math.min(d, 1 - d) < 0.045; }); }
    // colori comuni dei vestiti, con quanto spesso si vedono: molti scuri e naturali, un po' di tinte vive
    const TOPS = [
        [0x17191f, 11], [0x343a44, 8], [0x6b7280, 8], [0xa3a9b2, 6], [0xe9e9e4, 9], [0x1c2a4a, 10], [0x3f5f8a, 8],       // nero, antracite, grigi, bianco, blu notte, jeans
        [0xc9b393, 5], [0x6d4a30, 4], [0x59623a, 5], [0x1f4d37, 4], [0x6a1f2e, 3],                                         // beige, marrone, oliva, verde bosco, bordeaux
        [0x2f6fc4, 5], [0x8db9dd, 4], [0x2c8f8a, 3], [0x4f9a4a, 2.5], [0xe0b021, 3], [0xd9692b, 2.5], [0xb92d33, 2.5]      // azzurri, petrolio, verde, giallo, arancio, rosso
    ];
    const SOFT = [[0xd98aa6, 7], [0x6f5f8c, 3], [0xb9b0c9, 2.5], [0xe8c7c4, 5], [0xb23a6d, 4]];                             // rosa, viola, lilla, cipria, magenta: più spesso donne e bambini
    const VIVID = [[0xe0b021, 7], [0x2f6fc4, 7], [0x4f9a4a, 6], [0xd9692b, 6], [0xb92d33, 5], [0x2c8f8a, 5]];
    const TRIM = [0xeceef0, 0x20242c, 0x8d95a1, 0x34435c, 0xc9b393];
    function weighted(list, v) { let s = 0; for (const x of list) s += x[1]; v *= s; for (const x of list) if ((v -= x[1]) < 0) return x[0]; return list[0][0]; }
    const WOMEN = TOPS.concat(SOFT), KIDS = TOPS.concat(SOFT, VIVID);
    function pick(o) {
        const r = o && o.random || Math.random, who = next(r), list = o && o.child ? KIDS : o && o.female ? WOMEN : TOPS, hues = clubHues();
        let top = weighted(list, r());
        for (let i = 0; i < 6 && clashes(top, hues); i++) top = weighted(list, r());
        return { side: who.side, wears: who.wears, top, trim: TRIM[Math.floor(r() * TRIM.length)] };
    }
    window.HIL_CROWD_COLORS = { pick, GROUP, TOPS };
})();
