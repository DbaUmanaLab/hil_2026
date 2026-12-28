// Ombre dell'ambiente attorno alla pista (grafica Alta e Ultra): tribune, ringhiere, panchine e pubblico.
//
// La mappa d'ombra della luce principale inquadra solo la pista, per avere ombre nitide sotto i giocatori: tutto il
// resto non ne riceveva e, illuminato quasi solo dalla luce diffusa, sembrava piatto. Qui c'è una seconda mappa che
// copre il palazzetto intero e contiene solo le cose ferme: si disegna una volta quando il palazzetto è pronto (o cambia
// la luce), non a ogni fotogramma. Usa il posto di una seconda luce direzionale (indice 1), con due comportamenti:
//  - al coperto ("hall"): fuori dalla pista la luce arriva dai fari sopra il campo, cala con la distanza e
//    proietta le ombre verso spalti e pareti; luce principale e diffusa lì si abbassano. Sulla pista non cambia niente;
//  - al coperto di giorno: è la luce del cielo dalle vetrate. Arriva dal lato del sole su tutto, pista compresa, è più forte
//    vicino alle finestre e cala verso il lato opposto; la luce diffusa si abbassa. Così chi sta fuori dalle chiazze di
//    sole ha comunque un lato in luce e uno in ombra (con la sola luce diffusa sembrava tutto piatto);
//  - all'aperto: stessa direzione della luce principale (sole o fari), l'ombra si moltiplica alla sua.
//   HIL_ARENASHADOW.sync({ scene, main, preset, night, outdoor, windows })     da applyTimeOfDay (windows: verso le vetrate)
//   HIL_ARENASHADOW.begin({ scene, main, arena, people, rink, cheering }) / end()   attorno al disegno del fotogramma
(function () {
    'use strict';
    const CFG = {
        size: 4096, radius: 4, bias: -0.0006, normalBias: 0.03,
        top: 8,                  // quota (m): sopra, copertura e travi non fanno ombra (la luce sta sotto il tetto)
        // luce di sala: altezza, intensità, distanza (m) a cui si dimezza, colore
        height: 12, power: 3.4, reach: 17, tint: [1, 0.94, 0.84],
        // di giorno, luce delle vetrate: colore (cielo, più freddo del sole), intensità, distanza (m) a cui si dimezza,
        // luce diffusa che resta in basso e verso la copertura, sfumatura delle ombre
        day: [0.86, 0.94, 1], dayPower: 4.2, dayReach: 22, dayDiffuse: 0.44, dayHigh: 0.62, dayRadius: 8,
        // attorno alla pista è ombra piena: quanta luce delle vetrate e quanta diffusa restano; dayTop: dai lucernari (a piombo)
        dayOutLight: 0.68, dayOutDiffuse: 0.55, dayTop: 0.6,
        main: 0.12,              // luce principale (a piombo) che resta fuori dalla pista
        up: 0.12,                // quanta ne arriva in alto, sopra i fari (che puntano in basso)
        gloss: 0.2,              // riflesso di questa luce: è diffusa, da molti fari, non un punto abbagliante
        diffuse: 0.5, low: 0.65  // luce diffusa fuori dalla pista, e quanto ne resta in basso, vicino a terra
    };
    // per le prove: localStorage 'hil_hall_tune' = JSON
    try { Object.assign(CFG, JSON.parse(localStorage.getItem('hil_hall_tune') || '{}')); } catch (e) {}
    let light = null, on = false, hall = 0, windows = null, dirty = 0, wild = false, key = '', saved = null, frozen = null;
    const stats = { bakes: 0, casters: 0, skipped: [] };

    let patched = false;
    if (window.HIL_LINEAR) {
        const C = THREE.ShaderChunk, src = C.lights_fragment_begin, at = src.indexOf('directionalLightShadow = directionalLightShadows[ i ];');
        const call = 'RE_Direct( directLight,', cut = at < 0 ? -1 : src.indexOf(call, at), start = 'vec3 geometryPosition = - vViewPosition;';
        const endCall = src.indexOf(';', cut) + 1, f = n => Number(n).toFixed(4), S = 'directionalLightShadows[ 1 ]';
        if (cut > 0 && src.includes(start)) {
            // le luci direzionali con ombra sono 3 solo con questa accesa (principale, questa, persone: PeopleShadows.js). Il suo colore porta dei dati: metà
            // larghezza e metà lunghezza della pista, e la luce di sala (1 sera, 0,7 giorno, 0 no); di giorno la sua direzione è quella delle vetrate
            const shadow = `( receiveShadow && vDirectionalShadowCoord[ 1 ].w > 0.0 ? getShadow( directionalShadowMap[ 1 ], ${S}.shadowMapSize, ${S}.shadowIntensity, ${S}.shadowBias, ${S}.shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0 )`;
            C.lights_fragment_begin = (src.slice(0, cut) + `#if HIL_HALL && UNROLLED_LOOP_INDEX == 0
			directLight.color *= hilHall > 0.5 ? mix( 1.0, ${f(CFG.main)}, hilHall > 0.9 ? hilOut : 0.0 ) : ( directLight.visible ? ${shadow} : 1.0 );
		#endif
		#if HIL_HALL && UNROLLED_LOOP_INDEX == 1
			directLight.visible = hilOut > 0.0;
			if ( directLight.visible ) {
				vec3 hilL = vec3( 0.0, ${f(CFG.height)}, 0.0 ) - hilPos, hilC;
				if ( hilHall > 0.9 ) {
					float hilD = length( hilL ) / ${f(CFG.reach)};
					directLight.direction = normalize( mat3( viewMatrix ) * hilL );
					hilC = vec3( ${CFG.tint.map(f).join(', ')} ) * ( ${f(CFG.power)} * hilOut * mix( ${f(CFG.up)}, 1.0, smoothstep( ${f(CFG.height+1)}, ${f(CFG.height*0.3)}, hilPos.y ) ) / ( 1.0 + hilD * hilD ) );
				} else {
					vec3 hilN = directionalLights[ 1 ].direction * mat3( viewMatrix );
					vec2 hilW = hilN.xz;
					float hilD = max( 0.0, dot( abs( hilW ), directionalLights[ 1 ].color.xy ) + 8.0 - dot( hilPos.xz, hilW ) ) / ${f(CFG.dayReach)};
					directLight.direction = directionalLights[ 1 ].direction;
					hilC = vec3( ${CFG.day.map(f).join(', ')} ) * ( ${f(CFG.dayPower)} * mix( 1.0, ${f(CFG.dayTop)}, smoothstep( 0.6, 0.9, hilN.y ) ) * mix( 1.0, ${f(CFG.dayOutLight)}, hilOff ) / ( 1.0 + hilD * hilD ) );
				}
				directLight.color = hilC * ${shadow};
				vec3 hilSpec = reflectedLight.directSpecular;
				` + src.slice(cut, endCall) + `
				reflectedLight.directSpecular = mix( hilSpec, reflectedLight.directSpecular, ${f(CFG.gloss)} );
			}
		#else
		` + src.slice(cut, endCall) + `
		#endif` + src.slice(endCall)).replace(start, start + `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
	#define HIL_HALL 1
	float hilHall = directionalLights[ 1 ].color.z;
	vec3 hilPos = ( geometryPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );
	bool hilDay = hilHall > 0.5 && hilHall < 0.9;
	float hilEdge = length( max( abs( hilPos.xz ) - directionalLights[ 1 ].color.xy, 0.0 ) );
	float hilOff = smoothstep( 0.1, 4.0, hilEdge );
	float hilOut = hilDay ? 1.0 : step( 0.5, hilHall ) * smoothstep( 0.1, 1.6, hilEdge );
	float hilDiffuse = hilDay ? mix( ${f(CFG.dayDiffuse)}, ${f(CFG.dayHigh)}, smoothstep( 4.0, 9.0, hilPos.y ) ) * mix( 1.0, ${f(CFG.dayOutDiffuse)}, hilOff * ( 1.0 - smoothstep( 5.0, 9.0, hilPos.y ) ) ) : mix( 1.0, ${f(CFG.diffuse)} * mix( ${f(CFG.low)}, 1.0, smoothstep( 0.0, 5.0, hilPos.y ) ), hilOut );
#else
	#define HIL_HALL 0
#endif`);
            C.lights_fragment_end = `#if HIL_HALL
	#if defined( RE_IndirectDiffuse )
		irradiance *= hilDiffuse;
		iblIrradiance *= hilDiffuse;
	#endif
	#if defined( RE_IndirectSpecular )
		radiance *= mix( 1.0, hilDiffuse, 0.6 );
	#endif
#endif
` + C.lights_fragment_end;
            patched = true;
        } else console.warn('ArenaShadows: shader delle luci direzionali cambiato, niente ombre sugli spalti');
    }

    function sync(o) {
        on = !!(patched && o.preset.shadows && o.preset.id === 'high');
        if (on && !light) {
            light = new THREE.DirectionalLight(0xffffff, 1);
            light.name = 'arena_shadow';
            light.castShadow = true;
            light.shadow.mapSize.set(CFG.size, CFG.size);
            light.shadow.autoUpdate = false;
            light.shadow.needsUpdate = true;
            o.scene.add(light, light.target);               // dopo la principale: deve avere indice 1
        }
        if (!light) return;
        light.visible = on;
        hall = o.outdoor ? 0 : o.night ? 1 : 0.7;
        windows = hall === 0.7 ? o.windows : null;
        dirty = 3;
    }

    const box = new THREE.Box3(), one = new THREE.Box3(), size = new THREE.Vector3(), v = new THREE.Vector3();
    const solid = o => {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        return m && !m.isMeshBasicMaterial && !m.isShaderMaterial && !m.transparent && !(m.transmission > 0) && !(m.alphaTest > 0.3);
    };
    // copertura, pareti e pavimenti no: la luce arriva da dentro il palazzetto, sotto il tetto
    function casts(o) {
        if (o.isSkinnedMesh) return true;
        if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); one.copy(o.boundingBox); }
        else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox); }
        one.applyMatrix4(o.matrixWorld).getSize(size);
        const long = Math.max(size.x, size.z), thin = Math.min(size.x, size.z);
        if (size.y < 0.03 || one.min.y > CFG.top) return false;
        if (one.max.y > CFG.top && long > 10) return false;
        if (one.max.y > 3.5 && thin < 1.2 && long > 12) return false;
        return true;
    }
    function collect(o) {
        const list = [];
        box.makeEmpty(); stats.skipped.length = 0;
        const walk = (n, person) => {
            if (!n.visible) return;
            if (n.isMesh && n.geometry && solid(n)) {
                n.receiveShadow = true;
                if (casts(n)) { list.push(n); if (!person && !n.isSkinnedMesh) box.union(one); }
                else stats.skipped.push([n.name || n.geometry.type, +size.x.toFixed(1), +size.y.toFixed(1), +size.z.toFixed(1), +one.min.y.toFixed(1)]);
            }
            for (const c of n.children) walk(c, person);
        };
        walk(o.arena, false);
        o.people.forEach(p => { if (p) walk(p, true); });
        return list;
    }
    // la camera d'ombra: di sera al coperto dai fari sopra il centro pista verso il basso (con un campo così largo i
    // texel sono uniformi sul pavimento), di giorno dalle vetrate, all'aperto dalla direzione della luce principale
    const ortho = new THREE.OrthographicCamera(), persp = new THREE.PerspectiveCamera();
    function aim(o) {
        const s = light.shadow, R = o.rink;
        box.min.set(Math.max(box.min.x, -R.x - 26), 0, Math.max(box.min.z, -R.y - 26));
        box.max.set(Math.min(box.max.x, R.x + 26), CFG.top + 1, Math.min(box.max.z, R.y + 26));
        const hx = Math.max(R.x + 2, -box.min.x, box.max.x), hz = Math.max(R.y + 2, -box.min.z, box.max.z);
        light.color.setRGB(R.x, R.y, hall, THREE.ColorManagement.workingColorSpace);
        light.intensity = 1; light.target.position.set(0, 0, 0);
        s.radius = CFG.radius; s.normalBias = CFG.normalBias;
        if (hall && !windows) {
            light.position.set(0, CFG.height, 0);
            light.updateMatrixWorld(); light.target.updateMatrixWorld();
            persp.up.set(0, 0, -1);
            persp.fov = 2 * Math.atan(hz * 1.05 / CFG.height) * 180 / Math.PI; persp.aspect = hx / hz; persp.near = 2; persp.far = Math.hypot(CFG.height, hx, hz) + 2;
            persp.updateProjectionMatrix();
            s.camera = persp; s.bias = -0.00004;
            return;
        }
        const c = s.camera = ortho;
        s.bias = CFG.bias;
        if (windows) { light.position.copy(windows).normalize().multiplyScalar(70); s.radius = CFG.dayRadius; }
        else light.position.copy(o.main.position).sub(o.main.target.position).normalize().multiplyScalar(70);
        light.updateMatrixWorld(); light.target.updateMatrixWorld();
        c.up.set(0, 0, -1);
        c.position.copy(light.position); c.lookAt(0, 0, 0); c.updateMatrixWorld(true);
        const inv = c.matrixWorld.clone().invert(), lim = new THREE.Vector3();
        let near = 1e9, far = 0;
        for (let i = 0; i < 8; i++) {
            v.set(i & 1 ? hx : -hx, i & 2 ? CFG.top + 1 : 0, i & 4 ? hz : -hz).applyMatrix4(inv);
            lim.x = Math.max(lim.x, Math.abs(v.x)); lim.y = Math.max(lim.y, Math.abs(v.y)); near = Math.min(near, -v.z); far = Math.max(far, -v.z);
        }
        c.left = -lim.x; c.right = lim.x; c.bottom = -lim.y; c.top = lim.y; c.near = Math.max(0.5, near - 2); c.far = far + 2;
        c.updateProjectionMatrix();
    }

    // Quando serve, per un fotogramma le mappe d'ombra degli altri restano quelle di prima e si disegna questa
    function begin(o) {
        if (!on || !light || !o.arena) return;
        const staff = o.people[0], k = [o.arena.id, o.arena.children.length, o.people.length, staff ? staff.id : 0].join('|');
        if (k !== key) { key = k; dirty = 3; }
        // dopo un'esultanza: l'ombra si rifà quando il pubblico si è riseduto
        if (wild && !o.cheering) dirty = Math.max(dirty, 90);
        wild = !!o.cheering;
        if (!dirty || --dirty || !o.main.shadow.map) { if (!dirty && !o.main.shadow.map) dirty = 1; return; }
        o.scene.updateMatrixWorld();
        const list = collect(o);
        aim(o);
        saved = []; frozen = [];
        o.scene.traverse(n => {
            if (n.isLight) { if (n !== light && n.shadow && n.castShadow) { frozen.push([n.shadow, n.shadow.autoUpdate]); n.shadow.autoUpdate = false; } }
            else if (n.castShadow) { saved.push([n, true]); n.castShadow = false; }
        });
        list.forEach(n => { saved.push([n, false]); n.castShadow = true; });
        light.shadow.needsUpdate = true;
        stats.bakes++; stats.casters = list.length;
    }
    function end() {
        if (!saved) return;
        // prima tutti spenti, poi di nuovo accesi quelli che lo erano
        saved.forEach(([n, c]) => { if (!c) n.castShadow = false; });
        saved.forEach(([n, c]) => { if (c) n.castShadow = true; });
        frozen.forEach(([s, a]) => { s.autoUpdate = a; });
        saved = frozen = null;
    }
    window.HIL_ARENASHADOW = { sync, begin, end, CFG, stats, refresh() { dirty = 2; }, get light() { return light; }, get active() { return on; } };
})();
