// Ombre delle persone su sé stesse e fra loro (grafica Media, Alta e Ultra): mento sul collo, braccia sul busto, casco sul viso.
//
// La mappa d'ombra della luce principale copre tutta la pista (o, di giorno, tutto il palazzetto) e non ha il dettaglio per
// questo; di sera i faretti non fanno ombra; di giorno la luce delle vetrate (ArenaShadows.js) conosce solo le cose ferme.
// Qui c'è una mappa con le sole persone, che segue l'inquadratura: pochi metri nei primi piani, più larga nel gioco.
// Usa il posto dell'ultima luce direzionale con ombra. Quella luce non illumina: il suo colore dice quanto la sua ombra
// toglie a tutte le luci dirette (r), alla sola luce delle vetrate (g) e a quella diffusa (b).
// Panchine e pista sono separate: la mappa non contiene balaustre, tettoie e pareti, e l'ombra di chi sta in panchina le
// attraverserebbe arrivando in pista. Se l'inquadratura guarda la pista fanno ombra solo le persone in pista, e solo lì; se
// guarda la panchina (o gli spalti) solo quelle fuori, e solo fuori. Misure della pista e zona viaggiano nella parte intera del colore.
//   HIL_PEOPLESHADOW.sync({ scene, main, renderer, preset, day, outdoor, windows })   da applyTimeOfDay, dopo ArenaShadows
//   HIL_PEOPLESHADOW.update({ camera, focus, people, crowd })                          prima di ogni fotogramma (anche rink: { x, y }, mezza larghezza e mezza lunghezza)
(function () {
    'use strict';
    const CFG = {
        size: 2048,
        min: 3.2, max: 15,                    // raggio (m) della zona coperta: primo piano, gioco
        soft: 1.4,                            // sfumatura del bordo: passo del filtro, in texel
        bias: 0.008, normalBias: 0.012,       // metri
        slant: 0.7,                           // di sera: la luce principale è quasi a piombo, questa è un po' più inclinata
        night: [0.62, 0, 0.34], day: [0, 0.9, 0.42], outdoor: [0.7, 0, 0.32],
        plain: 0.6                            // senza colore lineare (grafica Media) la stessa ombra pesa molto di più
    };
    // per le prove: localStorage 'hil_people_shadow' = JSON
    try { Object.assign(CFG, JSON.parse(localStorage.getItem('hil_people_shadow') || '{}')); } catch (e) {}
    const MARK = 2;            // shadow.intensity: riconosce questa luce nello shader (le altre stanno fra 0 e 1)
    const stats = { casters: 0, radius: 0 };
    let light = null, on = false, K = [0, 0, 0], patched = false, wrapped = null, dir = new THREE.Vector3(0, 1, 0);

    (function patch() {
        const C = THREE.ShaderChunk, src = C.lights_fragment_begin;
        const a = src.indexOf('directionalLight = directionalLights[ i ];'), end = src.indexOf('#pragma unroll_loop_end', a);
        const info = 'getDirectionalLightInfo( directionalLight, directLight );', call = 'RE_Direct( directLight,';
        let loop = src.slice(a, end);
        const at = loop.lastIndexOf(call), open = 'DirectionalLight directionalLight;';
        if (a < 0 || at < 0 || !loop.includes(info) || !src.includes(open)) { console.warn('PeopleShadows: shader delle luci cambiato, niente ombre sulle persone'); return; }
        const stop = loop.indexOf(';', at) + 1;
        loop = loop.slice(0, at) + `#if HIL_PEOPLE && UNROLLED_LOOP_INDEX == NUM_DIR_LIGHT_SHADOWS - 1
		if ( ! hilPeople )
		#endif
		` + loop.slice(at, stop) + loop.slice(stop);
        loop = loop.replace(info, info + `
		#if HIL_PEOPLE && UNROLLED_LOOP_INDEX == NUM_DIR_LIGHT_SHADOWS - 1
			if ( hilPeople ) directLight.visible = false;
		#elif HIL_PEOPLE && UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS
			directLight.color *= mix( 1.0, hilPerson, hilPeopleK.g );
		#endif`);
        // luce delle vetrate con le ombre di sala (ArenaShadows.js)
        loop = loop.replace('directLight.color = hilC * ', 'directLight.color = hilC * ( hilHall > 0.9 ? 1.0 : mix( 1.0, hilPerson, hilPeopleK.g ) ) * ');
        const head = src.slice(0, a).replace(open, open + `
	#if HIL_PEOPLE
		#define HIL_LAST ( NUM_DIR_LIGHT_SHADOWS - 1 )
		bool hilPeople = directionalLightShadows[ HIL_LAST ].shadowIntensity > 1.5;
		if ( hilPeople ) {
			vec3 hilPd = directionalLights[ HIL_LAST ].color;
			hilPeopleK = fract( hilPd );
			vec3 hilPw = ( - vViewPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );
			vec2 hilPr = abs( hilPw.xz ) - floor( hilPd.xy ) * 0.01;
			bool hilPin = ( max( hilPr.x, hilPr.y ) > 0.06 ) == ( hilPd.z >= 1.0 );
			vec4 hilPc = vDirectionalShadowCoord[ HIL_LAST ];
			vec2 hilPe = abs( hilPc.xy * 2.0 - 1.0 );
			float hilPf = 1.0 - smoothstep( 0.86, 0.98, max( hilPe.x, hilPe.y ) );
			if ( receiveShadow && hilPin && hilPf > 0.0 ) {
				#if defined( SHADOWMAP_TYPE_PCF ) && ! defined( USE_REVERSED_DEPTH_BUFFER )
					// griglia regolare 3 x 3 (ogni lettura è già filtrata): da vicino la sfumatura a campioni sparsi di getShadow fa la grana
					vec2 hilPt = directionalLightShadows[ HIL_LAST ].shadowRadius / directionalLightShadows[ HIL_LAST ].shadowMapSize;
					float hilPz = hilPc.z + directionalLightShadows[ HIL_LAST ].shadowBias, hilPs = 0.0;
					for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ )
						hilPs += texture( directionalShadowMap[ HIL_LAST ], vec3( hilPc.xy + vec2( float( x ), float( y ) ) * hilPt, hilPz ) ) * ( x == 0 ? 2.0 : 1.0 ) * ( y == 0 ? 2.0 : 1.0 );
					hilPs /= 16.0;
				#else
					float hilPs = getShadow( directionalShadowMap[ HIL_LAST ], directionalLightShadows[ HIL_LAST ].shadowMapSize, 1.0, directionalLightShadows[ HIL_LAST ].shadowBias, directionalLightShadows[ HIL_LAST ].shadowRadius, hilPc );
				#endif
				hilPerson = mix( 1.0, hilPs, hilPf );
			}
		}
	#endif`);
        C.lights_fragment_begin = `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	#define HIL_PEOPLE 1
#else
	#define HIL_PEOPLE 0
#endif
float hilPerson = 1.0;
vec3 hilPeopleK = vec3( 0.0 );
` + head + loop + src.slice(end);
        C.lights_fragment_end = `reflectedLight.directDiffuse *= mix( 1.0, hilPerson, hilPeopleK.r );
reflectedLight.directSpecular *= mix( 1.0, hilPerson, hilPeopleK.r );
#if defined( RE_IndirectDiffuse )
	irradiance *= mix( 1.0, hilPerson, hilPeopleK.b );
	iblIrradiance *= mix( 1.0, hilPerson, hilPeopleK.b );
#endif
` + C.lights_fragment_end;
        patched = true;
    })();

    // chi fa ombra: solo le persone vicine alla zona inquadrata. Non sono "figli" veri: è un elenco per il disegno della mappa
    const cast = new THREE.Group(); cast.matrixAutoUpdate = false;
    let flagged = [];
    const solid = m => { const t = Array.isArray(m.material) ? m.material[0] : m.material; return t && !t.isMeshBasicMaterial && !t.isShaderMaterial && !(t.transparent && t.opacity < 0.5) && !(t.transmission > 0); };
    function wrap(renderer) {
        if (wrapped === renderer) return;
        wrapped = renderer;
        const sm = renderer.shadowMap, draw = sm.render;
        sm.render = function (lights, scene, camera) {
            if (!light || !lights.includes(light)) return draw.call(sm, lights, scene, camera);
            const upd = sm.needsUpdate;
            draw.call(sm, lights.filter(l => l !== light), scene, camera);
            if (!light.shadow.needsUpdate && light.shadow.map) return;
            sm.needsUpdate = upd;
            flagged.forEach(m => { m.castShadow = true; });
            light.shadow.needsUpdate = true;
            draw.call(sm, [light], cast, camera);
            flagged.forEach(m => { m.castShadow = false; });
        };
    }

    function sync(o) {
        on = !!(patched && o.preset.shadows);
        if (on && !light) {
            light = new THREE.DirectionalLight(0xffffff, 1);
            light.name = 'people_shadow';
            light.castShadow = true;
            light.shadow.autoUpdate = false;
            light.shadow.intensity = MARK;
        }
        if (!light) return;
        wrap(o.renderer);
        o.scene.add(light, light.target);                    // sempre l'ultima: deve avere l'indice più alto fra quelle con ombra
        light.visible = on;
        if (!on) return;
        const size = o.preset.id === 'high' ? CFG.size : CFG.size / 2;
        if (light.shadow.mapSize.x !== size) {
            light.shadow.mapSize.set(size, size);
            if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; }
        }
        if (o.windows) dir.copy(o.windows).normalize();
        else {
            dir.copy(o.main.position).sub(o.main.target.position).normalize();
            if (!o.day) { dir.y *= CFG.slant; dir.normalize(); }
        }
        const w = window.HIL_LINEAR ? 1 : CFG.plain;
        K = (o.outdoor ? CFG.outdoor : o.day ? CFG.day : CFG.night).map(v => Math.min(0.99, v * w));
        light.shadow.needsUpdate = true;
    }

    const eye = new THREE.Vector3(), look = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
    const ax = new THREE.Vector3(), ay = new THREE.Vector3(), up = new THREE.Vector3(0, 0, -1);
    function update(o) {
        if (!on || !light) return;
        o.camera.updateMatrixWorld();
        eye.setFromMatrixPosition(o.camera.matrixWorld);
        o.camera.getWorldDirection(look);
        // distanza del soggetto: il punto a fuoco, o dove lo sguardo incontra la pista ad altezza d'uomo
        let d = 9;
        if (o.focus) d = eye.distanceTo(o.focus);
        else if (look.y < -0.02 && eye.y > 1.2) d = Math.min(24, (eye.y - 1) / -look.y);
        let r = Math.max(CFG.min, Math.min(CFG.max, d * (o.focus ? 1.3 : 0.95)));
        r = CFG.min * Math.pow(1.25, Math.ceil(Math.log(r / CFG.min) / Math.log(1.25) - 0.01));     // a scatti: il bordo delle ombre non "respira"
        c.copy(eye).addScaledVector(look, d + (o.focus ? r * 0.3 : 0));
        c.y = Math.max(0.6, Math.min(2.2, c.y));
        const R = o.rink, outside = v => Math.abs(v.x) > R.x || Math.abs(v.z) > R.y;
        const off = outside(o.focus || c);
        light.color.setRGB(Math.round(R.x * 100) + K[0], Math.round(R.y * 100) + K[1], (off ? 1 : 0) + K[2], THREE.ColorManagement.workingColorSpace);
        // centro agganciato ai texel: camminando con la telecamera le ombre non tremano
        const texel = 2 * r / light.shadow.mapSize.x;
        ax.crossVectors(up, dir).normalize(); ay.crossVectors(dir, ax);
        const sx = c.dot(ax), sy = c.dot(ay);
        c.addScaledVector(ax, Math.round(sx / texel) * texel - sx).addScaledVector(ay, Math.round(sy / texel) * texel - sy);
        const s = light.shadow, cam = s.camera, far = 2 * r + 8;
        light.target.position.copy(c); light.position.copy(c).addScaledVector(dir, r + 5);
        light.target.updateMatrixWorld(); light.updateMatrixWorld();
        cam.up.copy(up);
        if (cam.right !== r || cam.far !== far) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0.5; cam.far = far; cam.updateProjectionMatrix(); }
        s.radius = CFG.soft;
        s.bias = -CFG.bias / far; s.normalBias = Math.max(CFG.normalBias, texel * 1.1);
        cast.children.length = 0; flagged = [];
        const add = (g, near) => {
            if (!g || !g.visible || !g.parent) return;
            p.setFromMatrixPosition(g.matrixWorld);
            if (outside(p) !== off) return;
            p.sub(c);
            const h = p.dot(dir);
            if (p.addScaledVector(dir, -h).length() > near) return;
            cast.children.push(g);
            g.traverseVisible(m => {
                if (!m.isMesh || !solid(m)) return;
                m.receiveShadow = true;
                if (!m.castShadow) flagged.push(m);
            });
        };
        o.people.forEach(g => add(g, r * 1.42 + 1));
        // il pubblico solo quando è inquadrato da vicino
        if (off && r < 8 && o.crowd) o.crowd.forEach(g => add(g, r + 0.5));
        stats.casters = cast.children.length; stats.radius = r;
        s.needsUpdate = true;
    }
    window.HIL_PEOPLESHADOW = { sync, update, CFG, stats, get light() { return light; }, get active() { return on; } };
})();
