// Luce serale dei palazzetti al coperto con la grafica Alta e Ultra (colore lineare):
//  - niente luce d'ambiente uniforme, che appiattisce: il riempimento viene dall'emisferica (fredda dall'alto,
//    rimbalzo caldo di legno e terra dal basso) e dai riflessi del palazzetto (scene.environment);
//  - una luce principale dall'alto un po' inclinata, con le ombre: dà volume ai giocatori;
//  - due file di faretti caldi lungo la volta: chiazze di luce sulla pista e riflessi sulle piastrelle.
// Di giorno, all'aperto e nelle grafiche Media e Bassa resta l'illuminazione di index.html (applyTimeOfDay).
//   HIL_VAULT.apply({ scene, main, hemi, ambient, ceiling, preset, night, outdoor }) -> true se è attiva
(function () {
    'use strict';
    // intensità in unità di three.js; per le prove si cambiano dal vivo: HIL_VAULT.CFG, poi applyTimeOfDay()
    const CFG = {
        hemi: 0.6, sky: 0xdceeff, ground: 0x887766,
        main: 1.4, mainColor: 0xfffaf2, mainPos: [-13, 40, 15],           // ~26° dalla verticale
        spot: 3.4, spotColor: 0xfff0d8, height: 11.5, x: 8.2, z: [-29, -14.5, 0, 14.5, 29], angle: 0.58, penumbra: 0.95,
        // riflesso dei faretti sul pavimento [fuori dal cono, totale]: in Ultra più basso, perché il bagliore lo amplifica
        shine: [0.32, 1], shineUltra: [0.25, 0.4]
    };
    let spots = [], active = false;
    function build(scene) {
        CFG.z.forEach(z => [-1, 1].forEach(side => {
            // puntati un filo verso il centro, come i faretti fissati agli archi
            const l = new THREE.SpotLight(CFG.spotColor, 0, 0, CFG.angle, CFG.penumbra, 0);
            l.name = 'vault_spot';
            l.position.set(side * CFG.x * 1.15, CFG.height, z);
            l.target.position.set(side * CFG.x * 0.92, 0, z);
            scene.add(l, l.target);
            l.target.updateMatrixWorld();
            spots.push(l);
        }));
    }
    function apply(o) {
        active = !!(window.HIL_LINEAR && o.preset.id === 'high' && o.night && !o.outdoor);
        if (active && !spots.length) build(o.scene);
        const T = window.HIL_LINEAR_TUNE || { ambient: 1, direct: 1 };
        spots.forEach(l => {
            l.visible = active;
            l.intensity = CFG.spot / T.direct;                              // three-compat attenua le luci: qui si compensa,
            l.color.setHex(CFG.spotColor);                                  // così i valori di CFG sono quelli veri
            l.angle = CFG.angle; l.penumbra = CFG.penumbra;
        });
        const box = window.HIL_POSTFX && window.HIL_POSTFX._box;
        if (box) box.hilLampShine.value.fromArray(active && o.preset.ultra ? CFG.shineUltra : CFG.shine);
        if (!active) return false;
        o.ambient.intensity = 0;
        o.hemi.color.setHex(CFG.sky); o.hemi.groundColor.setHex(CFG.ground);
        o.hemi.intensity = CFG.hemi / T.ambient;
        o.main.color.setHex(CFG.mainColor);
        o.main.intensity = CFG.main / T.direct;
        o.main.position.fromArray(CFG.mainPos);
        o.ceiling.forEach(p => { p.visible = false; });
        return true;
    }
    window.HIL_VAULT = { apply, CFG, get active() { return active; }, get spots() { return spots; } };
})();
