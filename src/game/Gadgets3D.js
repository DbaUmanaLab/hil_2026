// =====================================================================
// GADGET: bandiera e mano di gommapiuma del pubblico, borraccia del portiere, dai modelli di Tripo, nei colori della squadra.
// Dati: src/game/Gadgets3DModel.js, assets/gadgets3d/ (tools/generate_gadgets3d.py).
//
//   const f = HIL_GADGETS3D.create('flag', { primary: '#dc2626', secondary: '#ffffff', logo: 'assets/logos/cittadella.png', lod: 'crowd' });
//   const h = HIL_GADGETS3D.create('hand', { primary: '#dc2626' });      // mano destra infilata: polso all'origine, dito verso -Y
//   const b = HIL_GADGETS3D.create('bottle', { primary, logo });         // borraccia: pugno all'origine, beccuccio verso +Y
//   HIL_GADGETS3D.setLod(f, 'hi'); HIL_GADGETS3D.wind(secondi);          // il telo ondeggia da solo
// La bandiera ha l'asta lungo Y, l'impugnatura all'origine e il telo verso +Z.
// =====================================================================
(function () {
    const DATA = window.HIL_GADGETS3D_DATA;
    if (!DATA || typeof THREE === 'undefined') return;
    const DIR = 'assets/gadgets3d/', managed = () => THREE.ColorManagement.enabled, time = { value: 0 };
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1), full = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    blank.needsUpdate = full.needsUpdate = true;
    const geoCache = {}, texCache = {}, matCache = {};
    function decode(b64, Type) {
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new Type(u8.buffer);
    }
    function tex(path, color) {
        if (!texCache[path]) {
            const t = texCache[path] = new THREE.TextureLoader().load(path);
            t.anisotropy = 4;
            if (color && managed()) t.colorSpace = THREE.SRGBColorSpace;
        }
        return texCache[path];
    }
    function geometry(kind, lod) {
        const key = kind + '|' + lod;
        if (geoCache[key]) return geoCache[key];
        const D = DATA[kind], P = D.lods[lod], g = new THREE.BufferGeometry(), k = D.range / 32767;
        g.setIndex(new THREE.BufferAttribute(decode(P.index, Uint16Array), 1));
        g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(decode(P.pos, Int16Array), v => v * k), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(decode(P.nrm, Int8Array), v => v / 127), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(decode(P.uv, Uint16Array), v => v / 65535), 2));
        g.computeBoundingSphere(); g.boundingSphere.radius *= 1.15;     // margine per l'onda del telo
        g.userData.hilLod = true;
        return (geoCache[key] = g);
    }

    // La texture è quella di Tripo resa neutra (luminanza / 1,6); dove la maschera è bianca prende i colori della squadra.
    // Il logo è proiettato sulle due facce del telo, sempre dritto. Tutti i gadget usano lo stesso programma (hilBox.z = 0: niente
    // onda e un colore solo): compilarne uno in più rallenterebbe il primo avvio.
    function material(kind, o) {
        const a = new THREE.Color(o.primary || '#1d4ed8'), b = new THREE.Color(o.secondary || o.primary || '#1d4ed8'), key = [kind, a.getHexString(), b.getHexString(), o.logo || ''].join('|');
        if (matCache[key]) return matCache[key];
        const m = new THREE.MeshStandardMaterial({ map: tex(DIR + kind + '.jpg', true), roughness: { flag: 0.62, hand: 0.8, bottle: 0.34 }[kind], side: THREE.DoubleSide });
        const gain = managed() ? 1.6 : 1.24, flag = kind === 'flag', D = DATA[kind];
        m.onBeforeCompile = sh => {
            sh.uniforms.hilA = { value: a.clone().multiplyScalar(gain) };
            sh.uniforms.hilB = { value: (flag ? b : a).clone().multiplyScalar(gain) };
            sh.uniforms.hilMask = { value: kind !== 'hand' ? tex(DIR + kind + '_mask.png') : full };
            sh.uniforms.hilLogo = { value: kind !== 'hand' && o.logo ? tex(o.logo, true) : blank };
            sh.uniforms.hilTime = time;
            sh.uniforms.hilBox = { value: flag ? new THREE.Vector4(D.max[2] * 0.53, 0.41, D.max[2], 0.27) : new THREE.Vector4(0, kind === 'bottle' ? -0.09 : 0, 0, kind === 'bottle' ? 0.05 : 1) };   // centro del telo (z, y), larghezza, lato del logo
            sh.vertexShader = 'uniform float hilTime;\nuniform vec4 hilBox;\nvarying vec3 vHilP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vHilP = vec3(position.z, position.y, normal.x);
if (hilBox.z > 0.0) {   // onda che nasce all'asta e cresce verso il bordo libero
    float far = clamp(position.z / hilBox.z, 0.0, 1.0), ph = hilTime * 5.5 + modelMatrix[3].x * 3.1 + modelMatrix[3].z * 1.7;
    transformed.x += sin(ph - far * 6.0 + position.y * 2.5) * 0.055 * far;
    transformed.y += cos(ph * 0.7 - far * 4.0) * 0.012 * far;
}`);
            sh.fragmentShader = 'const float hilGain = ' + gain.toFixed(2) + ';\nuniform vec3 hilA;\nuniform vec3 hilB;\nuniform vec4 hilBox;\nuniform sampler2D hilMask;\nuniform sampler2D hilLogo;\nvarying vec3 vHilP;\n' +
                sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
    float k = texture2D(hilMask, vMapUv).r;
    vec3 fold = diffuseColor.rgb, team = mix(hilB, hilA, smoothstep(-0.003, 0.003, vHilP.y - hilBox.y + (vHilP.x - hilBox.x) * 0.10));
    diffuseColor.rgb = mix(fold, fold * team, k);
    vec2 q = vec2((vHilP.x - hilBox.x) * (vHilP.z > 0.0 ? -1.0 : 1.0), vHilP.y - hilBox.y) / hilBox.w + 0.5;
    if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) { vec4 e = texture2D(hilLogo, q); diffuseColor.rgb = mix(diffuseColor.rgb, e.rgb * min(vec3(1.0), fold * hilGain), e.a * k); }
}`);
        };
        m.customProgramCacheKey = () => 'hilGadget' + gain;
        return (matCache[key] = m);
    }
    function create(kind, o = {}) {
        if (!DATA[kind]) return null;
        const m = new THREE.Mesh(geometry(kind, o.lod || 'crowd'), material(kind, o));
        m.name = 'gadget_' + kind; m.userData.gadget = kind; m.castShadow = m.receiveShadow = !!o.shadow;
        return m;
    }
    function setLod(m, lod) { if (m && DATA[m.userData.gadget].lods[lod]) m.geometry = geometry(m.userData.gadget, lod); }

    window.HIL_GADGETS3D = { create, setLod, wind: t => { time.value = t % 3600; }, kinds: Object.keys(DATA) };
})();
