// =====================================================================
// ARBITRO MODELLATO: maglia ufficiale della federazione, pantaloni lunghi neri, casco con visiera, mani nude.
// Dati: src/game/Referee3DModel.js, assets/referee3d/ (tools/generate_characters3d.py). Motore: src/game/Player3D.js.
//
//   const r = HIL_REFEREE3D.create({ kit: 'referee_italia', head: { face: 'm_cau_a', facial: 'none' } });
//   const b = HIL_REFEREE3D.attach(root, pivots, { kit: HIL_REFEREE3D.kitFor(refereeKit()) });
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D, DATA = window.HIL_REFEREE3D_DATA;
    if (!P3 || !DATA) return;

    // mani nel tono del volto; il resto dell'attrezzatura ha i colori della texture
    function gear(o, lib) {
        const face = (o.head && o.head.face) || Object.keys(DATA.tones)[0], tone = DATA.tones[face] || '#c08a70';
        return lib.cached('gear|' + tone, () => {
            const m = new THREE.MeshStandardMaterial({ map: lib.tex(lib.dir + 'gear.jpg', true), roughness: 0.6, side: THREE.DoubleSide });
            m.onBeforeCompile = sh => {
                sh.uniforms.hilGearMask = { value: lib.tex(lib.dir + 'gear_mask.png') };
                sh.uniforms.hilSkin = { value: new THREE.Color(tone) };
                sh.uniforms.hilGain = { value: THREE.ColorManagement.enabled ? 1.6 : 1.24 };
                sh.fragmentShader = 'uniform sampler2D hilGearMask;\nuniform vec3 hilSkin;\nuniform float hilGain;\n' +
                    sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * hilSkin * hilGain, texture2D(hilGearMask, vMapUv).r);
if (!gl_FrontFacing) diffuseColor.rgb *= 0.25;`);
            };
            m.customProgramCacheKey = () => 'hilReferee3DGear';
            return m;
        });
    }

    window.HIL_REFEREE3D = Object.assign(P3.define(DATA, {
        dir: 'assets/referee3d/', prefix: 'referee3d_', helmets: ['visor'], defaultHelmet: 'visor', gear,
        rest: { head: 0.68, shoulder: 0.265, elbow: 0.315, knee: 0.30, skate: 0.3325 }
    }), {
        // refereeKit() in index.html: 'italia' | 'spain' | 'france' | 'international'
        kitFor: id => (DATA.kits['referee_' + id] ? 'referee_' + id : 'referee_international')
    });
})();
