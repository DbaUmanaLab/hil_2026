// Post-processing con EffectComposer (three/addons, in src/vendor/three-addons.min.js).
//   HIL_COMPOSER.render(renderer, scene, camera, focusPoint, dt)  grafica Alta: true se ha disegnato il fotogramma
//   HIL_COMPOSER.setSize(renderer)   dopo ogni renderer.setSize / setPixelRatio (ridimensionamento, cambio di grafica)
//   HIL_COMPOSER.bloom(w, h)         l'UnrealBloomPass, usato anche dall'Ultra dentro la sua catena (PostFX.js)
//   HIL_COMPOSER.markLamp(material)  la lampada avrà l'alone; HIL_COMPOSER.compile(...) precompila gli shader giusti
//
// Passaggi: RenderPass -> profondità di campo (solo nei primi piani) -> UnrealBloomPass -> OutputPass.
// La scena resta lineare e HDR fino all'OutputPass, che applica una volta sola tone mapping e spazio colore.
//
// L'alone deve nascere solo dalle lampade: la soglia da sola non basta, perché in HDR la superano anche i riflessi
// sulla pista, le maglie bianche e gli striscioni in piena luce. Le lampade scrivono perciò LAMP_ALPHA nel canale
// alfa del buffer (gli altri materiali opachi 1) e il filtro del bagliore, oltre alla soglia, controlla quello. Chi
// passa davanti a una lampada ne copre anche l'alfa, quindi l'alone sparisce come deve.
(function () {
    'use strict';
    const CFG = { on: true, threshold: 0.92, strength: 0.18, radius: 0.4 };
    const LAMP_ALPHA = 8;
    const stats = { frames: 0, w: 0, h: 0 };
    let composer = null, sceneRT = null, renderPass = null, dofPass = null, ownBloom = null, compileRT = null, failed = false;

    function bloom(w, h) {
        const A = window.THREE_ADDONS;
        const p = new A.UnrealBloomPass(new THREE.Vector2(w, h), CFG.strength, CFG.radius, CFG.threshold);
        const m = p.materialHighPassFilter;
        const line = 'float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );';
        if (!m.fragmentShader.includes(line)) throw new Error('filtro del bagliore di three.js cambiato');
        // i confronti sono falsi con i NaN, che la sfocatura allargherebbe in macchie nere
        m.fragmentShader = m.fragmentShader.replace(line, line + `
            alpha *= smoothstep( ${(LAMP_ALPHA * 0.3).toFixed(1)}, ${(LAMP_ALPHA * 0.6).toFixed(1)}, texel.a );
            texel = vec4( min( texel.rgb, vec3( 30.0 ) ), 1.0 );
            if ( ! ( alpha > 0.0 && v < 6e4 ) ) { gl_FragColor = vec4( 0.0 ); return; }`);
        return p;
    }
    function tune(p) { p.threshold = CFG.threshold; p.strength = CFG.strength; p.radius = CFG.radius; }

    function markLamp(m) {
        if (m.userData.fxLamp || m.transparent) return;       // con la trasparenza l'alfa serve alla fusione
        m.userData.fxLamp = true;
        const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
        m.onBeforeCompile = function (sh, r) {
            if (prev) prev.call(this, sh, r);
            sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
                '#include <opaque_fragment>\n\tgl_FragColor.a = ' + LAMP_ALPHA.toFixed(1) + ';');
        };
        m.customProgramCacheKey = function () { return prevKey.call(this) + '|hilLamp'; };
        m.needsUpdate = true;
    }

    function build(renderer) {
        const A = window.THREE_ADDONS;
        // solo il buffer della scena ha MSAA e profondità; il secondo riceve passaggi a schermo intero
        sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: renderer.getPixelRatio() > 1.5 ? 2 : 4 });
        sceneRT.depthTexture = new THREE.DepthTexture(4, 4);
        sceneRT.depthTexture.type = THREE.UnsignedIntType;
        composer = new A.EffectComposer(renderer, sceneRT);
        composer.renderTarget2.dispose();
        composer.renderTarget2 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
        renderPass = new A.RenderPass(null, null);
        dofPass = {
            enabled: false, needsSwap: true, renderToScreen: false, focus: null, camera: null, setSize() {},
            render(r, writeBuffer, readBuffer) {
                window.HIL_DOF.apply(r, this.camera, this.focus, readBuffer.texture, sceneRT.depthTexture, writeBuffer);
            }
        };
        ownBloom = bloom(4, 4);
        [renderPass, dofPass, ownBloom, new A.OutputPass()].forEach(p => composer.addPass(p));
        setSize(renderer);
    }

    const tmp = new THREE.Vector2();
    function setSize(renderer) {
        if (!composer) return;                                // si crea al primo fotogramma, già della misura giusta
        renderer.getSize(tmp);
        composer._pixelRatio = renderer.getPixelRatio();      // setPixelRatio ricreerebbe i buffer due volte
        composer.setSize(tmp.x, tmp.y);
        renderer.getDrawingBufferSize(tmp);
        stats.w = tmp.x; stats.h = tmp.y;
    }

    function render(renderer, scene, camera, focusPoint, dt) {
        if (failed || !CFG.on || !window.HIL_LINEAR || !window.THREE_ADDONS || !camera) return false;
        const target = renderer.getRenderTarget(), auto = renderer.autoClear;
        try {
            if (!composer) build(renderer);
            renderer.getDrawingBufferSize(tmp);
            if (tmp.x !== stats.w || tmp.y !== stats.h) setSize(renderer);
            // l'OutputPass scambia i buffer: la scena va sempre in quello con MSAA e profondità
            composer.readBuffer = composer.renderTarget1;
            composer.writeBuffer = composer.renderTarget2;
            renderPass.scene = scene; renderPass.camera = camera;
            dofPass.enabled = !!(window.HIL_DOF && window.HIL_DOF.fade(focusPoint, dt) && camera.isPerspectiveCamera);
            dofPass.focus = focusPoint; dofPass.camera = camera;
            tune(ownBloom);
            composer.render(dt || 0.016);
            stats.frames++;
            return true;
        } catch (e) {
            failed = true;
            renderer.setRenderTarget(target); renderer.autoClear = auto;
            console.warn('EffectComposer disattivato:', e);
            return false;
        }
    }

    // Gli shader dei materiali dipendono da dove si disegna (sullo schermo includono il tone mapping): con il
    // post-processing vanno compilati per una render target, altrimenti il primo fotogramma li ricompila tutti.
    function compile(renderer, scene, camera, post, async) {
        const prev = renderer.getRenderTarget();
        if (post && !compileRT) compileRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
        if (post) renderer.setRenderTarget(compileRT);
        try {
            return async && renderer.compileAsync ? renderer.compileAsync(scene, camera) : renderer.compile(scene, camera);
        } finally { if (post) renderer.setRenderTarget(prev); }
    }

    window.HIL_COMPOSER = { render, setSize, bloom, tune, markLamp, compile, CFG, stats, get active() { return !failed && CFG.on && !!window.HIL_LINEAR; }, get composer() { return composer; } };
})();
