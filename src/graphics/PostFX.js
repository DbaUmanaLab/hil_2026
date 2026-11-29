// --- src/graphics/PostFX.js ---
// Post-processing della grafica alta: luci più realistiche senza una seconda passata della scena.
//   HIL_POSTFX.render(renderer, scene, camera, focusPoint, dt)  -> true se ha disegnato il fotogramma
//   HIL_POSTFX.captureEnvironment(renderer, scene, opts)        -> riflessi presi dal palazzetto vero
//
// La scena viene disegnata una volta sola in una render target HDR (half float, MSAA 4x) con la
// profondità. Da lì, a metà risoluzione:
//  - occlusione ambientale (AO) stile SAO/GTAO dalla sola profondità: posizioni e normali ricostruite
//    in spazio vista, campioni a spirale in un raggio fisso in metri, sfocatura che rispetta i bordi.
//    Scurisce i contatti (pattini sul pavimento, giocatori fra loro, balaustre, gradinate, panchine);
//  - bagliore (bloom) delle parti molto luminose (fari, tabellone, riflessi sul pavimento): soglia
//    morbida e catena di riduzioni/ingrandimenti (dual Kawase) fino a 1/16, sommata all'indietro.
// Il passaggio finale a schermo compone colore, AO, bagliore e la profondità di campo dei primi piani
// (la stessa di src/graphics/DepthOfField.js, che resta come riserva), poi tone mapping e spazio colore.
// Se qualcosa non va (WebGL senza half float, errori di shader) si disattiva e il gioco torna al
// disegno diretto.
// Script classico: usa THREE (src/vendor/three.min.js).
(function () {
    'use strict';

    // regolazioni (tarate sui palazzetti del gioco)
    const CFG = {
        aoRadius: 0.6,           // metri
        aoIntensity: 2.2,
        aoOn: 1, bloomOn: 1,
        aoBias: 0.2,             // coseno minimo: sotto, le superfici viste di taglio si auto-occludono (righe)
        aoSamples: 12,
        bloomThreshold: 1.35,    // luminanza dopo l'esposizione (1 = bianco pieno): solo fari, tabellone, riflessi
        bloomKnee: 0.4,
        bloomStrength: 0.22,
        dofStrength: 1.4,
        // la mappa d'ambiente del palazzetto vero (pareti chiare, fari) illumina molto più della vecchia cupola
        // scura: senza attenuarla l'immagine diventa piatta e velata
        envIntensity: 0.55
    };

    let failed = false;
    let rt = null, aoRT = null, aoBlurRT = null, bloomRT = [];
    let mats = null, quad = null, passScene = null, passCam = null;
    const size = { x: 0, y: 0 };
    const tmpV = new THREE.Vector3(), tmpDir = new THREE.Vector3();
    let dofAmount = 0;
    const stats = { frames: 0 };

    const VERT = `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    // ---------------------------------------------------------------- occlusione ambientale
    const AO_FRAG = `
        #include <packing>
        uniform sampler2D tDepth;
        uniform float cameraNear, cameraFar, radius, intensity, bias;
        uniform mat4 proj, invProj;
        uniform vec2 texel;          // del buffer di profondità (piena risoluzione)
        varying vec2 vUv;
        // l'AO è a metà risoluzione: il centro di un suo pixel cade sull'angolo fra 4 texel di profondità e,
        // con il campionamento nearest, l'arrotondamento sceglierebbe texel diversi riga per riga (righe e
        // reticoli). Tutte le letture vanno al centro di un texel.
        vec2 snapUv(vec2 uv) { return (floor(uv / texel) + 0.5) * texel; }
        float depthAt(vec2 uv) { return texture2D(tDepth, uv).x; }
        vec3 viewPos(vec2 uv, float d) {
            float vz = perspectiveDepthToViewZ(d, cameraNear, cameraFar);
            float clipW = proj[2][3] * vz + proj[3][3];
            vec4 clip = vec4((vec3(uv, d) - 0.5) * 2.0, 1.0) * clipW;
            return (invProj * clip).xyz;
        }
        // normale dalla profondità: per ogni asse il vicino più coerente (niente aloni sui bordi)
        vec3 viewNormal(vec2 uv, vec3 p) {
            vec3 l = viewPos(uv - vec2(texel.x, 0.0), depthAt(uv - vec2(texel.x, 0.0)));
            vec3 r = viewPos(uv + vec2(texel.x, 0.0), depthAt(uv + vec2(texel.x, 0.0)));
            vec3 b = viewPos(uv - vec2(0.0, texel.y), depthAt(uv - vec2(0.0, texel.y)));
            vec3 t = viewPos(uv + vec2(0.0, texel.y), depthAt(uv + vec2(0.0, texel.y)));
            vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l;
            vec3 dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b;
            return normalize(cross(dx, dy));
        }
        // rotazione dei campioni a matrice Bayer 4x4: ha lo stesso periodo della sfocatura 4x4 che segue,
        // quindi il rumore si annulla senza lasciare righe o reticoli
        float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
        float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
        void main() {
            vec2 uv0 = snapUv(vUv);
            float d = depthAt(uv0);
            if (d >= 0.9999) { gl_FragColor = vec4(1.0); return; }
            vec3 p = viewPos(uv0, d);
            vec3 n = viewNormal(uv0, p);
            // raggio in coordinate schermo (uv), limitato per i primi piani
            float rs = min(radius * proj[1][1] / max(-p.z, 0.1) * 0.5, 0.12);
            float rot = (bayer4(gl_FragCoord.xy) + 0.03125) * 6.2831853;
            float occ = 0.0;
            const int N = ${CFG.aoSamples};
            for (int i = 0; i < N; i++) {
                float fi = (float(i) + 0.5) / float(N);
                float a = rot + float(i) * 2.39996323;
                vec2 suv = snapUv(uv0 + vec2(cos(a), sin(a) * texel.x / texel.y) * rs * sqrt(fi));
                float sd = depthAt(suv);
                vec3 s = viewPos(suv, sd);
                vec3 v = s - p;
                float vv = dot(v, v);
                // campioni troppo vicini: la differenza è solo imprecisione della profondità (cresce con la distanza)
                float minD = 0.004 * -p.z + 0.01;
                if (vv < minD * minD) continue;
                float vn = dot(v, n) * inversesqrt(vv);
                occ += max(0.0, vn - bias) / (1.0 - bias) * max(0.0, 1.0 - vv / (radius * radius));
            }
            float ao = clamp(1.0 - intensity * occ / float(N) * 2.0, 0.0, 1.0);
            gl_FragColor = vec4(ao, ao, ao, 1.0);
        }`;

    // sfocatura 4x4 pesata sulla profondità (rispetta i contorni)
    const AO_BLUR_FRAG = `
        #include <packing>
        uniform sampler2D tAO, tDepth;
        uniform float cameraNear, cameraFar;
        uniform vec2 texel;          // dell'AO (metà risoluzione)
        varying vec2 vUv;
        float lz(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        void main() {
            float z0 = lz(vUv);
            float acc = 0.0, w = 0.0;
            for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
                vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * texel;
                float wz = 1.0 / (1e-3 + abs(lz(uv) - z0) / max(z0, 0.1) * 40.0);
                acc += texture2D(tAO, uv).r * wz;
                w += wz;
            }
            float ao = acc / max(w, 1e-4);
            gl_FragColor = vec4(ao, ao, ao, 1.0);
        }`;

    // ---------------------------------------------------------------- bagliore
    const BRIGHT_FRAG = `
        uniform sampler2D tColor;
        uniform float threshold, knee, exposure;
        uniform vec2 texel;
        varying vec2 vUv;
        vec3 pick(vec2 uv) {
            vec3 c = texture2D(tColor, uv).rgb * exposure;
            float l = max(c.r, max(c.g, c.b));
            float s = clamp(l - threshold + knee, 0.0, 2.0 * knee);
            s = s * s / (4.0 * knee + 1e-4);
            return c * max(s, l - threshold) / max(l, 1e-4);
        }
        void main() {
            // 4 campioni: la riduzione a metà non sfarfalla sui punti luce piccoli
            vec3 c = pick(vUv + texel * vec2(-0.5, -0.5)) + pick(vUv + texel * vec2(0.5, -0.5))
                   + pick(vUv + texel * vec2(-0.5, 0.5)) + pick(vUv + texel * vec2(0.5, 0.5));
            gl_FragColor = vec4(min(c * 0.25, vec3(30.0)), 1.0);
        }`;
    const DOWN_FRAG = `
        uniform sampler2D tSrc;
        uniform vec2 texel;          // della sorgente
        varying vec2 vUv;
        void main() {
            vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
            c += texture2D(tSrc, vUv + texel * vec2(-1.0, -1.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(1.0, -1.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(-1.0, 1.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(1.0, 1.0)).rgb;
            gl_FragColor = vec4(c / 8.0, 1.0);
        }`;
    const UP_FRAG = `
        uniform sampler2D tSrc;
        uniform vec2 texel;          // della sorgente
        varying vec2 vUv;
        void main() {
            vec3 c = vec3(0.0);
            c += texture2D(tSrc, vUv + texel * vec2(-2.0, 0.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(2.0, 0.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(0.0, -2.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(0.0, 2.0)).rgb;
            c += texture2D(tSrc, vUv + texel * vec2(-1.0, -1.0)).rgb * 2.0;
            c += texture2D(tSrc, vUv + texel * vec2(1.0, -1.0)).rgb * 2.0;
            c += texture2D(tSrc, vUv + texel * vec2(-1.0, 1.0)).rgb * 2.0;
            c += texture2D(tSrc, vUv + texel * vec2(1.0, 1.0)).rgb * 2.0;
            gl_FragColor = vec4(c / 12.0, 1.0);
        }`;

    // ---------------------------------------------------------------- composizione finale
    const COMPOSITE_FRAG = `
        #include <packing>
        uniform sampler2D tColor, tDepth, tAO, tBloom;
        uniform float cameraNear, cameraFar, focusDist, dofStrength, maxR, dofAmount, bloomStrength, aoOn;
        uniform vec2 texel;
        varying vec2 vUv;
        float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        float coc(float z) { return clamp(abs(z - focusDist) / max(z, 0.05) * dofStrength, 0.0, 1.0) * dofAmount; }
        void main() {
            vec3 col = texture2D(tColor, vUv).rgb;
            if (dofAmount > 0.001) {
                // profondità di campo (come DepthOfField.js): disco di campioni pesati
                float cc = coc(viewZ(vUv));
                if (cc > 0.02) {
                    vec3 acc = col;
                    float wsum = 1.0;
                    for (int i = 1; i < 36; i++) {
                        float fi = float(i);
                        float r = sqrt(fi / 36.0);
                        float a = fi * 2.39996323;
                        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * maxR * texel;
                        float sc = coc(viewZ(uv));
                        float w = clamp((min(sc, cc) - r) * 6.0 + 1.0, 0.0, 1.0);
                        acc += texture2D(tColor, uv).rgb * w;
                        wsum += w;
                    }
                    col = acc / wsum;
                }
            }
            float ao = mix(1.0, texture2D(tAO, vUv).r, aoOn);
            if (aoOn > 1.5) { gl_FragColor = vec4(vec3(texture2D(tAO, vUv).r), 1.0); return; }   // debug: solo l'AO
            col = col * ao + texture2D(tBloom, vUv).rgb * bloomStrength;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`;

    function shader(frag, uniforms) {
        return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
    }
    function target(w, h, half) {
        return new THREE.WebGLRenderTarget(w, h, {
            type: half ? THREE.HalfFloatType : THREE.UnsignedByteType,
            depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
        });
    }

    function ensure(renderer) {
        renderer.getDrawingBufferSize(tmpV);
        const w = Math.max(2, Math.floor(tmpV.x)), h = Math.max(2, Math.floor(tmpV.y));
        if (!rt) {
            rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
            rt.depthTexture = new THREE.DepthTexture(w, h);
            // profondità float a 32 bit: con 24 bit (o 16 su certi driver) le superfici lontane viste di taglio
            // (pavimento, balaustre, pareti) mostrano i gradini della quantizzazione come righe nell'AO
            rt.depthTexture.type = THREE.FloatType;
            const v2 = () => ({ value: new THREE.Vector2() });
            mats = {
                ao: shader(AO_FRAG, {
                    tDepth: { value: rt.depthTexture }, cameraNear: { value: 0.1 }, cameraFar: { value: 1000 },
                    radius: { value: CFG.aoRadius }, intensity: { value: CFG.aoIntensity }, bias: { value: CFG.aoBias },
                    proj: { value: new THREE.Matrix4() }, invProj: { value: new THREE.Matrix4() }, texel: v2()
                }),
                aoBlur: shader(AO_BLUR_FRAG, {
                    tAO: { value: null }, tDepth: { value: rt.depthTexture }, cameraNear: { value: 0.1 }, cameraFar: { value: 1000 }, texel: v2()
                }),
                bright: shader(BRIGHT_FRAG, { tColor: { value: rt.texture }, threshold: { value: CFG.bloomThreshold }, knee: { value: CFG.bloomKnee }, exposure: { value: 1 }, texel: v2() }),
                down: shader(DOWN_FRAG, { tSrc: { value: null }, texel: v2() }),
                up: shader(UP_FRAG, { tSrc: { value: null }, texel: v2() }),
                composite: shader(COMPOSITE_FRAG, {
                    tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, tAO: { value: null }, tBloom: { value: null },
                    cameraNear: { value: 0.1 }, cameraFar: { value: 1000 }, focusDist: { value: 3 }, dofStrength: { value: CFG.dofStrength },
                    maxR: { value: 6 }, dofAmount: { value: 0 }, bloomStrength: { value: CFG.bloomStrength }, aoOn: { value: 1 }, texel: v2()
                })
            };
            // l'ingrandimento del bagliore si somma al livello sotto
            mats.up.blending = THREE.CustomBlending;
            mats.up.blendEquation = THREE.AddEquation;
            mats.up.blendSrc = THREE.OneFactor;
            mats.up.blendDst = THREE.OneFactor;
            mats.up.transparent = true;
            mats.composite.toneMapped = true;
            quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.composite);
            quad.frustumCulled = false;
            passScene = new THREE.Scene();
            passScene.add(quad);
            passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        }
        if (size.x !== w || size.y !== h) {
            size.x = w; size.y = h;
            rt.setSize(w, h);
            const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
            [aoRT, aoBlurRT].forEach(t => t && t.dispose());
            aoRT = target(hw, hh, false);
            aoBlurRT = target(hw, hh, false);
            bloomRT.forEach(t => t.dispose());
            bloomRT = [1, 2, 3, 4].map(k => target(Math.max(1, w >> k), Math.max(1, h >> k), true));
            mats.ao.uniforms.texel.value.set(1 / w, 1 / h);
            mats.aoBlur.uniforms.texel.value.set(1 / hw, 1 / hh);
            mats.bright.uniforms.texel.value.set(1 / w, 1 / h);
            mats.composite.uniforms.texel.value.set(1 / w, 1 / h);
            // sfocatura massima della profondità di campo: circa lo 0,6% dell'altezza
            mats.composite.uniforms.maxR.value = Math.max(3, h * 0.0062);
        }
    }

    function pass(renderer, mat, out) {
        quad.material = mat;
        renderer.setRenderTarget(out);
        renderer.render(passScene, passCam);
    }

    // focusPoint: Vector3 da tenere a fuoco (primi piani) oppure null
    function render(renderer, scene, camera, focusPoint, dt) {
        dofAmount = focusPoint ? Math.min(1, dofAmount + (dt || 0.016) * 4) : 0;
        if (failed || !camera || !camera.isPerspectiveCamera) return false;
        try {
            ensure(renderer);
            const prev = renderer.getRenderTarget();
            const prevAuto = renderer.autoClear;
            renderer.setRenderTarget(rt);
            renderer.render(scene, camera);

            const near = camera.near, far = camera.far;
            // occlusione ambientale (metà risoluzione) e sfocatura sui bordi
            const ao = mats.ao.uniforms;
            ao.cameraNear.value = near; ao.cameraFar.value = far;
            ao.proj.value.copy(camera.projectionMatrix);
            ao.invProj.value.copy(camera.projectionMatrixInverse);
            pass(renderer, mats.ao, aoRT);
            const ab = mats.aoBlur.uniforms;
            ab.tAO.value = aoRT.texture; ab.cameraNear.value = near; ab.cameraFar.value = far;
            pass(renderer, mats.aoBlur, aoBlurRT);

            // bagliore: soglia a metà, giù fino a 1/16, poi su sommando ogni livello. Il bagliore torna nel
            // colore prima dell'esposizione: si divide qui per non contarla due volte
            const ex = renderer.toneMappingExposure || 1;
            mats.bright.uniforms.exposure.value = ex;
            mats.bright.uniforms.threshold.value = CFG.bloomThreshold;
            mats.composite.uniforms.bloomStrength.value = CFG.bloomStrength / ex;
            pass(renderer, mats.bright, bloomRT[0]);
            for (let i = 1; i < bloomRT.length; i++) {
                const src = bloomRT[i - 1];
                mats.down.uniforms.tSrc.value = src.texture;
                mats.down.uniforms.texel.value.set(1 / src.width, 1 / src.height);
                pass(renderer, mats.down, bloomRT[i]);
            }
            renderer.autoClear = false;
            for (let i = bloomRT.length - 1; i > 0; i--) {
                const src = bloomRT[i];
                mats.up.uniforms.tSrc.value = src.texture;
                mats.up.uniforms.texel.value.set(1 / src.width, 1 / src.height);
                pass(renderer, mats.up, bloomRT[i - 1]);
            }
            renderer.autoClear = prevAuto;

            // composizione a schermo
            const c = mats.composite.uniforms;
            c.tAO.value = aoBlurRT.texture;
            c.tBloom.value = bloomRT[0].texture;
            c.cameraNear.value = near; c.cameraFar.value = far;
            c.dofAmount.value = dofAmount;
            c.aoOn.value = CFG.aoOn;
            if (!CFG.bloomOn) c.bloomStrength.value = 0;
            if (focusPoint) {
                camera.getWorldDirection(tmpDir);
                c.focusDist.value = Math.max(0.3, tmpV.copy(focusPoint).sub(camera.position).dot(tmpDir));
            }
            quad.material = mats.composite;
            renderer.setRenderTarget(prev);
            renderer.render(passScene, passCam);
            stats.frames++;
            return true;
        } catch (e) {
            failed = true;
            try { renderer.setRenderTarget(null); renderer.autoClear = true; } catch (e2) {}
            console.warn('Post-processing disattivato:', e);
            return false;
        }
    }

    // ---------------------------------------------------------------- riflessi del palazzetto
    // Fotografa a 360° il palazzetto vero (senza giocatori, arbitri e disco) da opts.position e ne fa la
    // mappa d'ambiente filtrata (PMREM) per i materiali PBR. Restituisce la render target (usare .texture;
    // la precedente va liberata da chi chiama con .dispose()) oppure null.
    let cubeRT = null;
    function captureEnvironment(renderer, scene, opts = {}) {
        try {
            const res = opts.size || 256;
            if (!cubeRT || cubeRT.width !== res) {
                if (cubeRT) cubeRT.dispose();
                cubeRT = new THREE.WebGLCubeRenderTarget(res, { type: THREE.HalfFloatType, generateMipmaps: false });
            }
            const cam = new THREE.CubeCamera(0.3, 400, cubeRT);
            cam.position.copy(opts.position || new THREE.Vector3(0, 2.2, 0));
            scene.add(cam);
            const hidden = [];
            (opts.hide || []).forEach(o => { if (o && o.visible) { o.visible = false; hidden.push(o); } });
            const prevEnv = scene.environment;
            scene.environment = null;            // niente riflessi dei riflessi
            const prevShadow = renderer.shadowMap.autoUpdate;
            renderer.shadowMap.autoUpdate = false;
            cam.update(renderer, scene);
            renderer.shadowMap.autoUpdate = prevShadow;
            scene.environment = prevEnv;
            hidden.forEach(o => { o.visible = true; });
            scene.remove(cam);
            const pmrem = new THREE.PMREMGenerator(renderer);
            const out = pmrem.fromCubemap(cubeRT.texture);
            pmrem.dispose();
            return out;
        } catch (e) {
            console.warn('Riflessi del palazzetto non disponibili:', e);
            return null;
        }
    }

    // Vetri e plexiglas (materiali molto trasparenti) non scrivono la profondità: l'occlusione ambientale e la
    // profondità di campo leggono così ciò che sta dietro, non la lastra (che darebbe righe e aloni). Una volta
    // per materiale; l'ordinamento dei trasparenti resta quello di three (dal più lontano).
    function prepareTransparent(scene) {
        scene.traverse(o => {
            if (!o.isMesh || !o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                if (!m.transparent || m.userData.fxDepthFix || m.opacity > 0.6 || m.alphaTest > 0) return;
                m.userData.fxDepthFix = true;
                m.depthWrite = false;
            });
        });
    }

    window.HIL_POSTFX = { render, captureEnvironment, prepareTransparent, stats, CFG, isFailed: () => failed };
})();
