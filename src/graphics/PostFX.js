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
//  - riflessi sul pavimento (SSR, screen space reflections) solo sui pixel della pista: il raggio riflesso dal
//    pavimento (normale nota, verso l'alto) si segue sullo schermo contro la profondità, a passi crescenti e
//    senza rumore casuale, con affinamento a bisezione; sfumano verso i bordi dello schermo, con la distanza e
//    guardando dall'alto (Fresnel). Intensità tenue e secondo il fondo (setReflectivity): giocatori appena
//    accennati, i fari si vedono di più perché sono più luminosi; poi una sfocatura a metà risoluzione.
//  - bagliore selettivo: soglia alta, così brillano solo le sorgenti di luce rese "HDR" con boostEmitters
//    (fari, lampade, LED dei tabelloni) e non maglie bianche o pavimento.
// Il passaggio finale compone colore, AO, riflessi, bagliore e la profondità di campo dei primi piani
// (la stessa di src/graphics/DepthOfField.js, che resta come riserva), poi tone mapping e spazio colore;
// infine l'antialiasing FXAA (bordi sottili come le maglie delle reti delle porte).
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
        aoSamples: 8,
        // prestazioni: la scena e tutti i passaggi si calcolano a una risoluzione interna ridotta, poi l'ultimo
        // passaggio (FXAA) la riporta a schermo intero. Risoluzione interna = canvas × renderScale, con in più un
        // tetto alla densità di pixel (maxPixelRatio: sugli schermi ad alta densità non si va oltre 1,5 pixel per
        // pixel CSS). Si può regolare dal vivo: HIL_POSTFX.CFG.renderScale = 0.7
        // telefoni e tablet (schermi a densità altissima, scheda video e batteria limitate): risoluzione più bassa
        renderScale: window.HIL_IS_PC === false ? 0.7 : 0.8,
        maxPixelRatio: window.HIL_IS_PC === false ? 1.25 : 1.5,
        msaa: 2,                 // campioni MSAA della scena (letto alla creazione; 4 = qualità di prima)
        ssrSteps: 20,            // passi del raggio riflesso (prima 30) e affinamenti a bisezione (prima 5)
        ssrRefine: 4,
        bloomThreshold: 2.1,     // luminanza dopo l'esposizione (1 = bianco pieno): solo le sorgenti rese HDR
        bloomKnee: 0.5,
        bloomStrength: 0.3,
        ssrOn: 1,
        ssrStrength: 0.22,       // per il pavimento più lucido; setReflectivity(k) lo scala per il fondo
        ssrMaxDist: 14,          // metri lungo il raggio riflesso
        fxaaOn: 1,
        emitterBoost: 2.8,       // moltiplicatore del colore delle sorgenti di luce (boostEmitters)
        dofStrength: 1.4,
        // la mappa d'ambiente del palazzetto vero (pareti chiare, fari) illumina molto più della vecchia cupola
        // scura: senza attenuarla l'immagine diventa piatta e velata
        envIntensity: 0.55
    };

    let failed = false;
    let rt = null, aoRT = null, aoBlurRT = null, bloomRT = [], ssrRT = null, ssrBlurRT = null, ldrRT = null;
    let reflectivity = 1;
    const rinkHalf = new THREE.Vector2(18, 36);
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
            // curva morbida con un minimo: una piega chiusa riceve comunque luce rimbalzata, e da vicino le pieghe delle
            // maglie bianche non diventano macchie nere
            float ao = mix(0.3, 1.0, exp(-1.1 * intensity * occ / float(N) * 2.0));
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
            // pixel non validi (NaN/infinito da qualche materiale): il bagliore li allargherebbe a quadrati neri
            if (any(isnan(c)) || any(isinf(c))) return vec3(0.0);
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

    // ---------------------------------------------------------------- riflessi sul pavimento (SSR)
    const SSR_FRAG = `
        #include <packing>
        uniform sampler2D tColor, tDepth;
        uniform float cameraNear, cameraFar, maxDist;
        uniform mat4 proj, invProj, camWorld, viewMat;
        uniform vec3 camPos;
        uniform vec2 rinkHalf;
        varying vec2 vUv;
        vec3 viewPos(vec2 uv, float d) {
            float vz = perspectiveDepthToViewZ(d, cameraNear, cameraFar);
            float clipW = proj[2][3] * vz + proj[3][3];
            vec4 clip = vec4((vec3(uv, d) - 0.5) * 2.0, 1.0) * clipW;
            return (invProj * clip).xyz;
        }
        vec2 toUv(vec3 w, out float vz) {
            vec4 v = viewMat * vec4(w, 1.0);
            vz = -v.z;
            vec4 c = proj * v;
            // punto dietro (o quasi sul) piano della telecamera: fuori schermo. Prima la divisione per w ~ 0
            // dava valori non validi che la sfocatura allargava in quadratini neri
            if (c.w < 0.05) return vec2(-1.0);
            return c.xy / c.w * 0.5 + 0.5;
        }
        float sceneZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        void main() {
            float d = texture2D(tDepth, vUv).x;
            gl_FragColor = vec4(0.0);
            if (d >= 0.9999) return;
            vec3 pw = (camWorld * vec4(viewPos(vUv, d), 1.0)).xyz;
            // solo il pavimento della pista (le balaustre e la gente restano come sono)
            if (pw.y > 0.03 || pw.y < -0.05 || abs(pw.x) > rinkHalf.x || abs(pw.z) > rinkHalf.y) return;
            vec3 V = normalize(pw - camPos);
            vec3 R = vec3(V.x, -V.y, V.z);
            float t = 0.1, tPrev = 0.0;
            vec2 huv = vec2(0.0);
            bool hit = false;
            for (int i = 0; i < ${CFG.ssrSteps}; i++) {
                float qz;
                vec2 quv = toUv(pw + R * t, qz);
                if (quv.x < 0.0 || quv.x > 1.0 || quv.y < 0.0 || quv.y > 1.0) break;
                float sz = sceneZ(quv);
                if (qz > sz && qz - sz < 0.22 + t * 0.05) {
                    // bisezione fra il passo precedente (davanti) e questo (dietro)
                    float a = tPrev, b = t;
                    for (int k = 0; k < ${CFG.ssrRefine}; k++) {
                        float m = 0.5 * (a + b), mz;
                        vec2 muv = toUv(pw + R * m, mz);
                        if (mz > sceneZ(muv)) b = m; else a = m;
                    }
                    float bz;
                    huv = toUv(pw + R * b, bz);
                    t = b;
                    hit = true;
                    break;
                }
                tPrev = t;
                t = t * 1.26 + 0.02;
                if (t > maxDist) break;
            }
            if (!hit) return;
            // il punto colpito non dev'essere il pavimento stesso (riflesso del pavimento sul pavimento)
            vec3 hw = (camWorld * vec4(viewPos(huv, texture2D(tDepth, huv).x), 1.0)).xyz;
            if (hw.y < 0.06) return;
            vec2 e = smoothstep(vec2(0.0), vec2(0.07), huv) * (1.0 - smoothstep(vec2(0.93), vec2(1.0), huv));
            float fade = e.x * e.y * (1.0 - smoothstep(maxDist * 0.5, maxDist, t)) * (1.0 - smoothstep(0.0, 0.6, hw.y - 3.5) * 0.5);
            float fres = 0.25 + 0.75 * pow(1.0 - clamp(-V.y, 0.0, 1.0), 3.0);
            vec3 rc = texture2D(tColor, huv).rgb;
            float w = fade * fres;
            // confronti falsi con i NaN: scarta ogni valore non valido (isnan può sparire nelle ottimizzazioni)
            if (!(w >= 0.0 && w <= 1.0) || !(rc.r >= 0.0 && rc.g >= 0.0 && rc.b >= 0.0 && rc.r < 6e4 && rc.g < 6e4 && rc.b < 6e4)) return;
            gl_FragColor = vec4(min(rc, vec3(8.0)), w);
        }`;
    // sfocatura dei riflessi (colore pesato col proprio peso: niente aloni scuri ai bordi)
    const SSR_BLUR_FRAG = `
        uniform sampler2D tSrc;
        uniform vec2 texel;
        varying vec2 vUv;
        void main() {
            vec3 c = vec3(0.0); float a = 0.0, w = 0.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                vec4 s = texture2D(tSrc, vUv + vec2(float(x), float(y)) * texel * 1.5);
                if (!(s.a >= 0.0 && s.a <= 1.0 && s.r >= 0.0 && s.g >= 0.0 && s.b >= 0.0)) continue;
                float k = (x == 0 && y == 0) ? 2.0 : 1.0;
                c += s.rgb * s.a * k; a += s.a * k; w += k;
            }
            gl_FragColor = vec4(a > 1e-4 ? c / a : vec3(0.0), a / w);
        }`;
    // antialiasing FXAA (versione compatta di Timothy Lottes) sull'immagine finale
    const FXAA_FRAG = `
        uniform sampler2D tInput;
        uniform vec2 texel;
        varying vec2 vUv;
        float luma(vec3 c) { return dot(sqrt(max(c, vec3(0.0))), vec3(0.299, 0.587, 0.114)); }
        void main() {
            vec3 nw = texture2D(tInput, vUv + vec2(-1.0, -1.0) * texel).rgb;
            vec3 ne = texture2D(tInput, vUv + vec2(1.0, -1.0) * texel).rgb;
            vec3 sw = texture2D(tInput, vUv + vec2(-1.0, 1.0) * texel).rgb;
            vec3 se = texture2D(tInput, vUv + vec2(1.0, 1.0) * texel).rgb;
            vec3 m = texture2D(tInput, vUv).rgb;
            float lNW = luma(nw), lNE = luma(ne), lSW = luma(sw), lSE = luma(se), lM = luma(m);
            float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
            float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
            vec3 col = m;
            if (lMax - lMin > max(0.03, lMax * 0.1)) {
                vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
                float red = max((lNW + lNE + lSW + lSE) * 0.25 * (1.0 / 8.0), 1.0 / 128.0);
                float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
                dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * texel;
                vec3 a = 0.5 * (texture2D(tInput, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tInput, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
                vec3 b = a * 0.5 + 0.25 * (texture2D(tInput, vUv - dir * 0.5).rgb + texture2D(tInput, vUv + dir * 0.5).rgb);
                float lB = luma(b);
                col = (lB < lMin || lB > lMax) ? a : b;
            }
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
        }`;

    // ---------------------------------------------------------------- composizione finale
    const COMPOSITE_FRAG = `
        #include <packing>
        uniform sampler2D tColor, tDepth, tAO, tBloom, tSSR;
        uniform float cameraNear, cameraFar, focusDist, dofStrength, maxR, dofAmount, bloomStrength, aoOn, ssrStrength;
        uniform vec2 texel;
        varying vec2 vUv;
        float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        float coc(float z) { return clamp(abs(z - focusDist) / max(z, 0.05) * dofStrength, 0.0, 1.0) * dofAmount; }
        vec3 safe(vec3 c) { return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : c; }
        void main() {
            vec3 col = safe(texture2D(tColor, vUv).rgb);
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
            // rimbalzi: sulle superfici chiare la luce si riflette fra le pieghe e l'ombra è più tenue
            ao = mix(ao, sqrt(ao), clamp(dot(texture2D(tColor, vUv).rgb, vec3(0.3333)), 0.0, 1.0) * aoOn);
            if (aoOn > 1.5) { gl_FragColor = vec4(vec3(texture2D(tAO, vUv).r), 1.0); return; }   // debug: solo l'AO
            vec4 refl = texture2D(tSSR, vUv);
            col = col * ao + safe(refl.rgb * refl.a) * ssrStrength + safe(texture2D(tBloom, vUv).rgb) * bloomStrength;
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

    // frazione della risoluzione del canvas usata per la scena e gli effetti
    function internalScale(renderer) {
        const pr = renderer.getPixelRatio() || 1;
        const cap = Math.min(1, (CFG.maxPixelRatio || pr) / pr);
        return Math.max(0.4, Math.min(1, cap * (CFG.renderScale || 1)));
    }

    function ensure(renderer) {
        renderer.getDrawingBufferSize(tmpV);
        const k = internalScale(renderer);
        const w = Math.max(2, Math.floor(tmpV.x * k)), h = Math.max(2, Math.floor(tmpV.y * k));
        if (!rt) {
            rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: CFG.msaa, depthBuffer: true });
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
                    tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, tAO: { value: null }, tBloom: { value: null }, tSSR: { value: null },
                    cameraNear: { value: 0.1 }, cameraFar: { value: 1000 }, focusDist: { value: 3 }, dofStrength: { value: CFG.dofStrength },
                    maxR: { value: 6 }, dofAmount: { value: 0 }, bloomStrength: { value: CFG.bloomStrength }, aoOn: { value: 1 }, ssrStrength: { value: 0 }, texel: v2()
                }),
                ssr: shader(SSR_FRAG, {
                    tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, cameraNear: { value: 0.1 }, cameraFar: { value: 1000 },
                    maxDist: { value: CFG.ssrMaxDist }, proj: { value: new THREE.Matrix4() }, invProj: { value: new THREE.Matrix4() },
                    camWorld: { value: new THREE.Matrix4() }, viewMat: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() },
                    rinkHalf: { value: rinkHalf }
                }),
                ssrBlur: shader(SSR_BLUR_FRAG, { tSrc: { value: null }, texel: v2() }),
                fxaa: shader(FXAA_FRAG, { tInput: { value: null }, texel: v2() })
            };
            mats.fxaa.toneMapped = false;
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
            [aoRT, aoBlurRT, ssrRT, ssrBlurRT, ldrRT].forEach(t => t && t.dispose());
            aoRT = target(hw, hh, false);
            aoBlurRT = target(hw, hh, false);
            ssrRT = target(hw, hh, true);
            ssrBlurRT = target(hw, hh, true);
            // immagine finale prima dell'FXAA: 8 bit nello spazio colore d'uscita
            ldrRT = target(w, h, false);
            ldrRT.texture.colorSpace = renderer.outputColorSpace;
            mats.ssrBlur.uniforms.texel.value.set(1 / hw, 1 / hh);
            mats.fxaa.uniforms.texel.value.set(1 / w, 1 / h);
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

            // riflessi sul pavimento (metà risoluzione) e sfocatura
            const ssrK = CFG.ssrOn ? CFG.ssrStrength * reflectivity : 0;
            if (ssrK > 0.001) {
                const su = mats.ssr.uniforms;
                su.cameraNear.value = near; su.cameraFar.value = far;
                su.proj.value.copy(camera.projectionMatrix);
                su.invProj.value.copy(camera.projectionMatrixInverse);
                su.camWorld.value.copy(camera.matrixWorld);
                su.viewMat.value.copy(camera.matrixWorldInverse);
                su.camPos.value.setFromMatrixPosition(camera.matrixWorld);
                su.maxDist.value = CFG.ssrMaxDist;
                pass(renderer, mats.ssr, ssrRT);
                mats.ssrBlur.uniforms.tSrc.value = ssrRT.texture;
                pass(renderer, mats.ssrBlur, ssrBlurRT);
            }

            // composizione a schermo
            const c = mats.composite.uniforms;
            c.tAO.value = aoBlurRT.texture;
            c.tBloom.value = bloomRT[0].texture;
            c.tSSR.value = ssrBlurRT.texture;
            c.ssrStrength.value = ssrK / ex;
            c.cameraNear.value = near; c.cameraFar.value = far;
            c.dofAmount.value = dofAmount;
            c.aoOn.value = CFG.aoOn;
            if (!CFG.bloomOn) c.bloomStrength.value = 0;
            if (focusPoint) {
                camera.getWorldDirection(tmpDir);
                c.focusDist.value = Math.max(0.3, tmpV.copy(focusPoint).sub(camera.position).dot(tmpDir));
            }
            if (CFG.fxaaOn) {
                pass(renderer, mats.composite, ldrRT);
                mats.fxaa.uniforms.tInput.value = ldrRT.texture;
                quad.material = mats.fxaa;
            } else quad.material = mats.composite;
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
    // Riflessi del pavimento ancorati al palazzetto: la mappa d'ambiente vale per il punto della ripresa, e senza
    // correzione i fari riflessi scivolerebbero sulla pista insieme alla telecamera. Il raggio riflesso si interseca con
    // una scatola grande come il palazzetto (soffitto all'altezza dei fari) e si legge la mappa verso quel punto.
    const boxU = { hilBoxPos: { value: new THREE.Vector3(0, 2.2, 0) }, hilBoxHalf: { value: new THREE.Vector3(24, 9, 42) } };
    function anchorReflections(mat) {
        mat.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, boxU);
            const line = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
            const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
            if (!chunk.includes(line)) return;
            sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
                'uniform vec3 hilBoxPos, hilBoxHalf;\n' + chunk.replace(line, line + `
                    {
                        vec3 wp = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
                        vec3 inv = 1.0 / (reflectVec + vec3(1e-5));
                        vec3 lo = (vec3(-hilBoxHalf.x, -1.0, -hilBoxHalf.z) - wp) * inv, hi = (hilBoxHalf - wp) * inv;
                        vec3 far = max(lo, hi);
                        reflectVec = normalize(wp + reflectVec * max(min(min(far.x, far.y), far.z), 0.0) - hilBoxPos);
                    }`));
        };
        mat.customProgramCacheKey = () => 'hilAnchoredReflections';
        return mat;
    }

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
            // solo per la ripresa le lampade valgono molto più del bianco (come un HDRI vero): un riflesso ne
            // restituisce il 4-10%, e con lampade "bianche" su pista, visiere e pali non si vedrebbe nulla
            const lamps = new Map(), heights = [], wp = new THREE.Vector3(), im = new THREE.Matrix4();
            scene.traverse(o => {
                if (!(o.isMesh || o.isInstancedMesh) || !o.material) return;
                (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                    if (!(m.userData.fxBoost || isEmitter(m))) return;
                    if (o.isInstancedMesh) { o.getMatrixAt(0, im); wp.setFromMatrixPosition(im).applyMatrix4(o.matrixWorld); }
                    else wp.setFromMatrixPosition(o.matrixWorld);
                    if (wp.y > 4 && wp.y < 40) heights.push(wp.y);
                    if (lamps.has(m)) return;
                    lamps.set(m, m.color.clone());
                    m.color.multiplyScalar((opts.lamps || 1) / (m.userData.fxBoost || 1));
                });
            });
            heights.sort((a, b) => a - b);       // soffitto della scatola: altezza mediana dei fari
            boxU.hilBoxPos.value.copy(cam.position);
            boxU.hilBoxHalf.value.set(rinkHalf.x + 6, heights.length ? heights[heights.length >> 1] : 9, rinkHalf.y + 8);
            const prevShadow = renderer.shadowMap.autoUpdate;
            renderer.shadowMap.autoUpdate = false;
            cam.update(renderer, scene);
            renderer.shadowMap.autoUpdate = prevShadow;
            scene.environment = prevEnv;
            lamps.forEach((c, m) => m.color.copy(c));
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
            if (!(o.isMesh || o.isPoints) || !o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                if (!m.transparent || m.userData.fxDepthFix || m.opacity > 0.6 || (m.alphaTest > 0 && !o.isPoints)) return;
                m.userData.fxDepthFix = true;
                m.depthWrite = false;
            });
        });
    }

    // Sorgenti di luce (lampade, fari, dischi luminosi: MeshBasicMaterial chiari senza texture) rese "HDR":
    // il colore moltiplicato supera la soglia del bagliore, che così resta selettivo. Una volta per materiale.
    function isEmitter(m) {
        if (!m.isMeshBasicMaterial || m.map || m.userData.noBoost || (m.transparent && m.opacity < 0.6)) return false;
        const c = m.color;
        return Math.max(c.r, c.g, c.b) >= 0.82 && Math.min(c.r, c.g, c.b) >= 0.55;     // solo bianchi/caldi luminosi
    }
    function boostEmitters(root, k = CFG.emitterBoost) {
        if (!root) return 0;
        let n = 0;
        root.traverse(o => {
            if (!(o.isMesh || o.isInstancedMesh) || !o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                if (m.userData.fxBoost || !isEmitter(m)) return;
                m.userData.fxBoost = k;
                m.color.multiplyScalar(k);
                m.toneMapped = true;
                n++;
            });
        });
        return n;
    }
    // riflettività del fondo (0..1) e misure della pista per i riflessi
    function setReflectivity(k, halfW, halfL) {
        reflectivity = Math.max(0, k);
        if (halfW) rinkHalf.set(halfW, halfL);
    }

    window.HIL_POSTFX = { render, captureEnvironment, anchorReflections, _box: boxU, prepareTransparent, boostEmitters, setReflectivity, stats, CFG, isFailed: () => failed };
})();
