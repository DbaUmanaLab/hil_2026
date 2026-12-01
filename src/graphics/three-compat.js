// Compatibilità con l'aspetto originale (scene tarate su Three.js r128) e modalità a colore lineare.
// Va caricato subito dopo src/vendor/three.min.js e prima di qualsiasi materiale.
//
// Dalla r152 Three.js gestisce lo spazio colore (sRGB -> lineare -> sRGB) e dalla r155 usa
// luci fisiche (intensità senza il fattore PI implicito, attenuazione con legge 1/d^decay).
// Colori, texture e luci del gioco sono stati tarati con il vecchio comportamento.
//
// Due modalità, scelte all'avvio (window.HIL_LINEAR):
//
// A) classica (grafica bassa, media e alta):
//  1. gestione del colore disattivata (colori e texture usati così come sono) e ogni
//     WebGLRenderer usa outputColorSpace = THREE.LinearSRGBColorSpace (vedi index.html);
//
// B) colore lineare (grafica Ultra): l'illuminazione si calcola in spazio lineare come nei motori
//    fisici e solo alla fine si torna in sRGB. Ombre, sfumature, riflessi e luci colorate si
//    sommano correttamente (con la modalità classica le zone in mezz'ombra restano piatte e i
//    riflessi spenti). Serve che:
//  1. la gestione del colore sia attiva (i colori esadecimali del codice sono sRGB e vengono
//     convertiti) e i renderer usino outputColorSpace = THREE.SRGBColorSpace;
//  2. le texture di colore (map, emissiveMap...) siano sRGB: il codice ne crea centinaia senza
//     dirlo, quindi lo fa un controllo prima di ogni disegno (Object3D.onBeforeRender), una volta
//     per texture; le texture di dati (normal, roughness, maschere) restano lineari;
//  3. i colori per vertice dei modelli (pattini, soffitti) passino da sRGB a lineare, una volta;
//  4. la luce d'ambiente e quella emisferica siano attenuate (HIL_LINEAR_TUNE.ambient): in lineare
//     una stessa intensità schiarisce molto di più le zone in ombra e l'immagine diventerebbe piatta;
//  5. gli effetti di luce additivi (aloni dei fari, coni, chiazze di luce sul pavimento) restino
//     maschere di intensità: la loro texture non si converte (in sRGB il gradiente sparirebbe) e il
//     contributo si attenua nello shader (HIL_LINEAR_TUNE.additive), perché una stessa somma in
//     lineare, riportata in sRGB, appare molto più chiara. Vale anche se il codice anima l'opacità.
//    La scelta vale per tutta la sessione: se la grafica cambia mentre si gioca, l'aspetto resta
//    quello di partenza fino al prossimo avvio.
//
// In entrambe le modalità:
//  - le intensità delle luci sono moltiplicate per LEGACY_LIGHT_SCALE (= PI), che è
//    esattamente il fattore che le vecchie versioni applicavano da sole;
//  - le PointLight usano decay = 1 e l'attenuazione lineare della r128,
//    pow(saturate(1 - d / distance), decay), ripristinata qui sotto nello shader: è la portata
//    con cui sono stati disegnati i fari di ogni palazzetto.
(function () {
    // ---------------------------------------------------------------- scelta della modalità
    // solo con la grafica Ultra scelta nelle opzioni (il test della grafica non la sceglie mai).
    // Per le prove: localStorage 'hil_linear' = '1' / '0' forza la modalità.
    // PC: niente telefoni, tablet, TV né app (Android HILApp, iOS WKWebView con i suoi gestori). Serve al test della
    // grafica, che prova l'Ultra solo sui PC; sceglierla a mano dalle opzioni si può ovunque tranne che sulle TV
    const isPC = (() => {
        try {
            const ua = navigator.userAgent || '';
            if (/android|iphone|ipad|ipod|mobile|tablet|silk|kindle|smart-?tv|crkey|tizen|webos|aft[a-z]/i.test(ua)) return false;
            if (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return false;          // iPad che si dichiara Mac
            if (window.HILApp || (window.webkit && window.webkit.messageHandlers)) return false;
            return true;
        } catch (e) { return false; }
    })();
    window.HIL_IS_PC = isPC;
    // TV (app Android TV, Fire TV, Chromecast, televisori smart): scheda video troppo debole per l'Ultra
    const isTV = (() => {
        try {
            if (window.HILApp && typeof window.HILApp.isTv === 'function' && window.HILApp.isTv()) return true;
            return /smart-?tv|crkey|tizen|webos|aft[a-z]|googletv|android tv|bravia|hbbtv|netcast/i.test(navigator.userAgent || '');
        } catch (e) { return false; }
    })();
    window.HIL_ULTRA_OK = !isTV;

    function wantLinear() {
        try {
            const force = localStorage.getItem('hil_linear');
            if (force === '1') return true;
            if (force === '0') return false;
            return !isTV && localStorage.getItem('hil_gfx_mode') === 'ultra';
        } catch (e) {
            return false;
        }
    }
    const linear = wantLinear();
    window.HIL_LINEAR = linear;
    // regolazioni della modalità lineare (per le prove: localStorage 'hil_linear_tune' = JSON)
    const tune = { ambient: 0.75, exposure: 1.1, additive: 0.45 };
    try { Object.assign(tune, JSON.parse(localStorage.getItem('hil_linear_tune') || '{}')); } catch (e) {}
    window.HIL_LINEAR_TUNE = tune;
    // spazio colore d'uscita da dare a ogni WebGLRenderer
    window.HIL_OUTPUT_COLORSPACE = linear ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;

    THREE.ColorManagement.enabled = linear;
    window.LEGACY_LIGHT_SCALE = Math.PI;

    // ---------------------------------------------------------------- attenuazione r128 delle PointLight
    const physical = /float getDistanceAttenuation\([^)]*\) \{[\s\S]*?return distanceFalloff;\n\}/;
    const legacy =
        'float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {\n' +
        '\tif ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {\n' +
        '\t\treturn pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );\n' +
        '\t}\n' +
        '\treturn 1.0;\n' +
        '}';
    let chunk = THREE.ShaderChunk.lights_pars_begin;
    if (physical.test(chunk)) {
        chunk = chunk.replace(physical, legacy);
    } else {
        console.warn('three-compat: getDistanceAttenuation non trovata, attenuazione delle PointLight fisica');
    }

    if (linear) {
        // ------------------------------------------------------------ luce d'ambiente attenuata
        const k = Number(tune.ambient).toFixed(4);
        const amb = 'vec3 irradiance = ambientLightColor;';
        const hemi = 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );';
        if (chunk.includes(amb)) chunk = chunk.replace(amb, `vec3 irradiance = ambientLightColor * ${k};`);
        else console.warn('three-compat: luce ambiente non trovata nello shader');
        if (chunk.includes(hemi)) chunk = chunk.replace(hemi, hemi.replace(';', ` * ${k};`));
        else console.warn('three-compat: luce emisferica non trovata nello shader');

        // ------------------------------------------------------------ texture di colore in sRGB
        const COLOR_SLOTS = ['map', 'emissiveMap', 'specularColorMap', 'sheenColorMap'];
        const fixTexture = t => {
            if (!t || t.colorSpace !== THREE.NoColorSpace || t.isRenderTargetTexture || t.isDataTexture
                || t.isDepthTexture || t.isCompressedTexture || t.userData.hilLinear) return;
            t.userData.hilLinear = true;
            t.colorSpace = THREE.SRGBColorSpace;
            // già caricata sulla GPU (per esempio dalla precompilazione degli shader): WebGL2 la alloca con
            // memoria immutabile nel formato di prima, quindi va liberata e ricreata, non solo ricaricata
            // (altrimenti il caricamento fallisce e la texture resta nera)
            if (t.version > 0) { t.dispose(); t.needsUpdate = true; }
        };
        const addK = Number(tune.additive).toFixed(4);
        const patchAdditive = m => {
            if (m.userData.hilLinearAdd || m.isShaderMaterial) return;
            m.userData.hilLinearAdd = true;
            const prev = m.onBeforeCompile;
            m.onBeforeCompile = function (sh, r) {
                if (prev) prev.call(this, sh, r);
                sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
                    '#include <opaque_fragment>\n\tgl_FragColor.a *= ' + addK + ';');
            };
            const prevKey = m.customProgramCacheKey;
            m.customProgramCacheKey = function () { return prevKey.call(this) + '|hilAdd' + addK; };
            m.needsUpdate = true;
        };
        const fixMaterial = m => {
            if (!m || m.userData.hilLinearOk === m.version) return;
            if (m.blending === THREE.AdditiveBlending) {
                patchAdditive(m);
                m.userData.hilLinearOk = m.version;
                m.userData.hilLinearMap = m.map;
                return;                                   // texture come maschera di intensità: resta lineare
            }
            for (let i = 0; i < COLOR_SLOTS.length; i++) fixTexture(m[COLOR_SLOTS[i]]);
            // la texture può cambiare (maglie, loghi): si ricontrolla se cambia la versione del materiale
            // o lo slot map punta a un'altra texture
            m.userData.hilLinearOk = m.version;
            m.userData.hilLinearMap = m.map;
        };
        // colori per vertice dei modelli: dati in sRGB, lo shader li vuole lineari
        const fixVertexColors = g => {
            const c = g && g.attributes && g.attributes.color;
            if (!c || g.userData.hilLinearColors) return;
            g.userData.hilLinearColors = true;
            const tmp = new THREE.Color();
            for (let i = 0; i < c.count; i++) {
                tmp.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace);   // -> lineare
                c.setXYZ(i, tmp.r, tmp.g, tmp.b);
            }
            c.needsUpdate = true;
        };
        const proto = THREE.Object3D.prototype;
        const prevHook = proto.onBeforeRender;
        proto.onBeforeRender = function (renderer, scene, camera, geometry, material) {
            if (material) {
                if (material.userData.hilLinearOk !== material.version || material.userData.hilLinearMap !== material.map) fixMaterial(material);
                if (material.vertexColors) fixVertexColors(geometry);
            }
            if (prevHook !== proto.onBeforeRender) prevHook.apply(this, arguments);
        };
        // sfondo della scena a texture (cieli delle piste all'aperto)
        window.HIL_LINEAR_FIX_TEXTURE = fixTexture;
    }
    THREE.ShaderChunk.lights_pars_begin = chunk;
})();
