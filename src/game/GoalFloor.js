// --- src/game/GoalFloor.js ---
// Il gol raccontato dal pavimento: luce nei colori di chi ha segnato, disegnata sulla pista sotto ai pattini (non copre mai
// i giocatori; righe del campo e ombre restano visibili).
//   play(team[, stile])  uno dei tre a caso, se non si dice quale
//                       'onda': fasce oblique che dalla porta corrono fino in fondo   'scritta': GOL grande davanti alla porta
//                       'cornice': la luce corre lungo la balaustra
//   warm()              lo prepara prima dell'ingaggio, disegnandolo vuoto per un fotogramma: niente scatto al primo gol
//   update(dt), stop()
// Script classico: legge a runtime scene, camera, rinkWidth/rinkLength/cornerRadius, goalOffsetZ e i colori delle squadre.
(function () {
    const LAST = 5.4, STYLE = { onda: 0, scritta: 1, cornice: 2 };
    const VERT = `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 vP;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w;
            #include <logdepthbuf_vertex>
        }`;
    const FRAG = `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec2 vP;
        uniform float uT, uSide, uStyle, uGoal; uniform vec3 uA, uB, uRink; uniform vec2 uRight, uUp, uTextAt, uTextSize; uniform sampler2D uText;
        float box(float a, float b, float x) { float w = fwidth(x) + 1e-4; return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
        float inside(vec2 p) { vec2 q = abs(p) - uRink.xy + uRink.z; return -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRink.z); }
        void main() {
            #include <logdepthbuf_fragment>
            float e = inside(vP); if (e < 0.0) discard;
            float d = uGoal - uSide * vP.y, q = d + uSide * vP.x * 0.42;                 // metri dalla porta; q: lungo la fascia obliqua
            float out1 = 1.0 - smoothstep(3.7, 5.2, uT);
            vec3 c = uA; float a = 0.0;
            float run = 1.0 - pow(1.0 - clamp(uT / 1.5, 0.0, 1.0), 2.2), front = mix(-16.0, 92.0, run);
            if (uStyle < 0.5) {
                // due passate di fasce che corrono via e lasciano il pavimento pulito; davanti alla porta resta un alone a fasce
                for (int i = 0; i < 2; i++) {
                    float k = clamp((uT - float(i) * 0.95) / 3.3, 0.0, 1.0), b = mix(-12.0, 90.0, 1.0 - pow(1.0 - k, 1.15)) - q;
                    float big = box(1.6, 6.4, b), white = box(0.0, 0.8, b), thin = box(7.3, 7.9, b) + box(8.8, 9.1, b), tail = step(6.4, b) * exp(-(b - 6.4) / 5.0) * 0.28;
                    float n = max(max(big * 0.66, white * 0.85), max(thin * 0.7, tail)) * step(0.001, k) * mix(1.0, 0.45, smoothstep(12.0, 60.0, d));
                    if (n > a) { a = n; c = mix(uA, vec3(1.0), white); c = mix(c, uB, thin); }
                }
                float r = length(vec2(vP.x, d * 1.15)), halo = (1.0 - smoothstep(2.0, 13.0, r)) * smoothstep(0.1, 0.8, uT) * (0.30 + 0.26 * box(0.0, 0.55, fract((q - uT * 1.6) / 3.2)));
                if (halo > a) { a = halo; c = uA; }
            } else if (uStyle < 1.5) {
                vec2 r = vP - uTextAt; vec2 t = vec2(dot(r, uRight), dot(r, uUp)) / uTextSize + 0.5;
                float sk = (t.y - 0.5) * 0.16, x = t.x - sk, go = smoothstep(0.0, 1.0, clamp((uT - 0.1) / 0.55, 0.0, 1.0)) * 1.3 - 0.1;
                float row = box(0.0, 1.0, t.y), plate = box(0.02, min(0.98, go), x) * row, tag = box(max(0.0, go - 0.06), go, x) * row * step(go, 1.1);
                float word = texture2D(uText, vec2(clamp(x, 0.0, 1.0), t.y)).a * plate;
                float under = box(-0.16, -0.08, t.y) * box(0.02, min(0.98, go * 1.2 - 0.2), x);
                c = mix(uA, vec3(1.0), max(word, tag)); c = mix(c, uB, under); a = max(max(plate * 0.66, word * 0.86), max(tag * 0.9, under * 0.7));
                float back = front - q, ring = box(0.0, 0.9, back) * 0.55 + box(1.7, 2.1, back) * 0.4; if (a < 0.05) { c = vec3(1.0); a = ring * (1.0 - smoothstep(20.0, 70.0, d)); }
            } else {
                float back = front - d, on = step(0.0, back), m = fract((d - uT * 7.0) / 6.0);
                float line = box(0.25, 1.25, e), glow = exp(-max(e - 1.25, 0.0) / 2.2) * 0.42;
                a = on * max(line * (0.45 + 0.5 * box(0.0, 0.62, m)), glow); c = mix(uA, uB, line * box(0.70, 0.86, m));
                float head = line * box(0.0, 5.0, back); c = mix(c, vec3(1.0), head); a = max(a, head * 0.95);
                float g = length(vec2(vP.x, d)), w = uT * 9.0, rings = box(w - 0.5, w, g) + 0.6 * box(w - 1.7, w - 1.4, g); if (e > 1.3) { a = max(a, rings * 0.75 * (1.0 - smoothstep(4.0, 16.0, g))); c = mix(c, uA, rings); }
            }
            if (uStyle > 0.5 && uStyle < 1.5) a *= mix(1.0, 0.4, smoothstep(2.0, 2.5, uT));      // nel primo piano la scritta si abbassa
                a *= out1; if (a < 0.004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`;
    let mesh = null, t = -1, word = null;
    const lum = c => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b);
    // il colore della squadra che si legge su un pavimento chiaro: né quasi nero né quasi bianco
    function colours(team) {
        const k = getMatchTeamColors(), pair = team === 'home' ? [k.home, k.home2] : [k.guest, k.guest2], ok = s => { const n = lum(new THREE.Color().setStyle(s, THREE.LinearSRGBColorSpace)); return n > 0.13 && n < 0.86; };
        const a = pair.find(ok) || pair[0], b = pair.find(s => s !== a) || '#ffffff';
        return [new THREE.Color(a), lum(new THREE.Color(b)) < 0.03 ? new THREE.Color('#ffffff') : new THREE.Color(b)];
    }
    function text(s) {
        const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const x = c.getContext('2d');
        x.font = "900 400px Montserrat, 'Arial Black', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
        const m = x.measureText(s), w = m.width, h = m.actualBoundingBoxAscent, kx = Math.min(1.25, 860 / w), ky = 290 / h;
        x.setTransform(kx, 0, 0, ky, 512, 192 + h * ky / 2); x.fillText(s, 0, 0);
        const T = new THREE.CanvasTexture(c); T.anisotropy = 8; return T;
    }
    function build() {
        const u = { uT: 0, uSide: 1, uStyle: 0, uGoal: goalOffsetZ, uA: new THREE.Color(), uB: new THREE.Color(), uRink: new THREE.Vector3(rinkWidth / 2, rinkLength / 2, cornerRadius),
            uRight: new THREE.Vector2(1, 0), uUp: new THREE.Vector2(0, -1), uTextAt: new THREE.Vector2(), uTextSize: new THREE.Vector2(20, 8), uText: null };
        const mat = new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(rinkWidth, rinkLength).rotateX(-Math.PI / 2), mat);
        mesh.name = 'goal_floor'; mesh.position.y = 0.009; mesh.renderOrder = -1;          // prima di ombre a terra e vetri
    }
    function warm() {
        if (mesh) return false;
        build(); setLabel(); mesh.material.uniforms.uT.value = 99; scene.add(mesh); return true;          // a 99 s è già tutto spento
    }
    function setLabel() { const label = _t('GOL'); if (!word || word.label !== label) { if (word) word.tex.dispose(); word = { label, tex: text(label) }; } mesh.material.uniforms.uText.value = word.tex; }
    function play(team, style) {
        if (!mesh) build();
        if (!(style in STYLE)) { const K = Object.keys(STYLE); style = K[Math.floor(Math.random() * K.length)]; }
        const U = mesh.material.uniforms, side = team === 'home' ? -1 : 1, [a, b] = colours(team), f = camera.getWorldDirection(new THREE.Vector3());
        setLabel(); mesh.userData.style = style;
        const alongX = Math.abs(f.x) > Math.abs(f.z) * 1.3, up = alongX ? new THREE.Vector2(Math.sign(f.x), 0) : new THREE.Vector2(0, Math.sign(f.z) || 1);
        U.uUp.value.copy(up); U.uRight.value.set(-up.y, up.x);
        U.uTextAt.value.set(0, side * (goalOffsetZ - (alongX ? 7.5 : 6.6))); U.uTextSize.value.set(alongX ? 13 : 15.5, alongX ? 6.4 : 5.6);
        U.uSide.value = side; U.uStyle.value = STYLE[style]; U.uA.value.copy(a); U.uB.value.copy(b); U.uT.value = t = 0;
        if (mesh.parent !== scene) scene.add(mesh);
        mesh.visible = true;
    }
    function stop() { t = -1; if (mesh) mesh.visible = false; }
    function update(dt) { if (t < 0) return; t += dt; if (t > LAST) stop(); else mesh.material.uniforms.uT.value = t; }
    window.HIL_GOAL_FLOOR = { play, warm, update, stop, get active() { return t >= 0; } };
})();
