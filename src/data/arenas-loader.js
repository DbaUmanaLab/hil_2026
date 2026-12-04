// --- src/data/arenas-loader.js ---
// Carica src/data/arenas.json (nomi, descrizioni, capienza, fondo, copertura e sirena dei palazzetti) PRIMA dello
// script principale di index.html, che lo applica sopra ad ARENA_CATALOG. Si modifica dall'editor
// (npm run editor → Palazzetti). Lettura sincrona come teams-loader.js; nell'app iOS il JSON arriva già nella
// pagina (window.HIL_ARENAS_DATA). Se il file manca valgono i dati scritti in index.html.
(function () {
    'use strict';
    const URL = 'src/data/arenas.json';
    let data = window.HIL_ARENAS_DATA && window.HIL_ARENAS_DATA.arenas ? window.HIL_ARENAS_DATA : null;
    if (!data) try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', URL, false);
        xhr.send(null);
        if ((xhr.status === 200 || xhr.status === 0) && xhr.responseText) data = JSON.parse(xhr.responseText);
    } catch (e) {
        console.warn('[palazzetti] ' + URL + ' non leggibile, uso i dati di index.html:', e);
    }
    window.HIL_ARENA_DATA = data && data.arenas ? data : { arenas: {} };
})();
