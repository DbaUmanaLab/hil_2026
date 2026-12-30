// =====================================================================
// GIOCATRICE: griglia (sempre: niente visiera per le donne), coda di cavallo del colore dei capelli, pantaloni lunghi fasciati col nastro sugli stinchi.
// Stesso motore, stesse divise e stessi volti (femminili) dei giocatori (src/game/Player3D.js).
// Dati: src/game/Player3DWModel.js, assets/player3dw/ (tools/generate_characters3d.py, voce player_w).
// La usano tutte le giocatrici di movimento: "gender": "F" in src/data/teams.json (HIL_PLAYER3D.modelFor).
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D, DATA = window.HIL_PLAYER3DW_DATA;
    if (!P3 || !DATA) return;
    window.HIL_PLAYER3DW = Object.assign(P3.define(DATA, {
        dir: 'assets/player3dw/', prefix: 'player3dw_', helmets: ['cage'], defaultHelmet: 'cage', rest: P3.rest
    }), { grip: DATA.grip });
})();
