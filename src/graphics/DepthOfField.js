// Profondità di campo per i primi piani (solo grafica alta).
// Script classico: usa THREE (src/vendor/three.min.js). Uso da index.html:
//   HIL_DOF.render(renderer, scene, camera, focusPoint)
// La scena viene disegnata in una render target con la profondità; un passaggio a schermo intero
// sfoca i pixel lontani dal piano di fuoco (quello del punto inquadrato), come l'obiettivo di una
// telecamera da vicino. La sfocatura è un disco di campioni pesati: un pixel prende colore solo
// dai vicini abbastanza sfocati da arrivare fin lì, così il soggetto a fuoco non sbava sullo sfondo.
// Tone mapping e spazio colore vengono applicati qui (la render target resta lineare).
(function () {
    let rt = null, mat = null, quad = null, passScene = null, passCam = null, failed = false;
    const size = { x: 0, y: 0 };
    const tmpV = new THREE.Vector3(), tmpDir = new THREE.Vector3();
    let amount = 0;             // 0..1: entra e esce in dissolvenza

    const VERT = `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    const FRAG = `
        #include <packing>
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform float cameraNear, cameraFar, focusDist, strength, maxR, amount;
        uniform vec2 texel;
        varying vec2 vUv;
        float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        // raggio di sfocatura 0..1 dalla distanza dal piano di fuoco (in proporzione alla distanza)
        float coc(float z) { return clamp(abs(z - focusDist) / max(z, 0.05) * strength, 0.0, 1.0) * amount; }
        void main() {
            vec4 c0 = texture2D(tColor, vUv);
            float cc = coc(viewZ(vUv));
            vec3 acc = c0.rgb;
            float wsum = 1.0;
            if (cc > 0.02) {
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
            }
            gl_FragColor = vec4(acc / wsum, c0.a);     // l'alfa segna le lampade (Composer.js)
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`;

    function createPass() {
        if (mat) return;
        mat = new THREE.ShaderMaterial({
            uniforms: {
                tColor: { value: null }, tDepth: { value: null },
                cameraNear: { value: 0.1 }, cameraFar: { value: 1000 }, focusDist: { value: 3 },
                strength: { value: 1.4 }, maxR: { value: 6 }, amount: { value: 1 }, texel: { value: new THREE.Vector2(1, 1) }
            },
            vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false
        });
        quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
        quad.frustumCulled = false;
        passScene = new THREE.Scene();
        passScene.add(quad);
        passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }

    function ensure(renderer) {
        createPass();
        renderer.getDrawingBufferSize(tmpV);
        const w = Math.max(1, Math.floor(tmpV.x)), h = Math.max(1, Math.floor(tmpV.y));
        if (!rt) {
            rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
            rt.depthTexture = new THREE.DepthTexture(w, h);
            rt.depthTexture.type = THREE.UnsignedIntType;
        }
        if (size.x !== w || size.y !== h) {
            rt.setSize(w, h);
            mat.uniforms.texel.value.set(1 / w, 1 / h);
            size.x = w; size.y = h;
        }
        // sfocatura massima: circa lo 0,6% dell'altezza dell'immagine (leggera, come un'ottica aperta)
        mat.uniforms.maxR.value = Math.max(3, h * 0.0062);
    }

    // dissolvenza d'ingresso; true se c'è qualcosa da sfocare
    function fade(focusPoint, dt) {
        amount = focusPoint ? Math.min(1, amount + (dt || 0.016) * 4) : 0;
        return amount > 0;
    }
    function blur(renderer, camera, focusPoint, color, depth, out) {
        camera.getWorldDirection(tmpDir);
        const u = mat.uniforms;
        u.tColor.value = color; u.tDepth.value = depth;
        u.focusDist.value = Math.max(0.3, tmpV.copy(focusPoint).sub(camera.position).dot(tmpDir));
        u.cameraNear.value = camera.near;
        u.cameraFar.value = camera.far;
        u.amount.value = amount;
        renderer.setRenderTarget(out);
        renderer.render(passScene, passCam);
    }
    // solo la sfocatura, su una scena già disegnata (passaggio dell'EffectComposer, src/graphics/Composer.js)
    function apply(renderer, camera, focusPoint, color, depth, out) {
        createPass();
        mat.uniforms.texel.value.set(1 / out.width, 1 / out.height);
        mat.uniforms.maxR.value = Math.max(3, out.height * 0.0062);
        size.x = 0;                                          // render() rimette le sue misure
        blur(renderer, camera, focusPoint, color, depth, out);
        stats.frames++;
    }

    // focusPoint: Vector3 da tenere a fuoco, oppure null (niente sfocatura). Ritorna false se non ha disegnato.
    function render(renderer, scene, camera, focusPoint, dt) {
        fade(focusPoint, dt);
        if (!focusPoint || failed || !camera.isPerspectiveCamera) return false;
        try {
            ensure(renderer);
            const prev = renderer.getRenderTarget();
            renderer.setRenderTarget(rt);
            renderer.render(scene, camera);
            blur(renderer, camera, focusPoint, rt.texture, rt.depthTexture, prev);
            stats.frames++;
            return true;
        } catch (e) {
            failed = true;
            console.warn('Profondità di campo disattivata:', e);
            return false;
        }
    }

    const stats = { frames: 0 };
    window.HIL_DOF = { render, apply, fade, stats };
})();
