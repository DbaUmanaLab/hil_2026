// --- src/graphics/PhotoMode.js ---
// Modalità foto del replay: il fotogramma scelto diventa una foto.
//   HIL_PHOTO.open({ renderer, scene, camera, pathTracing, renderFrame, onClose })
//   HIL_PHOTO.update(dt)    al posto del disegno normale finché è aperta (index.html, animate)
//   HIL_PHOTO.close(), HIL_PHOTO.isOpen()
//
// Con pathTracing (PC con la grafica Ultra, l'unica con il colore lineare che una luce fisica richiede):
// raytracing vero (path tracing) con three-gpu-pathtracer, caricato solo al primo
// uso (src/vendor/pathtracer.min.js, tools/build_pathtracer.mjs). L'immagine si affina campione dopo
// campione: luce, ombre morbide, riflessi e rimbalzi della luce fisicamente corretti. Per prepararla in
// pochi secondi la scena "fisica" tiene solo ciò che sta nell'inquadratura (con margine) e nei dintorni,
// e lascia fuori gli effetti finti della grafica normale (coni e aloni di luce, particelle): la luce vera
// la calcola il path tracer. Luce d'ambiente: un cielo a gradiente (la mappa d'ambiente cubica del gioco
// non è utilizzabile dal path tracer con three r187).
// Senza (telefoni, TV): la foto è il fotogramma come lo si vede (con la grafica in uso).
// Salvataggio: nelle app nella galleria (Android: HILApp.savePhoto, iOS: messageHandlers.hilPhoto),
// nel browser come file PNG scaricato.
// Script classico: usa THREE.
(function () {
    'use strict';

    const LIB_SRC = 'src/vendor/pathtracer.min.js';
    const CFG = {
        targetSamples: 400,       // campioni per una foto pulita
        renderScale: 1,           // risoluzione del raytracing rispetto allo schermo
        // il path tracer non usa la luce ambiente ed emisferica del gioco: il cielo a gradiente fa da riempimento
        envTop: 0xe4e9f0, envBottom: 0x3a3e46, envIntensity: 2.2,
        exposure: 1.5,            // moltiplica l'esposizione del gioco durante la foto
        keepRadius: 14,           // metri: oggetti tenuti anche fuori inquadratura (riflessi e ombre vicine)
        fovMargin: 1.7            // inquadratura allargata per la scelta degli oggetti
    };
    const t = (s, ...a) => (window._t ? window._t(s, ...a) : s.replace(/\{(\d)\}/g, (m, i) => a[i]));

    let S = null;                 // stato della foto aperta
    let libPromise = null;

    function loadLib() {
        if (window.HIL_PATHTRACER_LIB) return Promise.resolve(window.HIL_PATHTRACER_LIB);
        if (!libPromise) {
            libPromise = new Promise((ok, ko) => {
                const s = document.createElement('script');
                s.src = LIB_SRC;
                s.onload = () => (window.HIL_PATHTRACER_LIB ? ok(window.HIL_PATHTRACER_LIB) : ko(new Error('libreria assente')));
                s.onerror = () => { libPromise = null; ko(new Error('caricamento')); };
                document.head.appendChild(s);
            });
        }
        return libPromise;
    }
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

    // ---------------------------------------------------------------- interfaccia
    function buildUI() {
        if (!document.getElementById('photo-ui-style')) {
            const st = document.createElement('style');
            st.id = 'photo-ui-style';
            st.textContent = `
                #photo-ui { position: fixed; inset: 0; z-index: 60; pointer-events: none; display: flex; flex-direction: column; justify-content: space-between;
                    padding: max(12px, env(safe-area-inset-top, 0px)) max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px));
                    font-family: 'Oswald', system-ui, sans-serif; color: #fff; }
                #photo-ui .ph-top { align-self: center; pointer-events: auto; min-width: min(420px, 92vw); background: rgba(10,14,26,.8); border: 1px solid rgba(255,255,255,.14);
                    border-radius: 16px; padding: 10px 16px; text-align: center; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
                #photo-ui .ph-title { font-weight: 700; letter-spacing: .14em; text-transform: uppercase; font-size: 15px; }
                #photo-ui .ph-status { font-size: 14px; letter-spacing: .04em; color: #cbd5e1; margin-top: 2px; }
                #photo-ui .ph-bar { height: 6px; border-radius: 3px; background: rgba(255,255,255,.18); margin-top: 8px; overflow: hidden; }
                #photo-ui .ph-bar i { display: block; height: 100%; width: 0; background: #f6b511; transition: width .2s; }
                #photo-ui .ph-actions { align-self: center; pointer-events: auto; display: flex; gap: 12px; }
                #photo-ui button { height: 52px; min-width: 52px; padding: 0 24px; border-radius: 999px; font: inherit; font-weight: 700; font-size: 15px; letter-spacing: .1em;
                    text-transform: uppercase; border: 1px solid rgba(255,255,255,.2); background: rgba(10,14,26,.8); color: #fff; touch-action: manipulation; cursor: pointer; }
                #photo-ui button.is-main { background: #f6b511; color: #0b1020; border-color: transparent; }
                #photo-ui button:disabled { opacity: .45; cursor: default; }
                #photo-ui.is-clean .ph-top, #photo-ui.is-clean .ph-actions { opacity: 0; }`;
            document.head.appendChild(st);
        }
        const el = document.createElement('div');
        el.id = 'photo-ui';
        el.innerHTML = `
            <div class="ph-top"><div class="ph-title"></div><div class="ph-status"></div><div class="ph-bar"><i></i></div></div>
            <div class="ph-actions">
                <button type="button" data-ph="close"></button>
                <button type="button" data-ph="save" class="is-main"></button>
            </div>`;
        el.querySelector('[data-ph="close"]').textContent = t('Chiudi');
        el.querySelector('[data-ph="save"]').textContent = t('Salva foto');
        el.querySelector('[data-ph="close"]').addEventListener('click', close);
        el.querySelector('[data-ph="save"]').addEventListener('click', save);
        document.body.appendChild(el);
        return el;
    }
    function setStatus(text, progress) {
        if (!S || !S.ui) return;
        S.ui.querySelector('.ph-status').textContent = text;
        const bar = S.ui.querySelector('.ph-bar');
        bar.style.visibility = progress == null ? 'hidden' : 'visible';
        if (progress != null) bar.firstElementChild.style.width = Math.round(progress * 100) + '%';
    }

    // ---------------------------------------------------------------- scena per il path tracer
    // oggetti da lasciare fuori: effetti finti (additivi, quasi trasparenti, sprite, particelle) e quanto
    // non si vede (fuori dall'inquadratura allargata e lontano dalla camera)
    function hideForPathTracing(scene, camera) {
        const cam = camera.clone();
        cam.fov = Math.min(160, camera.fov * CFG.fovMargin);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        const sphere = new THREE.Sphere(), camPos = camera.getWorldPosition(new THREE.Vector3());
        const hidden = [];
        scene.updateMatrixWorld(true);
        scene.traverse(o => {
            if (!o.visible || o === scene) return;
            let hide = false;
            if (o.isSprite || o.isPoints || o.isLine) hide = true;
            else if (o.isMesh) {
                const ms = Array.isArray(o.material) ? o.material : [o.material];
                if (ms.every(m => !m || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.12) || m.visible === false)) hide = true;
                else if (o.geometry) {
                    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
                    sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
                    if (!frustum.intersectsSphere(sphere) && sphere.center.distanceTo(camPos) - sphere.radius > CFG.keepRadius) hide = true;
                }
            }
            if (hide) { o.visible = false; hidden.push(o); }
        });
        return hidden;
    }

    async function preparePathTracing() {
        const { renderer, scene, camera } = S;
        setStatus(t('Preparazione della scena…'), null);
        await nextFrame();                               // la scritta compare prima del lavoro pesante
        const L = await loadLib();
        if (!S) return;
        await nextFrame();
        const t0 = performance.now();
        // ambiente e sfondo per il path tracer, ripristinati alla chiusura
        // la luce del path tracer è fisica: l'uscita va in sRGB anche con la grafica classica (che disegna in
        // lineare senza conversione); con Ultra è già così. Tutto torna com'era alla chiusura.
        S.saved = { env: scene.environment, bg: scene.background, envI: scene.environmentIntensity, out: renderer.outputColorSpace, exp: renderer.toneMappingExposure };
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMappingExposure = S.saved.exp * CFG.exposure;
        const env = new L.GradientEquirectTexture();
        env.topColor.set(CFG.envTop);
        env.bottomColor.set(CFG.envBottom);
        env.update();
        S.envTex = env;
        scene.environment = env;
        scene.environmentIntensity = CFG.envIntensity;
        if (scene.background && !scene.background.isColor) scene.background = new THREE.Color(0x0b0f18);
        const hidden = hideForPathTracing(scene, camera);
        const pt = new L.WebGLPathTracer(renderer);
        pt.renderScale = CFG.renderScale;
        pt.tiles.set(2, 2);                              // a pezzi: lo schermo resta reattivo anche sulle GPU medie
        pt.minSamples = 1;
        pt.renderDelay = 0;
        pt.fadeDuration = 0;
        pt.dynamicLowRes = false;
        pt.rasterizeScene = false;
        pt.textureSize.set(1024, 1024);
        try {
            pt.setScene(scene, camera);
        } finally {
            hidden.forEach(o => { o.visible = true; });  // la scena del gioco torna com'era
        }
        S.pt = pt;
        S.prepMs = performance.now() - t0;
    }

    // ---------------------------------------------------------------- apertura e ciclo
    function open(opts) {
        if (S) return;
        S = Object.assign({ ui: null, pt: null, saved: null, envTex: null, saving: false }, opts);
        S.ui = buildUI();
        S.ui.querySelector('.ph-title').textContent = opts.pathTracing ? t('Foto in raytracing') : t('Foto');
        if (opts.pathTracing) {
            S.ui.querySelector('[data-ph="save"]').disabled = true;
            preparePathTracing().then(() => {
                if (!S) return;
                S.ui.querySelector('[data-ph="save"]').disabled = false;
            }).catch(e => {
                console.warn('Foto in raytracing non disponibile:', e);
                if (!S) return;
                restoreScene();
                S.pathTracing = false;
                S.ui.querySelector('.ph-title').textContent = t('Foto');
                S.ui.querySelector('[data-ph="save"]').disabled = false;
                setStatus(t('Raytracing non disponibile su questo dispositivo: foto con la grafica in uso.'), null);
            });
        } else {
            setStatus(opts.hint || t('Pronta: scegli Salva foto.'), null);
        }
    }

    function update() {
        if (!S) return;
        if (S.pt) {
            const pt = S.pt;
            pt.pausePathTracing = pt.samples >= CFG.targetSamples;
            pt.renderSample();
            if (!S.saving) {
                const n = Math.floor(pt.samples);
                setStatus(n >= CFG.targetSamples ? t('Pronta: {0} campioni.', n) : t('Raytracing: {0} di {1} campioni (la foto si affina)', n, CFG.targetSamples),
                    Math.min(1, n / CFG.targetSamples));
            }
        } else if (!S.pathTracing && S.renderFrame) {
            S.renderFrame();
        }
    }

    // ---------------------------------------------------------------- salvataggio
    function fileName() {
        const d = new Date(), p = n => String(n).padStart(2, '0');
        return `HIL2026_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    }
    function save() {
        if (!S || S.saving) return;
        // il canvas va letto subito dopo averci disegnato (niente preserveDrawingBuffer)
        if (S.pt) S.pt.renderSample(); else if (S.renderFrame) S.renderFrame();
        let url;
        try { url = S.renderer.domElement.toDataURL('image/png'); } catch (e) { setStatus(t('Impossibile salvare la foto.'), null); return; }
        const b64 = url.slice(url.indexOf(',') + 1);
        const name = fileName();
        const ios = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hilPhoto;
        if (window.HILApp && typeof window.HILApp.savePhoto === 'function') {
            S.saving = true;
            setStatus(t('Salvataggio…'), null);
            window.HILApp.savePhoto(b64, name);
        } else if (ios) {
            S.saving = true;
            setStatus(t('Salvataggio…'), null);
            ios.postMessage({ data: b64 });
        } else {
            const a = document.createElement('a');
            a.href = url;
            a.download = name + '.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setStatus(t('Foto salvata: {0}', name + '.png'), null);
        }
    }
    function onNativeSaved(ok) {
        if (!S) return;
        S.saving = false;
        setStatus(ok ? t('Foto salvata nella galleria.') : t('Impossibile salvare la foto.'), null);
    }

    // ---------------------------------------------------------------- chiusura
    function restoreScene() {
        if (!S) return;
        if (S.pt) { try { S.pt.dispose(); } catch (e) {} S.pt = null; }
        if (S.saved) {
            S.scene.environment = S.saved.env;
            S.scene.background = S.saved.bg;
            S.scene.environmentIntensity = S.saved.envI;
            if (S.saved.out) S.renderer.outputColorSpace = S.saved.out;
            if (S.saved.exp != null) S.renderer.toneMappingExposure = S.saved.exp;
            S.saved = null;
        }
        if (S.envTex) { S.envTex.dispose(); S.envTex = null; }
    }
    function close() {
        if (!S) return;
        restoreScene();
        if (S.ui) S.ui.remove();
        const cb = S.onClose;
        S = null;
        if (cb) cb();
    }

    window.HIL_PHOTO = { open, update, close, isOpen: () => !!S, onNativeSaved, CFG };
})();
