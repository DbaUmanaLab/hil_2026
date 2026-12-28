// =====================================================================
// SECONDO GIOCATORE DI MOVIMENTO: maniche arrotolate sul gomito, avambracci nudi, nastro bianco alle caviglie.
// Stesso motore, stesse divise e stessi volti del primo (src/game/Player3D.js); casco a visiera o a griglia.
// Dati: src/game/Player3D2Model.js, assets/player3d2/ (tools/generate_characters3d.py, voce player_2).
// Si sceglie per giocatore con il campo facoltativo "model": 2 in src/data/teams.json (senza campo: il primo).
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D, DATA = window.HIL_PLAYER3D2_DATA;
    if (!P3 || !DATA) return;
    window.HIL_PLAYER3D2 = Object.assign(P3.define(DATA, {
        dir: 'assets/player3d2/', prefix: 'player3d2_', helmets: P3.helmets, defaultHelmet: P3.defaultHelmet, rest: P3.rest
    }), { grip: DATA.grip });
})();
