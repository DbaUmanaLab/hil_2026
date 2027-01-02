// =====================================================================
// ARBITRO MODELLATO: maglia ufficiale della federazione, pantaloni lunghi neri, casco con visiera, mani nude.
// Dati: src/game/Referee3DModel.js, assets/referee3d/ (tools/generate_characters3d.py). Motore: src/game/Player3D.js.
//
// Arbitra (HIL_REFEREE3DW): corpo suo, con la coda di cavallo; dati: src/game/Referee3DWModel.js, assets/referee3dw/
// (voce referee_w dello stesso generatore). head.hair: colore della coda.
//
//   const r = HIL_REFEREE3D.create({ kit: 'referee_italia', head: { face: 'm_cau_a', facial: 'none' } });
//   const b = HIL_REFEREE3D.attach(root, pivots, { kit: HIL_REFEREE3D.kitFor(refereeKit()) });
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D;
    if (!P3 || !window.HIL_REFEREE3D_DATA) return;

    function build(DATA, name) {
    const TAIL = Object.values(DATA.lods.hi).some(p => p.mat === 'hair');

    // mani nel tono del volto; il resto dell'attrezzatura ha i colori della texture
    function gear(o, lib) {
        const face = (o.head && o.head.face) || Object.keys(DATA.tones)[0], tone = DATA.tones[face] || '#c08a70', hair = TAIL ? new THREE.Color((o.head && o.head.hair) || '#2a1d14') : null;
        return lib.cached('gear|' + tone + (hair ? '|' + hair.getHexString() : ''), () => {
            const m = new THREE.MeshStandardMaterial({ map: lib.tex(lib.dir + 'gear.jpg', true), roughness: 0.6, side: THREE.DoubleSide });
            m.onBeforeCompile = sh => {
                sh.uniforms.hilGearMask = { value: lib.tex(lib.dir + 'gear_mask.png') };
                sh.uniforms.hilSkin = { value: new THREE.Color(tone) };
                sh.uniforms.hilGain = { value: THREE.ColorManagement.enabled ? 1.6 : 1.24 };
                sh.fragmentShader = 'uniform sampler2D hilGearMask;\nuniform vec3 hilSkin;\nuniform float hilGain;\n' +
                    sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${TAIL ? '(vHilTint > 5.5 ? hilHair : hilSkin)' : 'hilSkin'} * hilGain, texture2D(hilGearMask, vMapUv).r${TAIL ? ' * (vHilTint > 5.5 || vMapUv.x > 0.75 ? 1.0 : 0.0)' : ''});
if (!gl_FrontFacing) diffuseColor.rgb *= 0.25;`);
                if (!TAIL) return;
                sh.uniforms.hilHair = { value: hair };
                sh.vertexShader = 'attribute float hilTint;\nvarying float vHilTint;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilTint = hilTint;');
                sh.fragmentShader = 'uniform vec3 hilHair;\nvarying float vHilTint;\n' + sh.fragmentShader;
            };
            m.customProgramCacheKey = () => 'hilReferee3DGear' + (TAIL ? 'Tail' : '');
            return m;
        });
    }

    return Object.assign(P3.define(DATA, {
        dir: 'assets/' + name + '/', prefix: name + '_', helmets: ['visor'], defaultHelmet: 'visor', gear,
        rest: { head: 0.68, shoulder: 0.265, elbow: 0.315, knee: 0.30, skate: 0.3325 }
    }), {
        // refereeKit() in index.html: 'italia' | 'spain' | 'france' | 'international'
        kitFor: id => (DATA.kits['referee_' + id] ? 'referee_' + id : 'referee_international')
    });
    }

    window.HIL_REFEREE3D = build(window.HIL_REFEREE3D_DATA, 'referee3d');
    if (window.HIL_REFEREE3DW_DATA) window.HIL_REFEREE3DW = build(window.HIL_REFEREE3DW_DATA, 'referee3dw');
})();
