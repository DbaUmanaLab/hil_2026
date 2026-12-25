// --- src/game/People.js ---
// Varietà delle persone in palazzetto:
//  - pubblico: uomini e donne, capelli di colori e tagli diversi, qualche calvo, barba/baffi;
//    il 10% tifa per gli ospiti, il resto per la squadra di casa; alcuni indossano la maglia o la
//    felpa (colore + logo) della squadra, altri sventolano una bandierina con i suoi colori;
//  - giocatori: altezza e peso diversi, qualcuno con barba e/o baffi, nazionalità.
// Script classico: usa a runtime THREE, TEAM_DATA, CLUB_ROSTERS e matchConfig dello script principale
// di index.html, e le teste modellate di src/game/Heads.js (window.HIL_HEADS).
(function () {
    'use strict';

    // ---------- casualità deterministica (stesso giocatore = stesso aspetto a ogni partita)
    function hash(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function rng(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function pickWeighted(list, r) {
        const tot = list.reduce((s, it) => s + it[1], 0);
        let x = r * tot;
        for (const it of list) { if ((x -= it[1]) < 0) return it[0]; }
        return list[list.length - 1][0];
    }

    // ---------- barba e baffi (le teste sono in src/game/Heads.js)
    const FACIAL_HAIR = ['beard', 'mustache', 'full'];
    function normFacialHair(v) {
        v = String(v || '').toLowerCase();
        if (v === 'stubble' || v === 'rasata') return 'stubble';
        if (v === 'both' || v === 'entrambi' || v === 'full') return 'full';
        if (v === 'beard' || v === 'barba') return 'beard';
        if (v === 'mustache' || v === 'moustache' || v === 'baffi') return 'mustache';
        return 'none';
    }

    // =====================================================================
    // GIOCATORI
    // =====================================================================
    function findPlayerInfo(clubId, num, name) {
        const club = window.CLUB_ROSTERS ? CLUB_ROSTERS[clubId] : (TEAM_DATA.rosters[clubId]);
        if (!club) return null;
        const all = [club.goalie, ...(club.backupGoalies || []), ...[].concat(...(club.lines || [])), ...(club.reserves || [])].filter(Boolean);
        return all.find(p => String(p.num) === String(num) && p.name === name) || all.find(p => p.name === name) || null;
    }

    // Tratti di un giocatore: i campi facoltativi di teams.json (nat, gender, height, weight, facialHair,
    // face = variante della testa, hairColor = "#rrggbb") hanno la precedenza; quelli mancanti sono
    // generati in modo stabile dal nome.
    const isFemale = g => /^(f|female|donna|femmina)$/i.test(String(g || ''));
    function playerTraits(clubId, info, isGoalie) {
        info = info || {};
        const r = rng(hash(`${clubId}|${info.num || ''}|${info.name || ''}|${info.first || ''}`));
        const country = (TEAM_DATA.countries && TEAM_DATA.countries[clubId]) || 'IT';
        const female = isFemale(info.gender);
        const height = +info.height || Math.round(female
            ? 156 + (r() + r() + r()) / 3 * 22 + (isGoalie ? 2 : 0)                                         // 156–178 cm
            : 167 + (r() + r() + r()) / 3 * 27 + (isGoalie ? 2 : 0));                                        // 167–196 cm, media ~181
        const bmi = (female ? 20 : 21.5) + (r() + r()) / 2 * 5.5;
        const weight = +info.weight || Math.round(bmi * Math.pow(height / 100, 2));
        const fr = r();
        let facialHair = female ? 'none' : info.facialHair != null ? normFacialHair(info.facialHair)
            : (fr < 0.06 ? 'beard' : fr < 0.11 ? 'mustache' : fr < 0.17 ? 'full' : 'none');               // pochi: ~17%
        // volto: variante della testa modellata (pelle, forma), colore di capelli e sopracciglia;
        // chi non ha barba né baffi a volte ha la barba di qualche giorno
        const fi = r();
        const H = window.HIL_HEADS;
        let head = H ? H.pick(female ? 'f' : 'm', 'young', fi) : 0;
        if (H && info.face && H.findVariant) {
            const i = H.findVariant(info.face);
            if (H.variantInfo(i).id === info.face) head = i;
        }
        const hr = r();
        const hairHex = /^#?[0-9a-f]{6}$/i.test(String(info.hairColor || '')) ? parseInt(String(info.hairColor).replace('#', ''), 16) : null;
        const hair = hairHex != null ? hairHex : pickWeighted(HAIR_COLORS_YOUNG, hr);
        let stubble = !female && r() < 0.3;
        // barba scritta nel file: "stubble" è la barba di qualche giorno, gli altri valori la escludono
        if (info.facialHair != null && !female) { stubble = facialHair === 'stubble'; if (stubble) facialHair = 'none'; }
        return { nat: String(info.nat || country).toUpperCase(), female, height, weight, facialHair, head, hair, stubble };
    }

    function traitsOf(clubId, num, name, isGoalie) {
        return playerTraits(clubId, findPlayerInfo(clubId, num, name), isGoalie);
    }

    // Capelli dei giocatori: la cuffia della variante finisce all'attaccatura, tutta nascosta dal casco;
    // qui scende sulla nuca e un poco sulle tempie (davanti alle orecchie), così sotto casco e maschera si vedono.
    // Sistema della testa: davanti +X (naso), alto +Y, lati ±Z. Leggermente gonfiata per non toccare la pelle.
    const playerHairCache = {};
    function playerHairGeometry(variant, radius) {
        const key = variant + '|' + Math.round(radius * 10000);
        if (playerHairCache[key]) return playerHairCache[key];
        const g = HEADS().hairGeometry(variant, radius).clone();
        const p = g.attributes.position;
        const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
        for (let i = 0; i < p.count; i++) {
            let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            const back = sm(0.0, -0.09 * radius / 0.128, x);              // 0 davanti, 1 sulla nuca
            const low = sm(0.06 * radius / 0.128, -0.04 * radius / 0.128, y);  // solo il bordo basso
            const side = sm(0.05, 0.1, Math.abs(z) / radius) * sm(0.03 * radius / 0.128, -0.02 * radius / 0.128, x) * (1 - back);
            y -= (0.07 * back + 0.035 * side) * low * radius / 0.128;
            const k = 1.03;
            p.setXYZ(i, x * k, y, z * k);
        }
        g.computeVertexNormals();
        g.computeBoundingSphere();
        playerHairCache[key] = g;
        return g;
    }

    // Applica altezza, corporatura e volto al modello creato da createSkater()
    function applySkaterLook(sk) {
        if (!sk || sk.isRef || !sk.mesh) return;
        const t = traitsOf(sk.clubId, sk.jerseyNum, sk.playerName, sk.isGoalie);
        sk.traits = t;
        sk.nationality = t.nat;
        // altezza: tutto il modello in scala (piedi a terra, stecca compresa)
        const h = clamp(t.height / 181, 0.86, 1.1);
        sk.mesh.scale.setScalar(h);
        // peso: busto, braghe e cosce più o meno larghi a parità di altezza
        const bmi = t.weight / Math.pow(t.height / 100, 2);
        const w = clamp(Math.sqrt(bmi / 24), 0.88, 1.15);
        const wl = 1 + (w - 1) * 0.7;
        if (sk.jerseyBones) {
            // maglia modellata con la pelle (src/game/PlayerKit.js): si allargano le ossa di busto e bacino
            sk.jerseyBones[0].scale.set(w, 1, 1 + (w - 1) * 0.85);
            sk.jerseyBones[5].scale.set(w, 1, 1 + (w - 1) * 0.85);
        } else if (sk.torsoMesh) sk.torsoMesh.scale.set(w, 1, 1 + (w - 1) * 0.85);
        if (sk.shortsMesh) sk.shortsMesh.scale.set(w, 1, w);
        [sk.leftLegPivot, sk.rightLegPivot].forEach(lp => { if (lp && lp.children[0]) lp.children[0].scale.set(wl, 1, wl); });
        [sk.leftArmPivot, sk.rightArmPivot].forEach(ap => {
            if (!ap) return;
            if (ap.userData.baseX == null) ap.userData.baseX = ap.position.x;
            ap.position.x = ap.userData.baseX * (1 + (w - 1) * 0.9);
        });
        // volto (il portiere ha la maschera: niente barba)
        if (sk.headMesh) {
            const facial = sk.isGoalie ? 'none' : t.facialHair !== 'none' ? t.facialHair : (t.stubble ? 'stubble' : 'none');
            const v = applyHead(sk.headMesh, { variant: t.head, facial, hair: t.hair });
            // capelli corti sotto casco e maschera (nuca, tempie, fori della maschera), giocatori e portieri:
            // cuffia della variante come per il pubblico, figlia della testa così ne segue posizione e scala
            if (v != null && HEADS()) {
                let cap = sk.headMesh.userData.hairCap;
                if (!cap) {
                    cap = new THREE.Mesh();
                    cap.castShadow = false;
                    sk.headMesh.add(cap);
                    sk.headMesh.userData.hairCap = cap;
                }
                cap.geometry = playerHairGeometry(v, headRadius(sk.headMesh));
                cap.material = colorMat(t.hair, 0.85);
            }
        }
    }

    // =====================================================================
    // PUBBLICO
    // =====================================================================
    const GUEST_FAN_RATIO = 0.1;
    const FEMALE_RATIO = 0.5;
    const HAIR_COLORS = [
        [0x15100d, 20], [0x2a1d14, 30], [0x4a3020, 18], [0x7a5532, 10],
        [0xc9a464, 9], [0x8e3b1c, 5], [0x8d8d8d, 6], [0xd8d6d0, 2]
    ];
    const HAIR_COLORS_YOUNG = HAIR_COLORS.filter(c => c[0] !== 0x8d8d8d && c[0] !== 0xd8d6d0);

    const matCache = {};
    function colorMat(hex, roughness = 0.8, side) {
        const key = hex + '|' + roughness + '|' + (side || 0);
        if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ color: hex, roughness, side: side || THREE.FrontSide });
        return matCache[key];
    }
    const geoCache = {};
    function geo(key, make) { return geoCache[key] || (geoCache[key] = make()); }

    // =====================================================================
    // TESTE MODELLATE (giocatori, arbitri, pubblico, cronometristi, staff)
    // Teste MakeHuman (src/game/Heads.js): una variante per sesso, età, etnia e forma del volto,
    // con la sua pelle; barba, baffi e sopracciglia tinti col colore dei capelli. Stesso sistema di
    // riferimento della vecchia sfera (volto verso +X, calotta a y = +raggio), quindi chi costruisce
    // i personaggi crea una testa qualsiasi del raggio voluto e poi chiama applyHead().
    // =====================================================================
    const HEADS = () => window.HIL_HEADS;

    // pubblico: dettaglio ridotto tranne che con la grafica al massimo; tutti ridotti con la grafica bassa
    function headLod(crowd) {
        const id = typeof getActiveQualityPreset === 'function' ? getActiveQualityPreset().id : 'medium';
        if (id === 'low') return 'lo';
        return crowd && id !== 'high' ? 'lo' : 'hi';
    }

    function headRadius(head) {
        if (!head.userData.headRadius) {
            const g = head.geometry;
            head.userData.headRadius = (g && g.userData.hilHead && g.userData.hilHead.radius) || (g && g.parameters && g.parameters.radius) || 0.14;
        }
        return head.userData.headRadius;
    }

    // tono della pelle della variante (collo, mani, braccia e gambe scoperte)
    function skinMaterial(variant) {
        return colorMat(HEADS().variantInfo(variant).skin, 0.6);
    }

    // Dà alla testa la geometria e il materiale di una variante. Restituisce la variante (o null).
    // opts: { variant (se manca si sceglie con female/age/u), female, age: 'young'|'adult'|'any', u,
    //         facial: 'none'|'stubble'|'beard'|'mustache'|'full', hair: colore dei capelli, crowd }
    // head.userData.skinMat (facoltativo): materiale della pelle del personaggio, intonato al volto.
    function applyHead(head, opts = {}) {
        if (!head || !HEADS()) return null;
        const H = HEADS();
        const v = opts.variant != null ? opts.variant : H.pick(opts.female ? 'f' : 'm', opts.age || 'adult', opts.u);
        const old = head.geometry;
        head.geometry = H.geometry(v, headRadius(head), headLod(opts.crowd));
        if (old && old !== head.geometry && !(old.userData && old.userData.hilHead)) old.dispose();
        head.material = H.material(v, { facial: opts.facial || 'none', hair: opts.hair });
        head.userData.headVariant = v;
        if (head.userData.skinMat) head.userData.skinMat.color.setHex(H.variantInfo(v).skin);
        return v;
    }

    // Calotte dei capelli, cappellini e cuffie erano pensati per la vecchia sfera, con gli occhi molto
    // più in alto di una testa vera: le calotte sferiche (spicchio che parte dall'alto e scende poco
    // sotto l'equatore) diventano la cuffia di capelli della variante, con l'attaccatura sopra fronte e
    // orecchie; gli altri oggetti (cappellini, capelli lunghi, frangia dei calvi) si stringono ai lati
    // sul cranio. Una volta sola per oggetto.
    function isHairCap(o) {
        const p = o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters;
        return !!p && p.thetaStart === 0 && p.phiLength > 6.2 && p.thetaLength > 0.45 * Math.PI && p.thetaLength < 0.7 * Math.PI;
    }
    function fitToSkull(head, objs) {
        if (!head || head.userData.headVariant == null || !HEADS()) return;
        const v = head.userData.headVariant;
        const sk = HEADS().variantInfo(v).skull;   // [semi-profondità, calotta, semi-larghezza, centro]
        const k = clamp(sk[2] + 0.1, 0.8, 1);
        // asse laterale della testa nel suo gruppo: Z se non è ruotata, X se è girata di 90°
        const lat = new THREE.Vector3(0, 0, 1).applyQuaternion(head.quaternion);
        const ax = Math.abs(lat.x) > Math.abs(lat.z) ? 'x' : 'z';
        objs.forEach(o => {
            if (!o || o === head || o.userData.skullFit) return;
            o.userData.skullFit = true;
            if (isHairCap(o)) {
                o.geometry = HEADS().hairGeometry(v, headRadius(head));   // la sfera può essere condivisa: non si libera
                o.position.copy(head.position);
                o.quaternion.copy(head.quaternion);
                o.scale.copy(head.scale);
                return;
            }
            o.scale[ax] *= k;
            o.position[ax] *= k;
        });
    }
    // Geometria della testa di riferimento (prima di applyHead): uomo, o donna, giovane
    function makeHeadGeometry(radius, female) {
        if (!HEADS()) return new THREE.SphereGeometry(radius, 16, 12);
        return HEADS().geometry(HEADS().pick(female ? 'f' : 'm', 'young', 0), radius, headLod(false));
    }

    // =====================================================================
    // CORPI MODELLATI (pubblico, cronometristi, staff in panchina)
    // I costruttori dei palazzetti fanno busto, maniche e gambe con cilindri dritti. upgradeBody()
    // ne sostituisce le geometrie con profili anatomici (lathe a sezione ellittica come i giocatori):
    // bacino, vita, petto, spalle arrotondate; braccia con deltoide, bicipite, gomito, avambraccio
    // e polso; gambe con coscia, ginocchio, polpaccio e caviglia; collo e scarpe. Gerarchia,
    // animazioni e materiali (maglie e felpe col logo comprese) restano quelli originali: le UV
    // seguono la stessa convenzione di CylinderGeometry (u = angolo da +Z verso +X, v dal basso).
    // Le geometrie sono condivise fra tutte le persone con le stesse misure.
    // =====================================================================
    function bodyDetail() {
        const low = typeof getActiveQualityPreset === 'function' && getActiveQualityPreset().id === 'low';
        return low ? { seg: 12, sm: 10, low } : { seg: 20, sm: 18, low };
    }

    // profile: [y, raggio in profondità (asse frontale), raggio in larghezza], dal basso verso l'alto.
    // front '+x': profondità lungo X (pubblico, cronometristi); '-z': lungo Z (staff in panchina).
    // closeBottom / closeTop chiudono le estremità con un punto sull'asse.
    function ellipticLathe(profile, seg, smoothN, front, closeBottom, closeTop) {
        let pts = profile;
        if (smoothN > 0) {
            const c = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(p[1], p[0], p[2])));
            pts = c.getPoints(smoothN).map(p => [p.y, Math.max(0, p.x), Math.max(0, p.z)]);
        }
        if (closeBottom) pts = [[pts[0][0] - 0.004, 0, 0]].concat(pts);
        if (closeTop) pts = pts.concat([[pts[pts.length - 1][0] + 0.004, 0, 0]]);
        const ymin = pts[0][0], ymax = pts[pts.length - 1][0];
        const pos = [], uv = [], idx = [];
        // righe dall'alto verso il basso, come CylinderGeometry
        for (let j = pts.length - 1; j >= 0; j--) {
            const [y, rd, rw] = pts[j];
            for (let i = 0; i <= seg; i++) {
                const u = i / seg, a = u * Math.PI * 2;
                const s = Math.sin(a), c = Math.cos(a);
                // '-z' è '+x' ruotato di 90° attorno a Y (non specchiato: le facce restano verso l'esterno);
                // in entrambi u = 0.25 è il davanti e u = 0 il fianco destro
                if (front === '-z') pos.push(rw * c, y, -rd * s);
                else pos.push(rd * s, y, rw * c);
                uv.push(u, (y - ymin) / (ymax - ymin || 1));
            }
        }
        const rows = pts.length;
        for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) {
            const a = j * (seg + 1) + i, b = a + seg + 1, c = b + 1, d = a + 1;
            idx.push(a, b, d, b, c, d);
        }
        const g = new THREE.BufferGeometry();
        g.setIndex(idx);
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        // cucitura: prima e ultima colonna con la stessa normale
        const n = g.attributes.normal, t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
        for (let j = 0; j < rows; j++) {
            const i0 = j * (seg + 1), i1 = i0 + seg;
            t1.fromBufferAttribute(n, i0).add(t2.fromBufferAttribute(n, i1)).normalize();
            n.setXYZ(i0, t1.x, t1.y, t1.z); n.setXYZ(i1, t1.x, t1.y, t1.z);
        }
        g.computeBoundingSphere();
        return g;
    }

    const mm = v => Math.round(v * 1000);

    // profilo del busto: [t dal basso (0..1), profondità, larghezza] in multipli del raggio medio;
    // spalle larghe e quasi piatte (trapezio) fino al perno delle braccia, così il deltoide si raccorda al busto
    function torsoProfile(female) {
        return female ? [
                [0.0, 0.74, 0.98], [0.16, 0.74, 0.97], [0.36, 0.66, 0.8], [0.52, 0.74, 0.86],
                [0.64, 0.86, 0.92], [0.78, 0.76, 0.97], [0.88, 0.66, 0.98], [0.935, 0.56, 0.94], [0.97, 0.42, 0.6], [1.0, 0.26, 0.3]
            ] : [
                [0.0, 0.72, 0.93], [0.16, 0.73, 0.93], [0.36, 0.71, 0.88], [0.56, 0.78, 0.97],
                [0.72, 0.8, 1.03], [0.84, 0.74, 1.06], [0.91, 0.66, 1.06], [0.95, 0.56, 1.0], [0.98, 0.42, 0.66], [1.0, 0.27, 0.32]
            ];
    }
    // profondità e larghezza (in multipli di R) all'altezza t, interpolate linearmente
    function torsoAt(female, t) {
        const P = torsoProfile(female);
        t = clamp(t, 0, 1);
        for (let i = 1; i < P.length; i++) {
            if (t <= P[i][0]) {
                const a = P[i - 1], b = P[i], f = (t - a[0]) / (b[0] - a[0]);
                return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
            }
        }
        return [P[P.length - 1][1], P[P.length - 1][2]];
    }

    // busto centrato come il cilindro originale (altezza h, raggio medio R)
    function torsoGeometry(rTop, rBottom, h, female, front) {
        const D = bodyDetail();
        const key = ['torso', mm(rTop), mm(rBottom), mm(h), female ? 'f' : 'm', front, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const R = (rTop + rBottom) / 2, y = t => -h / 2 + t * h;
            const P = torsoProfile(female);
            return ellipticLathe(P.map(([t, d, w]) => [y(t), d * R, w * R]), D.seg, D.sm, front, true, true);
        });
    }

    // braccio appeso al perno della spalla (y = 0), lungo len (la manica originale era di len, centrata a -len/2)
    function armGeometry(r, len, front) {
        const D = bodyDetail();
        const key = ['arm', mm(r), mm(len), front, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const k = r / 0.062, L = len / 0.42;
            // [y, raggio] (y verso il basso), la sezione è un filo più stretta in profondità.
            // In cima il deltoide: una cupola centrata sul perno, che ruotando resta al suo posto (snodo a sfera)
            const P = [[-0.425, 0.035], [-0.405, 0.037], [-0.34, 0.044], [-0.28, 0.048], [-0.232, 0.042],
                [-0.19, 0.045], [-0.125, 0.05], [-0.065, 0.055], [-0.025, 0.059], [0.008, 0.058],
                [0.024, 0.051], [0.034, 0.037], [0.041, 0.016]];
            return ellipticLathe(P.map(([y, rr]) => [y * L, rr * k * 0.92, rr * k]), Math.max(10, D.seg - 6), D.sm, front, true, true);
        });
    }

    // braccio con le ossa (busto = 0, braccio = armBone): il deltoide resta sul busto, il resto segue il braccio.
    // Pesi: sopra il perno tutto busto, sotto ~6 cm tutto braccio; in mezzo una sfumatura morbida
    function skinnedArmGeometry(r, len, front, armBone) {
        const D = bodyDetail();
        const key = ['armSk', mm(r), mm(len), front, armBone, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const g = armGeometry(r, len, front).clone();
            const pos = g.attributes.position, n = pos.count, k = r / 0.062;
            const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
            const y0 = -0.07 * k, y1 = 0.025 * k;
            for (let i = 0; i < n; i++) {
                const t = clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1), wb = t * t * (3 - 2 * t);
                si[i * 4] = 0; si[i * 4 + 1] = armBone;
                sw[i * 4] = wb; sw[i * 4 + 1] = 1 - wb;
            }
            g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
            g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
            return g;
        });
    }

    // gamba verticale intera (in piedi), centrata come il cilindro: caviglia in basso, anca in alto
    function standingLegGeometry(r, h, front) {
        const D = bodyDetail();
        const key = ['legS', mm(r), mm(h), front, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const k = r / 0.085;
            const P = [[0.0, 0.043], [0.06, 0.047], [0.2, 0.066], [0.3, 0.064], [0.44, 0.055], [0.5, 0.058],
                [0.58, 0.072], [0.74, 0.083], [0.9, 0.09], [1.0, 0.088]];
            return ellipticLathe(P.map(([t, rr]) => [-h / 2 + t * h, rr * k * 0.96, rr * k]), Math.max(10, D.seg - 6), D.sm, front, true, true);
        });
    }

    // coscia (seduti): il cilindro originale è ruotato di 90° su Z, quindi -Y locale = ginocchio (avanti)
    function thighGeometry(r, h, front) {
        const D = bodyDetail();
        const key = ['thigh', mm(r), mm(h), front, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const k = r / 0.085;
            const P = [[0.0, 0.062], [0.08, 0.066], [0.3, 0.078], [0.65, 0.088], [0.9, 0.092], [1.0, 0.088]];
            return ellipticLathe(P.map(([t, rr]) => [-h / 2 + t * h, rr * k, rr * k * 0.95]), Math.max(10, D.seg - 6), D.sm, front, true, true);
        });
    }

    // polpaccio (seduti): caviglia in basso, ginocchio in alto
    function calfGeometry(r, h, front) {
        const D = bodyDetail();
        const key = ['calf', mm(r), mm(h), front, D.low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const k = r / 0.075;
            const P = [[0.0, 0.042], [0.08, 0.045], [0.35, 0.062], [0.62, 0.07], [0.85, 0.064], [0.94, 0.066], [1.0, 0.07]];
            return ellipticLathe(P.map(([t, rr]) => [-h / 2 + t * h, rr * k, rr * k * 0.95]), Math.max(10, D.seg - 6), D.sm, front, true, true);
        });
    }

    function neckGeometry(r) {
        const D = bodyDetail();
        return geo('neck_' + mm(r) + (D.low ? '_lo' : '_hi'), () => {
            const g = new THREE.CylinderGeometry(r * 0.92, r, 0.11, D.low ? 8 : 14, 1, true);
            return g;
        });
    }

    const isCyl = m => m && m.isMesh && m.geometry && m.geometry.type === 'CylinderGeometry';

    // root: radice della persona; bodyPivot: gruppo del busto; arms: gruppi delle braccia
    // opts: { female, front: '+x' | '-z', skinMat, shoes: false (niente scarpe, chi mette i pattini), shoeStyle: 'dress', random }
    function upgradeBody(root, bodyPivot, arms, opts = {}) {
        if (!root || !bodyPivot || root.userData.bodyUpgraded) return;
        root.userData.bodyUpgraded = true;
        const front = opts.front || '+x';
        const swap = (mesh, g) => { const old = mesh.geometry; mesh.geometry = g; if (old.type === 'CylinderGeometry') old.dispose(); };

        // busto
        const torso = bodyPivot.children.find(isCyl);
        // parti del corpo per l'abbigliamento (applyOutfit / dressStaff); lato destro = +Z (+x) o +X (-z)
        const sideOf = o => ((front === '-z' ? o.position.x : o.position.z) >= 0 ? 1 : -1);
        const parts = root.userData.bodyParts = { front, torso: torso || null, sleeves: [], legs: [] };
        if (torso) {
            const p = torso.geometry.parameters;
            const R = (p.radiusTop + p.radiusBottom) / 2;
            const tOf = y => (y - torso.position.y) / p.height + 0.5;
            // fasce (cilindri bassi attorno al busto) e colletti (scatole sul petto) seguono la nuova sagoma
            bodyPivot.children.forEach(c => {
                if (c === torso || !c.isMesh) return;
                const [d, w] = torsoAt(!!opts.female, tOf(c.position.y));
                if (isCyl(c) && c.geometry.parameters.height < 0.2 && c.geometry.parameters.radiusTop >= R * 0.95) {
                    const rb = c.geometry.parameters.radiusTop, k = 1.03;
                    if (front === '-z') c.scale.set(w * R * k / rb, 1, d * R * k / rb);
                    else c.scale.set(d * R * k / rb, 1, w * R * k / rb);
                } else if (c.geometry.type === 'BoxGeometry' && front === '+x' && c.position.x > 0.05) {
                    c.position.x = d * R - c.geometry.parameters.width / 2 + 0.012;
                }
            });
            torso.userData.torsoShape = { R, h: p.height, female: !!opts.female, front };
            swap(torso, torsoGeometry(p.radiusTop, p.radiusBottom, p.height, !!opts.female, front));
            // collo, del colore della pelle, fra il busto e la testa
            if (opts.skinMat && !bodyDetail().low) {
                const neck = new THREE.Mesh(neckGeometry(0.052 * (p.radiusTop / 0.2)), opts.skinMat);
                neck.position.set(0, torso.position.y + p.height / 2 + 0.03, 0);
                bodyPivot.add(neck);
            }
        }

        // braccia: la manica diventa un braccio modellato, la mano scende al polso; il perno della spalla
        // si accosta al fianco del busto (prima il braccio pendeva staccato, come un cilindro appeso)
        const ts = torso && torso.userData.torsoShape;
        const skin = !bodyDetail().low && typeof THREE.SkinnedMesh === 'function';
        const skinned = [];
        (arms || []).forEach(a => {
            let sleeve = a.children.find(isCyl);
            if (!sleeve) return;
            if (ts) {
                const [, w] = torsoAt(ts.female, (a.position.y - torso.position.y) / ts.h + 0.5);
                const ax = front === '-z' ? 'x' : 'z', want = (w * ts.R + 0.012) * (opts.torsoScale || 1);
                if (Math.abs(a.position[ax]) > want) a.position[ax] = Math.sign(a.position[ax]) * want;
            }
            const p = sleeve.geometry.parameters;
            const len = p.height;
            if (skin) {
                // come la maglia dei giocatori: la spalla (deltoide) è pesata sul busto e resta attaccata,
                // dal deltoide in giù la manica segue il braccio; nessuna fessura quando il braccio si muove
                const sk = new THREE.SkinnedMesh(skinnedArmGeometry(p.radiusTop, len, front, skinned.length + 1), sleeve.material);
                sk.castShadow = sleeve.castShadow; sk.receiveShadow = sleeve.receiveShadow;
                Object.assign(sk.userData, sleeve.userData);
                a.add(sk);
                a.remove(sleeve);
                if (sleeve.geometry.type === 'CylinderGeometry') sleeve.geometry.dispose();
                sleeve = sk;
                skinned.push(sk);
            } else {
                swap(sleeve, armGeometry(p.radiusTop, len, front));
                sleeve.position.y = 0;
            }
            parts.sleeves.push({ mesh: sleeve, side: sideOf(a) });
        });
        if (skinned.length) {
            // un solo scheletro per persona (busto + le due braccia): una sola texture delle ossa da aggiornare
            const bones = [bodyPivot].concat(skinned.map(m => m.parent));
            root.updateMatrixWorld(true);
            const skel = new THREE.Skeleton(bones);
            skinned.forEach(m => {
                m.bind(skel, m.matrixWorld);
                // sfera di ingombro larga: copre tutte le pose (braccia alzate comprese)
                m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.15, 0), 0.75);
            });
        }

        // gambe
        const r = opts.random || Math.random;
        const legs = root.children.filter(isCyl);
        const shoeSpots = [];
        legs.forEach(leg => {
            const p = leg.geometry.parameters;
            const horizontal = Math.abs(Math.abs(leg.rotation.z) - Math.PI / 2) < 0.3;
            parts.legs.push({ mesh: leg, side: sideOf(leg) });
            if (!horizontal && p.height >= 0.6) parts.standing = true;
            if (horizontal) {
                swap(leg, thighGeometry(Math.max(p.radiusTop, p.radiusBottom), p.height, front));
            } else if (p.height >= 0.6) {
                swap(leg, standingLegGeometry(Math.max(p.radiusTop, p.radiusBottom), p.height, front));
                shoeSpots.push([leg.position.x, leg.position.y - p.height / 2, leg.position.z]);
            } else {
                swap(leg, calfGeometry(Math.max(p.radiusTop, p.radiusBottom), p.height, front));
                shoeSpots.push([leg.position.x, leg.position.y - p.height / 2, leg.position.z]);
            }
        });
        parts.shoeSpots = shoeSpots;
        if (opts.shoes !== false && shoeSpots.length) setShoes(root, opts.shoeStyle === 'dress', r);
    }

    // le due scarpe in un solo mesh (una draw call), geometria condivisa fra chi ha le stesse misure:
    // sneaker (tomaia e suola bianca) o scarpe da città (dress). Richiamabile per cambiarle (staff: dipende dal vestito)
    function setShoes(root, dress, r) {
        const parts = root.userData.bodyParts;
        if (!parts || !parts.shoeSpots || !parts.shoeSpots.length) return;
        const front = parts.front, spots = parts.shoeSpots;
        const [up, so] = dress ? DRESS_SHOES : pickWeighted(SHOE_STYLES, (r || Math.random)());
        const key = 'shoes2_' + front + '_' + spots.map(p => p.map(mm).join(',')).join(';') + '_' + up + '_' + so + (dress ? 'd' : '') + (bodyDetail().low ? '_lo' : '_hi');
        const g = geo(key, () => mergeParts(spots.map(([x, y, z]) => {
            const one = sneakerGeometry(front, up, so, dress).clone();
            one.translate(x, y, z);
            return one;
        })));
        if (parts.shoes) { parts.shoes.geometry = g; return; }
        parts.shoes = new THREE.Mesh(g, SHOE_MAT());
        root.add(parts.shoes);
    }

    // =====================================================================
    // MANI CON LE DITA (pubblico, cronometristi, staff in panchina, arbitri)
    // Palmo, quattro dita in due falangi e pollice sono fusi in una sola geometria condivisa:
    // una mano resta un solo mesh (stesse draw call della vecchia sfera). Con la grafica Bassa
    // le dita sono di un pezzo e con meno poligoni.
    // Sistema locale: dita verso -Y, pollice in avanti (+X), dorso verso l'esterno (+Z * side),
    // l'origine è il centro della vecchia sfera (0.44 sotto la spalla).
    // =====================================================================
    function mergeParts(parts) {
        let nv = 0, ni = 0;
        parts.forEach(p => { nv += p.attributes.position.count; ni += p.index.count; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint16Array(ni);
        // UV e colori dei vertici solo se ce li hanno tutte le parti
        const hasUv = parts.every(p => p.attributes.uv), hasCol = parts.every(p => p.attributes.color);
        const uv = hasUv ? new Float32Array(nv * 2) : null, col = hasCol ? new Float32Array(nv * 3) : null;
        let vo = 0, io = 0;
        parts.forEach(p => {
            pos.set(p.attributes.position.array, vo * 3);
            nor.set(p.attributes.normal.array, vo * 3);
            if (uv) uv.set(p.attributes.uv.array, vo * 2);
            if (col) col.set(p.attributes.color.array, vo * 3);
            const src = p.index.array;
            for (let i = 0; i < src.length; i++) idx[io + i] = src[i] + vo;
            vo += p.attributes.position.count;
            io += src.length;
            p.dispose();
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.setIndex(new THREE.BufferAttribute(idx, 1));
        g.computeBoundingSphere();
        return g;
    }

    // pose: dita piegate (prima e seconda falange) e pollice
    const HAND_POSES = {
        relaxed: { c1: 0.22, c2: 0.38, thumbFwd: 0.55, thumbIn: 0.35 },
        fist:    { c1: 1.35, c2: 1.55, thumbFwd: 1.05, thumbIn: 1.0 },    // impugna l'asta della bandierina
        typing:  { c1: 0.45, c2: 0.55, thumbFwd: 0.7,  thumbIn: 0.5 }
    };
    // index, medio, anulare, mignolo: posizione lungo X, lunghezza, raggio
    const FINGERS = [[0.027, 0.05, 0.0095], [0.009, 0.056, 0.0098], [-0.009, 0.052, 0.0094], [-0.026, 0.041, 0.0086]];

    function handGeometry(side, pose, front, low) {
        const key = ['hand', side, pose, front, low ? 'lo' : 'hi'].join('_');
        return geo(key, () => {
            const P = HAND_POSES[pose] || HAND_POSES.relaxed;
            const parts = [];
            const M = new THREE.Matrix4(), T = new THREE.Matrix4();
            const capsule = (r, len) => low
                ? new THREE.CapsuleGeometry(r, len, 1, 4)
                : new THREE.CapsuleGeometry(r, len, 2, 6);
            // segmento che parte da "base" e scende lungo -Y ruotato di rx (piega verso il palmo) e rz
            const segment = (r, len, base, rx, rz) => {
                const g = capsule(r, len);
                g.translate(0, -len / 2, 0);
                M.makeTranslation(base.x, base.y, base.z)
                    .multiply(T.makeRotationZ(rz))
                    .multiply(new THREE.Matrix4().makeRotationX(rx));
                g.applyMatrix4(M);
                parts.push(g);
                // punta del segmento, per attaccarci il successivo
                return new THREE.Vector3(0, -len, 0).applyMatrix4(M);
            };
            const curl = c => side * c;     // il palmo guarda verso il corpo (-Z * side)

            // palmo: ellissoide schiacciato, appena più largo verso le nocche
            const palm = low ? new THREE.SphereGeometry(1, 8, 6) : new THREE.SphereGeometry(1, 12, 9);
            palm.scale(0.042, 0.047, 0.019);
            palm.translate(0, -0.015, -side * 0.002);
            parts.push(palm);

            FINGERS.forEach(([fx, len, r]) => {
                const base = new THREE.Vector3(fx, -0.052, -side * 0.002);
                const spread = fx * 1.4;                 // le dita si aprono leggermente a ventaglio
                if (low) {
                    segment(r, len * 0.95, base, curl((P.c1 + P.c2) * 0.45), spread);
                } else {
                    const tip = segment(r, len * 0.55, base, curl(P.c1), spread);
                    segment(r * 0.92, len * 0.45, tip, curl(P.c1 + P.c2), spread);
                }
            });

            // pollice: parte dal lato anteriore del palmo, verso il basso-avanti e un po' verso il palmo
            const tBase = new THREE.Vector3(0.033, -0.005, -side * 0.009);
            if (low) {
                segment(0.0108, 0.042, tBase, curl(P.thumbIn), P.thumbFwd);
            } else {
                const tTip = segment(0.0112, 0.024, tBase, curl(P.thumbIn * 0.6), P.thumbFwd);
                segment(0.0102, 0.022, tTip, curl(P.thumbIn), P.thumbFwd * 0.55);
            }

            const g = mergeParts(parts);
            // personaggi che guardano verso -Z (staff in panchina, arbitri): +X -> -Z, +Z -> +X
            if (front === '-z') g.rotateY(Math.PI / 2);
            return g;
        });
    }

    // side: +1 / -1 = lato del corpo (verso +Z per chi guarda +X, verso +X per chi guarda -Z)
    // pose: 'relaxed' | 'fist' | 'typing'; front: '+x' (pubblico, cronometristi) | '-z' (staff, arbitri)
    function makeHand(mat, side, pose = 'relaxed', front = '+x') {
        const low = typeof getActiveQualityPreset === 'function' && getActiveQualityPreset().id === 'low';
        const m = new THREE.Mesh(handGeometry(side < 0 ? -1 : 1, pose, front, low), mat);
        m.userData.isHand = true;
        return m;
    }

    // Sostituisce la sfera della mano di un braccio con una mano con le dita (stessa posizione e materiale)
    function replaceSphereHand(armPivot, side, pose, front) {
        const old = armPivot.children.find(c => c.isMesh && (c.userData.isHand || (c.geometry && c.geometry.type === 'SphereGeometry')));
        if (!old) return null;
        const hand = makeHand(old.material, side, pose, front);
        hand.position.copy(old.position);
        hand.castShadow = old.castShadow;
        hand.receiveShadow = old.receiveShadow;
        armPivot.add(hand);
        armPivot.remove(old);
        if (!old.userData.isHand) old.geometry.dispose();   // le geometrie delle mani nuove sono condivise
        return hand;
    }

    // =====================================================================
    // ABBIGLIAMENTO (pubblico e staff in panchina)
    // Ogni capo è una texture disegnata su canvas (in cache per capo e colori) più una bump map
    // condivisa per tipo di capo: coste, cuciture, tasche, cerniere, bottoni e pieghe a gomiti,
    // vita, ginocchia e caviglie. Niente geometria in più (cappuccio e colletti a parte).
    // Convenzione delle UV dei lathe di upgradeBody, per chi guarda +X: u = 0.25 davanti, 0.75 schiena;
    // sul busto u = 0 è il fianco destro e 0.5 il sinistro; su braccia e gambe u = 0 è il lato esterno
    // del lato destro. v dal basso: busto 0 = orlo, 1 = colletto; braccio 0 = polso, 1 = spalla;
    // gamba 0 = caviglia, 1 = anca. Stessa convenzione per chi guarda -Z (staff); il lato sinistro usa
    // una copia della stessa immagine girata di mezzo giro (placedTex), così l'esterno resta esterno.
    // =====================================================================
    const rgbOf = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    // colore CSS schiarito (k > 0, verso il bianco) o scurito (k < 0, verso il nero)
    function tone(hex, k = 0, a = 1) {
        const t = k > 0 ? 255 : 0, f = Math.abs(k);
        const [r, g, b] = rgbOf(hex).map(c => Math.round(c + (t - c) * f));
        return `rgba(${r},${g},${b},${a})`;
    }
    const lumHex = hex => { const [r, g, b] = rgbOf(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

    function grain(ctx, W, H, a, density = 0.3) {
        const n = W * H * density;
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
            ctx.fillRect((Math.random() * W) | 0, (Math.random() * H) | 0, 1, 1);
        }
    }
    function poly(ctx, pts, fill, stroke, w = 1) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
    }
    function line(ctx, pts, style, w, blur) {
        ctx.save();
        if (blur) ctx.filter = `blur(${blur}px)`;
        poly(ctx, pts, null, style, w);
        ctx.restore();
    }
    // piega morbida (bump): solco scuro con il bordo chiaro sopra
    function fold(ctx, pts, w = 2.5, k = 0.35) {
        line(ctx, pts, `rgba(0,0,0,${k})`, w, w * 0.6);
        line(ctx, pts.map(([x, y]) => [x, y - w * 0.9]), `rgba(255,255,255,${k * 0.7})`, w * 0.8, w * 0.6);
    }
    const groove = (ctx, pts, k = 0.5, w = 1.2) => line(ctx, pts, `rgba(0,0,0,${k})`, w, 0);
    const ridge = (ctx, pts, k = 0.5, w = 1.5) => line(ctx, pts, `rgba(255,255,255,${k})`, w, 0);
    function ribs(ctx, x0, y0, x1, y1, step, style) {
        ctx.fillStyle = style;
        for (let x = x0; x < x1; x += step) ctx.fillRect(x, y0, 1, y1 - y0);
    }
    // disegna fn(dx) anche a cavallo della cucitura u = 0 / 1
    const wrap = (W, fn) => { fn(0); fn(W); fn(-W); };
    // cucitura impunturata: tratteggio
    function stitch(ctx, pts, style, w = 1, dash = [2, 2]) {
        ctx.save(); ctx.setLineDash(dash); poly(ctx, pts, null, style, w); ctx.restore();
    }

    const clothTexCache = {};
    // logo (facoltativo): { img, boxes: [[cx, cy, size]] }, disegnato appena l'immagine è pronta
    // scale: risoluzione del canvas (2 per i busti col logo); si disegna sempre nelle misure w x h
    function clothTexture(key, w, h, draw, isColor = true, logo, scale = 1) {
        if (clothTexCache[key]) return clothTexCache[key];
        const c = document.createElement('canvas');
        c.width = w * scale; c.height = h * scale;
        const ctx = c.getContext('2d');
        ctx.scale(scale, scale);
        draw(ctx, w, h);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (isColor) t.colorSpace = THREE.SRGBColorSpace;
        if (logo && logo.img) {
            const drawLogo = () => {
                logo.boxes.forEach(([cx, cy, size]) => {
                    const k = Math.min(size / logo.img.naturalWidth, size / logo.img.naturalHeight);
                    const lw = logo.img.naturalWidth * k, lh = logo.img.naturalHeight * k;
                    ctx.drawImage(logo.img, cx - lw / 2, cy - lh / 2, lw, lh);
                });
                t.needsUpdate = true;
                (t.userData.placed ? Object.values(t.userData.placed) : []).forEach(p => { p.needsUpdate = true; });
            };
            if (logo.img.complete && logo.img.naturalWidth) drawLogo();
            else logo.img.addEventListener('load', drawLogo, { once: true });
        }
        return (clothTexCache[key] = t);
    }
    // stessa immagine, girata di mezzo giro per il lato sinistro (l'esterno resta esterno)
    function placedTex(tex, front, side) {
        if (side >= 0) return tex;
        const k = 'L';
        tex.userData.placed = tex.userData.placed || {};
        if (!tex.userData.placed[k]) {
            const t = tex.clone();
            t.offset.x = side < 0 ? 0.5 : 0;
            t.needsUpdate = true;
            tex.userData.placed[k] = t;
        }
        return tex.userData.placed[k];
    }
    const clothMatCache = {};
    function clothMat(key, front, side, tex, bump, roughness = 0.85, bumpScale = 1) {
        const k = key + '|' + front + '|' + (side < 0 ? 'L' : 'R');
        if (!clothMatCache[k]) {
            clothMatCache[k] = new THREE.MeshStandardMaterial({
                map: placedTex(tex, front, side),
                bumpMap: bump ? placedTex(bump, front, side) : null,
                bumpScale, roughness
            });
        }
        return clothMatCache[k];
    }

    // ---------- busto (256 x 128): x = u * W, y = (1 - v) * H; davanti a x = 64, schiena a x = 192
    const TW = 256, TH = 128, FX = 64;
    const TY = v => (1 - v) * TH;
    // scollo girocollo: costa più scura che scende un po' sul davanti; sopra, l'interno sotto il collo
    function crewNeck(ctx, col, dip = 5) {
        const curve = x => TY(0.962) + dip * Math.exp(-(((x - FX) / 20) ** 2));
        const pts = [];
        for (let x = 0; x <= TW; x += 2) pts.push([x, curve(x)]);
        poly(ctx, [[0, 0], ...pts, [TW, 0]], tone(col, -0.45));
        line(ctx, pts.map(([x, y]) => [x, y + 1.8]), tone(col, -0.14), 3.6, 0);
    }
    function hemBand(ctx, col, rows, ribbed) {
        ctx.fillStyle = tone(col, -0.1);
        ctx.fillRect(0, TH - rows, TW, rows);
        if (ribbed) ribs(ctx, 0, TH - rows, TW, TH, 2, tone(col, -0.22));
        ctx.fillStyle = tone(col, -0.25);
        ctx.fillRect(0, TH - rows, TW, 1);
    }
    // camicia: tinta unita, quadri (flanella) o righine
    function shirtFabric(ctx, W, H, col, pattern, col2) {
        ctx.fillStyle = tone(col); ctx.fillRect(0, 0, W, H);
        if (pattern === 'plaid') {
            const s = Math.round(W / 14);
            for (let x = 0; x < W; x += s) { ctx.fillStyle = tone(col2, 0, 0.42); ctx.fillRect(x, 0, s * 0.42, H); ctx.fillStyle = tone(col2, 0, 0.25); ctx.fillRect(x + s * 0.7, 0, 1, H); }
            for (let y = 0; y < H; y += s) { ctx.fillStyle = tone(col2, 0, 0.42); ctx.fillRect(0, y, W, s * 0.42); ctx.fillStyle = tone(col2, 0, 0.25); ctx.fillRect(0, y + s * 0.7, W, 1); }
        } else if (pattern === 'stripes') {
            for (let x = 0; x < W; x += 4) { ctx.fillStyle = tone(col2, 0, 0.5); ctx.fillRect(x, 0, 1, H); }
        }
        grain(ctx, W, H, 0.04, 0.25);
    }
    // cravatta: nodo sotto il colletto e pala che si allarga verso il basso (fino a v = end)
    function drawTie(ctx, col, end) {
        const yk = TY(0.955), yb = TY(0.91);
        poly(ctx, [[FX - 4.5, yk], [FX + 4.5, yk], [FX + 3, yb], [FX - 3, yb]], tone(col, -0.12));
        const ye = TY(end);
        poly(ctx, [[FX - 3, yb], [FX + 3, yb], [FX + 7, ye - 6], [FX, ye], [FX - 7, ye - 6]], tone(col));
        ctx.save();
        ctx.beginPath(); ctx.moveTo(FX - 3, yb); ctx.lineTo(FX + 3, yb); ctx.lineTo(FX + 7, ye - 6); ctx.lineTo(FX, ye); ctx.lineTo(FX - 7, ye - 6); ctx.closePath(); ctx.clip();
        ctx.strokeStyle = tone(col, lumHex(col) > 0.5 ? -0.3 : 0.35, 0.55); ctx.lineWidth = 1.5;
        for (let y = yb - 10; y < ye + 10; y += 6) { ctx.beginPath(); ctx.moveTo(FX - 10, y + 8); ctx.lineTo(FX + 10, y - 2); ctx.stroke(); }
        ctx.restore();
    }
    function shirtCollar(ctx, col) {
        // due punte del colletto ai lati dello scollo
        [-1, 1].forEach(s => poly(ctx, [[FX + s * 2, TY(0.975)], [FX + s * 17, TY(0.99)], [FX + s * 13, TY(0.93)], [FX + s * 5, TY(0.895)]],
            tone(col, 0.06), tone(col, -0.35), 1));
    }
    function buttons(ctx, x, v0, v1, n, col) {
        for (let i = 0; i < n; i++) {
            const y = TY(v0 + (v1 - v0) * i / Math.max(1, n - 1));
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
        }
    }
    function belt(ctx) {
        ctx.fillStyle = '#2a1c13'; ctx.fillRect(0, TH - 7, TW, 7);
        ctx.fillStyle = '#9aa0a6'; ctx.fillRect(FX - 5, TH - 7, 10, 7);
        ctx.fillStyle = '#2a1c13'; ctx.fillRect(FX - 3, TH - 5, 6, 3);
    }
    function zipper(ctx, x, y0, y1) {
        ctx.fillStyle = '#2b2d31'; ctx.fillRect(x - 1.5, y0, 3, y1 - y0);
        ctx.fillStyle = 'rgba(220,220,220,.55)';
        for (let y = y0; y < y1; y += 2) ctx.fillRect(x - 0.5, y, 1, 1);
        ctx.fillStyle = '#c9ccd1'; ctx.fillRect(x - 1.5, y0 + 1, 3, 5);       // tiretto
    }

    // o: { col, col2, pattern, print, skin, vest, tie, zip, belt }
    const TORSO_DRAW = {
        tee(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, 0.05);
            if (o.print === 'band') { ctx.fillStyle = tone(o.col2); ctx.fillRect(0, TY(0.74), TW, 9); ctx.fillRect(0, TY(0.66), TW, 3); }
            else if (o.print === 'badge') { ctx.fillStyle = tone(o.col2); ctx.beginPath(); ctx.arc(FX + 16, TY(0.72), 5, 0, Math.PI * 2); ctx.fill(); }
            else if (o.print === 'big') {
                ctx.strokeStyle = tone(o.col2); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(FX, TY(0.6), 15, 0, Math.PI * 2); ctx.stroke();
                ctx.fillStyle = tone(o.col2, 0, 0.85); ctx.fillRect(FX - 10, TY(0.6) - 2, 20, 4);
            }
            crewNeck(ctx, o.col, 6);
            hemBand(ctx, o.col, 3, false);
        },
        sweater(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, 0.07, 0.4);
            // maglia a coste leggere
            ribs(ctx, 0, 0, TW, TH, 3, tone(o.col, -0.05));
            if (o.print === 'band') { ctx.fillStyle = tone(o.col2); ctx.fillRect(0, TY(0.78), TW, 6); }
            crewNeck(ctx, o.col, 4);
            hemBand(ctx, o.col, 9, true);
        },
        hoodie(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, 0.06, 0.35);
            const pk = tone(o.col, lumHex(o.col) < 0.25 ? 0.05 : -0.06);
            const [t0, t1] = [TY(0.4), TY(0.1)];
            if (o.zip) {
                [-1, 1].forEach(s => poly(ctx, [[FX + s * 4, t0], [FX + s * 26, t0], [FX + s * 36, t1], [FX + s * 4, t1]], pk, tone(o.col, -0.3), 1));
                zipper(ctx, FX, 0, TH - 10);
            } else {
                poly(ctx, [[FX - 26, t0], [FX + 26, t0], [FX + 36, t1], [FX - 36, t1]], pk, tone(o.col, -0.3), 1);
                // aperture laterali della tasca
                [-1, 1].forEach(s => line(ctx, [[FX + s * 26, t0 + 1], [FX + s * 35, t1 - 4]], tone(o.col, -0.45), 2, 0));
            }
            crewNeck(ctx, o.col, 2);
            hemBand(ctx, o.col, 11, true);
        },
        shirt(ctx, o) {
            shirtFabric(ctx, TW, TH, o.col, o.pattern, o.col2);
            // abbottonatura: listino e bottoni
            ctx.fillStyle = tone(o.col, -0.06, 0.6); ctx.fillRect(FX - 3.5, 0, 7, TH);
            ctx.fillStyle = tone(o.col, -0.35, 0.8); ctx.fillRect(FX - 3.5, 0, 1, TH); ctx.fillRect(FX + 2.5, 0, 1, TH);
            buttons(ctx, FX, 0.9, 0.12, 7, tone(o.col, lumHex(o.col) > 0.6 ? -0.25 : 0.55));
            // taschino sul petto sinistro
            poly(ctx, [[FX + 12, TY(0.77)], [FX + 30, TY(0.77)], [FX + 30, TY(0.64)], [FX + 21, TY(0.61)], [FX + 12, TY(0.64)]], null, tone(o.col, -0.35, 0.8), 1);
            crewNeck(ctx, o.col, 2);
            shirtCollar(ctx, o.col);
            if (o.tie) drawTie(ctx, o.tie, 0.34);
            if (o.belt) belt(ctx); else hemBand(ctx, o.col, 3, false);
        },
        vest(ctx, o) {
            // camicia e cravatta, poi il gilet con lo scollo a V
            shirtFabric(ctx, TW, TH, o.col, 'solid');
            crewNeck(ctx, o.col, 2);
            shirtCollar(ctx, o.col);
            drawTie(ctx, o.tie, 0.42);
            const vY = TY(0.5);
            ctx.fillStyle = tone(o.vest);
            ctx.beginPath(); ctx.moveTo(0, TY(0.93)); ctx.lineTo(FX - 21, TY(0.93)); ctx.lineTo(FX, vY); ctx.lineTo(FX + 21, TY(0.93)); ctx.lineTo(TW, TY(0.93));
            ctx.lineTo(TW, TY(0.07)); ctx.lineTo(FX + 6, TY(0.07)); ctx.lineTo(FX, TY(0.02)); ctx.lineTo(FX - 6, TY(0.07)); ctx.lineTo(0, TY(0.07)); ctx.closePath(); ctx.fill();
            grain(ctx, TW, TH * 0.86, 0.05, 0.2);
            // schiena in raso, un filo più lucida
            ctx.fillStyle = tone(o.vest, 0.06); ctx.fillRect(TW * 0.58, TY(0.93), TW * 0.34, TY(0.07) - TY(0.93));
            poly(ctx, [[FX - 21, TY(0.93)], [FX, vY], [FX + 21, TY(0.93)]], null, tone(o.vest, -0.4), 1.4);
            ctx.fillStyle = tone(o.vest, -0.4); ctx.fillRect(FX - 0.5, vY, 1, TY(0.03) - vY);
            buttons(ctx, FX + 2, 0.46, 0.13, 4, tone(o.vest, 0.35));
            [-1, 1].forEach(s => { ctx.fillStyle = tone(o.vest, -0.4); ctx.fillRect(FX + s * 24 - 8, TY(0.3), 16, 1.5); });
            belt(ctx);
            ctx.fillStyle = tone(o.vest); ctx.fillRect(0, TY(0.07), FX - 6, 2); ctx.fillRect(FX + 6, TY(0.07), TW - FX - 6, 2);
        },
        track(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, 0.035, 0.25);
            // colletto alto, cerniera, tasche con la zip, profili bianchi sui fianchi
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, 0, TW, TY(0.955));
            zipper(ctx, FX, 0, TH - 7);
            [-1, 1].forEach(s => line(ctx, [[FX + s * 30, TY(0.34)], [FX + s * 40, TY(0.14)]], '#2b2d31', 1.6, 0));
            if (o.col2 != null) wrap(TW, dx => [0, TW / 2].forEach(x => { ctx.fillStyle = tone(o.col2); ctx.fillRect(x + dx - 1, TY(0.86), 2, TY(0.06) - TY(0.86)); }));
            hemBand(ctx, o.col, 7, true);
        },
        jacket(ctx, o) {
            // giacca aperta (jeans, tela, pelle) sopra una maglietta
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, o.pattern === 'denim' ? 0.09 : 0.05, 0.35);
            if (o.pattern === 'denim') { ctx.strokeStyle = tone(o.col, 0.25, 0.12); ctx.lineWidth = 1; for (let x = -TH; x < TW; x += 3) { ctx.beginPath(); ctx.moveTo(x, TH); ctx.lineTo(x + TH, 0); ctx.stroke(); } }
            const st = o.pattern === 'denim' ? 'rgba(214,150,70,.8)' : tone(o.col, -0.4, 0.8);
            // maglietta dentro
            poly(ctx, [[FX - 13, 0], [FX + 13, 0], [FX + 9, TH], [FX - 9, TH]], tone(o.col2));
            ctx.save(); ctx.beginPath(); ctx.rect(FX - 13, 0, 26, TH); ctx.clip(); crewNeck(ctx, o.col2, 5); ctx.restore();
            // revers e bordi aperti
            [-1, 1].forEach(s => {
                poly(ctx, [[FX + s * 13, 0], [FX + s * 26, 0], [FX + s * 18, TY(0.86)], [FX + s * 11, TY(0.74)]], tone(o.col, 0.04), tone(o.col, -0.45), 1);
                line(ctx, [[FX + s * 11, TY(0.74)], [FX + s * 9, TH]], tone(o.col, -0.5), 1.6, 0);
                stitch(ctx, [[FX + s * 13.5, TY(0.74)], [FX + s * 11.5, TH]], st);
                if (o.pattern === 'denim') {
                    poly(ctx, [[FX + s * 18, TY(0.76)], [FX + s * 36, TY(0.76)], [FX + s * 36, TY(0.68)], [FX + s * 27, TY(0.65)], [FX + s * 18, TY(0.68)]], null, st, 1);
                    stitch(ctx, [[FX + s * 14, TY(0.82)], [FX + s * 44, TY(0.82)]], st);
                } else {
                    poly(ctx, [[FX + s * 20, TY(0.32)], [FX + s * 40, TY(0.32)], [FX + s * 40, TY(0.26)], [FX + s * 20, TY(0.26)]], tone(o.col, -0.05), tone(o.col, -0.45), 1);
                }
            });
            ctx.fillStyle = tone(o.col, -0.08); ctx.fillRect(0, TH - 8, FX - 9, 8); ctx.fillRect(FX + 9, TH - 8, TW - FX - 9, 8);
            stitch(ctx, [[0, TH - 8], [FX - 10, TH - 8]], st); stitch(ctx, [[FX + 10, TH - 8], [TW, TH - 8]], st);
            ctx.fillStyle = tone(o.col, -0.3); ctx.fillRect(0, 0, TW, 3);
            ctx.fillStyle = tone(o.col2); ctx.fillRect(FX - 11, 0, 22, 3);
        },
        // giacca da completo aperta sopra camicia e cravatta: revers a lancia, due bottoni, taschino col fazzoletto
        blazer(ctx, o) {
            shirtFabric(ctx, TW, TH, o.col2, 'solid');
            crewNeck(ctx, o.col2, 2);
            shirtCollar(ctx, o.col2);
            drawTie(ctx, o.tie, 0.36);
            const vB = TY(0.42), e = tone(o.col, -0.45);
            // giacca: tutto tranne la V sul petto e le falde che si aprono sotto l'ultimo bottone
            ctx.fillStyle = tone(o.col);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(FX - 15, 0); ctx.lineTo(FX - 2, vB); ctx.lineTo(FX - 2, TY(0.2));
            ctx.quadraticCurveTo(FX - 2, TY(0.08), FX - 7, TH); ctx.lineTo(0, TH); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(TW, 0); ctx.lineTo(FX + 15, 0); ctx.lineTo(FX + 2, vB); ctx.lineTo(FX + 2, TY(0.2));
            ctx.quadraticCurveTo(FX + 2, TY(0.08), FX + 7, TH); ctx.lineTo(TW, TH); ctx.closePath(); ctx.fill();
            // la camicia sotto, fra le falde, con la fibbia della cintura
            grain(ctx, TW, TH, 0.045, 0.25);
            // revers: fascia più chiara lungo lo scollo, con la tacca
            [-1, 1].forEach(s => {
                poly(ctx, [[FX + s * 15, 0], [FX + s * 24, 0], [FX + s * 23, TY(0.8)], [FX + s * 28, TY(0.78)], [FX + s * 6, vB + 2], [FX + s * 2, vB]], tone(o.col, 0.07), e, 1.2);
                line(ctx, [[FX + s * 23, TY(0.8)], [FX + s * 19, TY(0.83)]], e, 1.2, 0);
                // bordo davanti e falda arrotondata
                line(ctx, [[FX + s * 2, vB], [FX + s * 2, TY(0.2)]], e, 1.4, 0);
                // tasche a pattina sui fianchi
                poly(ctx, [[FX + s * 18, TY(0.25)], [FX + s * 40, TY(0.25)], [FX + s * 40, TY(0.17)], [FX + s * 18, TY(0.17)]], tone(o.col, -0.04), e, 1);
            });
            // taschino a sinistra con il fazzoletto bianco
            line(ctx, [[FX + 26, TY(0.7)], [FX + 42, TY(0.71)]], e, 1.6, 0);
            poly(ctx, [[FX + 29, TY(0.7)], [FX + 33, TY(0.75)], [FX + 36, TY(0.71)], [FX + 39, TY(0.745)], [FX + 41, TY(0.705)]], '#f4f4f5');
            buttons(ctx, FX - 1, 0.38, 0.24, 2, tone(o.col, lumHex(o.col) < 0.2 ? 0.35 : -0.5));
            // schiena: cucitura centrale e spacco
            ctx.fillStyle = tone(o.col, -0.3, 0.8); ctx.fillRect(FX + TW / 2 - 0.5, 0, 1, TH);
            ctx.fillStyle = tone(o.col, -0.45); ctx.fillRect(FX + TW / 2 - 0.5, TY(0.16), 1.5, TY(0) - TY(0.16));
            ctx.fillStyle = tone(o.col, -0.3); ctx.fillRect(0, 0, TW, 2);
            ctx.save(); ctx.beginPath(); ctx.rect(FX - 15, 0, 30, 4); ctx.clip(); crewNeck(ctx, o.col2, 2); ctx.restore();
        },
        // giubbotto con la zip: collo, polsini e fondo a coste (righe del secondo colore), tasche a filetto;
        // o.quilt: piumino trapuntato a fasce orizzontali
        bomber(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            if (o.quilt) {
                for (let y = TY(0.9); y < TH - 10; y += 12) {
                    const g = ctx.createLinearGradient(0, y, 0, y + 12);
                    g.addColorStop(0, tone(o.col, -0.22)); g.addColorStop(0.35, tone(o.col, 0.1)); g.addColorStop(1, tone(o.col, -0.2));
                    ctx.fillStyle = g; ctx.fillRect(0, y, TW, 12);
                    ctx.fillStyle = tone(o.col, -0.45); ctx.fillRect(0, y, TW, 1);
                }
            }
            grain(ctx, TW, TH, 0.03, 0.2);
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, 0, TW, TY(0.955));
            ribs(ctx, 0, 0, TW, TY(0.955), 2, tone(o.col, -0.25));
            zipper(ctx, FX, 0, TH - 10);
            [-1, 1].forEach(s => {
                line(ctx, [[FX + s * 26, TY(0.42)], [FX + s * 34, TY(0.2)]], tone(o.col, -0.5), 2.2, 0);
                line(ctx, [[FX + s * 28, TY(0.42)], [FX + s * 36, TY(0.2)]], tone(o.col, 0.15, 0.6), 1, 0);
            });
            hemBand(ctx, o.col, 10, true);
            if (o.col2 != null) { ctx.fillStyle = tone(o.col2); ctx.fillRect(0, TH - 7, TW, 1.6); ctx.fillRect(0, TH - 4, TW, 1.6); ctx.fillRect(0, 1, TW, 1.4); }
        },
        // top a fascia (spalle scoperte)
        strapless(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, 0.05);
            ribs(ctx, 0, TY(0.84), TW, TH, 4, tone(o.col, -0.06));
            ctx.fillStyle = tone(o.skin); ctx.fillRect(0, 0, TW, TY(0.85));
            ctx.fillStyle = tone(o.col, -0.15); ctx.fillRect(0, TY(0.85), TW, 2.5);
            hemBand(ctx, o.col, 3, false);
        }
    };
    // bump del busto, una per tipo di capo
    const TORSO_BUMP = {
        common(ctx, noise) {
            ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, TW, TH);
            grain(ctx, TW, TH, noise, 0.45);
            // cuciture laterali e pieghe in vita e sotto le ascelle
            [0.5, TW / 2, TW - 0.5].forEach(x => groove(ctx, [[x, 0], [x, TH]], 0.35, 1));
            [[FX, 0.22, 34], [FX + TW / 2, 0.24, 30]].forEach(([x, v, w]) => {
                fold(ctx, [[x - w, TY(v) + 2], [x - w / 3, TY(v + 0.04)], [x + w / 3, TY(v + 0.03)], [x + w, TY(v) + 1]], 2.5, 0.28);
                fold(ctx, [[x - w * 0.8, TY(v - 0.08)], [x, TY(v - 0.06)], [x + w * 0.7, TY(v - 0.09)]], 2, 0.2);
            });
            [0, TW / 2].forEach(x => wrap(TW, dx => fold(ctx, [[x + dx - 10, TY(0.8)], [x + dx, TY(0.72)], [x + dx + 10, TY(0.8)]], 2, 0.3)));
        },
        neck(ctx) { line(ctx, [[0, TY(0.955)], [TW, TY(0.955)]], 'rgba(255,255,255,.45)', 3, 0.5); },
        hem(ctx, rows) { ribs(ctx, 0, TH - rows, TW, TH, 2, 'rgba(0,0,0,.35)'); groove(ctx, [[0, TH - rows], [TW, TH - rows]], 0.5, 1.2); },
        tee(ctx) { this.common(ctx, 0.1); this.neck(ctx); groove(ctx, [[0, TH - 3], [TW, TH - 3]], 0.4); },
        sweater(ctx) { this.common(ctx, 0.16); ribs(ctx, 0, 0, TW, TH, 3, 'rgba(0,0,0,.12)'); this.neck(ctx); this.hem(ctx, 9); },
        hoodie(ctx, zip) {
            this.common(ctx, 0.13);
            const [t0, t1] = [TY(0.4), TY(0.1)];
            if (zip) {
                groove(ctx, [[FX, 0], [FX, TH]], 0.6, 2.5);
                [-1, 1].forEach(s => ridge(ctx, [[FX + s * 26, t0], [FX + s * 36, t1]], 0.5, 1.5));
            } else {
                ridge(ctx, [[FX - 26, t0], [FX + 26, t0]], 0.55, 1.6);
                [-1, 1].forEach(s => { groove(ctx, [[FX + s * 26, t0 + 1], [FX + s * 35, t1 - 4]], 0.7, 2); groove(ctx, [[FX + s * 35, t1 - 4], [FX + s * 36, t1]], 0.4, 1); });
                groove(ctx, [[FX - 36, t1], [FX + 36, t1]], 0.4, 1);
                fold(ctx, [[FX - 20, t0 + 6], [FX, t0 + 9], [FX + 20, t0 + 6]], 2, 0.25);
            }
            this.hem(ctx, 11);
        },
        shirt(ctx) {
            this.common(ctx, 0.06);
            groove(ctx, [[FX - 3.5, 0], [FX - 3.5, TH]], 0.4, 1); groove(ctx, [[FX + 3.5, 0], [FX + 3.5, TH]], 0.4, 1);
            for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(FX, TY(0.9 + (0.12 - 0.9) * i / 6), 1.6, 0, Math.PI * 2); ctx.fill(); }
            [-1, 1].forEach(s => ridge(ctx, [[FX + s * 2, TY(0.975)], [FX + s * 17, TY(0.99)], [FX + s * 13, TY(0.93)], [FX + s * 5, TY(0.895)]], 0.5, 1.4));
            groove(ctx, [[FX + 12, TY(0.77)], [FX + 30, TY(0.77)]], 0.5, 1.2);
            // tessuto che tira fra i bottoni
            for (let i = 0; i < 6; i++) { const y = TY(0.84 - i * 0.13); [-1, 1].forEach(s => fold(ctx, [[FX + s * 4, y], [FX + s * 12, y + 3]], 1.4, 0.2)); }
        },
        vest(ctx) {
            this.common(ctx, 0.07);
            ridge(ctx, [[FX - 21, TY(0.93)], [FX, TY(0.5)], [FX + 21, TY(0.93)]], 0.6, 2);
            groove(ctx, [[FX, TY(0.5)], [FX, TY(0.03)]], 0.5, 1.4);
            for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(FX + 2, TY(0.46 + (0.13 - 0.46) * i / 3), 1.7, 0, Math.PI * 2); ctx.fill(); }
            [-1, 1].forEach(s => groove(ctx, [[FX + s * 24 - 8, TY(0.3)], [FX + s * 24 + 8, TY(0.3)]], 0.6, 1.5));
            ridge(ctx, [[FX - 5, TY(0.955)], [FX + 5, TY(0.955)]], 0.6, 3);
            groove(ctx, [[0, TH - 7], [TW, TH - 7]], 0.5, 1.2);
        },
        track(ctx) {
            this.common(ctx, 0.05);
            groove(ctx, [[0, TY(0.955)], [TW, TY(0.955)]], 0.5, 1.4);
            groove(ctx, [[FX, 0], [FX, TH]], 0.6, 2.2);
            [-1, 1].forEach(s => groove(ctx, [[FX + s * 30, TY(0.34)], [FX + s * 40, TY(0.14)]], 0.6, 1.6));
            this.hem(ctx, 7);
        },
        blazer(ctx) {
            this.common(ctx, 0.05);
            [-1, 1].forEach(s => {
                ridge(ctx, [[FX + s * 24, 0], [FX + s * 23, TY(0.8)], [FX + s * 28, TY(0.78)], [FX + s * 6, TY(0.42) + 2]], 0.6, 2);
                groove(ctx, [[FX + s * 2, TY(0.42)], [FX + s * 2, TY(0.2)]], 0.6, 1.8);
                groove(ctx, [[FX + s * 18, TY(0.25)], [FX + s * 40, TY(0.25)]], 0.5, 1.4);
            });
            groove(ctx, [[FX + 26, TY(0.7)], [FX + 42, TY(0.71)]], 0.5, 1.4);
            groove(ctx, [[FX + TW / 2, 0], [FX + TW / 2, TH]], 0.4, 1);
        },
        bomber(ctx, quilt) {
            this.common(ctx, 0.04);
            if (quilt) for (let y = TY(0.9); y < TH - 10; y += 12) { groove(ctx, [[0, y], [TW, y]], 0.8, 2.5); ridge(ctx, [[0, y + 5], [TW, y + 5]], 0.35, 5); }
            ribs(ctx, 0, 0, TW, TY(0.955), 2, 'rgba(0,0,0,.35)');
            groove(ctx, [[FX, 0], [FX, TH]], 0.6, 2.2);
            [-1, 1].forEach(s => groove(ctx, [[FX + s * 26, TY(0.42)], [FX + s * 34, TY(0.2)]], 0.7, 2));
            this.hem(ctx, 10);
        },
        jacket(ctx) {
            this.common(ctx, 0.12);
            [-1, 1].forEach(s => {
                groove(ctx, [[FX + s * 11, TY(0.74)], [FX + s * 9, TH]], 0.7, 2.2);
                ridge(ctx, [[FX + s * 26, 0], [FX + s * 18, TY(0.86)], [FX + s * 11, TY(0.74)]], 0.6, 1.8);
                groove(ctx, [[FX + s * 20, TY(0.32)], [FX + s * 40, TY(0.32)]], 0.5, 1.4);
                groove(ctx, [[FX + s * 18, TY(0.76)], [FX + s * 36, TY(0.76)]], 0.4, 1.2);
            });
            groove(ctx, [[0, TH - 8], [TW, TH - 8]], 0.5, 1.4);
        },
        strapless(ctx) { this.common(ctx, 0.08); ribs(ctx, 0, TY(0.84), TW, TH, 4, 'rgba(0,0,0,.2)'); ridge(ctx, [[0, TY(0.85)], [TW, TY(0.85)]], 0.6, 2.5); }
    };

    // ---------- braccia (64 x 128): u = 0 esterno, 0.25 davanti; v = 0 polso
    const AW = 64, AH = 128, AY = v => (1 - v) * AH;
    const ARM_DRAW = {
        // kind: tee (manica corta, sotto la pelle), long (maglia o felpa), shirt, track, jacket
        tee(ctx, o) {
            ctx.fillStyle = tone(o.skin); ctx.fillRect(0, 0, AW, AH);
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AY(0.6));
            grain(ctx, AW, AY(0.6), 0.05);
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, AY(0.6) - 3, AW, 3);
            ctx.fillStyle = tone(o.skin, -0.12, 0.6); ctx.fillRect(0, AY(0.6), AW, 1.5);  // ombra della manica
        },
        long(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AH);
            grain(ctx, AW, AH, 0.06, 0.35);
            if (o.ribbed) ribs(ctx, 0, 0, AW, AH, 3, tone(o.col, -0.05));
            const cuff = o.cuff || 0.08;
            ctx.fillStyle = tone(o.col, -0.1); ctx.fillRect(0, AY(cuff), AW, AH - AY(cuff));
            ribs(ctx, 0, AY(cuff), AW, AH, 2, tone(o.col, -0.22));
        },
        shirt(ctx, o) {
            shirtFabric(ctx, AW, AH, o.col, o.pattern, o.col2);
            ctx.fillStyle = tone(o.col, -0.35, 0.8); ctx.fillRect(0, AY(0.1), AW, 1);
            ctx.fillStyle = tone(o.col, lumHex(o.col) > 0.6 ? -0.25 : 0.55); ctx.beginPath(); ctx.arc(AW * 0.62, AY(0.05), 1.4, 0, Math.PI * 2); ctx.fill();
        },
        track(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AH);
            grain(ctx, AW, AH, 0.035, 0.25);
            // due righe bianche lungo l'esterno del braccio, dalla spalla al polsino
            ctx.fillStyle = tone(o.col2);
            wrap(AW, dx => { ctx.fillRect(dx + 1.5, 0, 3, AY(0.07)); ctx.fillRect(dx - 4.5, 0, 3, AY(0.07)); });
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, AY(0.07), AW, AH - AY(0.07));
            ribs(ctx, 0, AY(0.07), AW, AH, 2, tone(o.col, -0.25));
        },
        // manica della giacca: polsino della camicia che spunta e tre bottoni sull'esterno
        blazer(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AH);
            grain(ctx, AW, AH, 0.045, 0.25);
            ctx.fillStyle = tone(o.col2); ctx.fillRect(0, AY(0.035), AW, AH - AY(0.035));
            ctx.fillStyle = tone(o.col, -0.4); ctx.fillRect(0, AY(0.04), AW, 1);
            ctx.fillStyle = tone(o.col, -0.3, 0.7); ctx.fillRect(AW / 2 - 0.5, 0, 1, AY(0.04));
            for (let i = 0; i < 3; i++) { ctx.fillStyle = tone(o.col, lumHex(o.col) < 0.2 ? 0.3 : -0.5); ctx.beginPath(); ctx.arc(AW - 5, AY(0.075 + i * 0.03), 1.3, 0, Math.PI * 2); ctx.fill(); }
        },
        bomber(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AH);
            if (o.quilt) for (let y = 4; y < AY(0.1); y += 12) {
                const g = ctx.createLinearGradient(0, y, 0, y + 12);
                g.addColorStop(0, tone(o.col, -0.22)); g.addColorStop(0.35, tone(o.col, 0.1)); g.addColorStop(1, tone(o.col, -0.2));
                ctx.fillStyle = g; ctx.fillRect(0, y, AW, 12);
            }
            grain(ctx, AW, AH, 0.03, 0.2);
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, AY(0.09), AW, AH - AY(0.09));
            ribs(ctx, 0, AY(0.09), AW, AH, 2, tone(o.col, -0.25));
            if (o.col2 != null) { ctx.fillStyle = tone(o.col2); ctx.fillRect(0, AY(0.07), AW, 1.4); }
        },
        jacket(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, AW, AH);
            grain(ctx, AW, AH, o.pattern === 'denim' ? 0.09 : 0.05, 0.35);
            if (o.pattern === 'denim') { ctx.strokeStyle = tone(o.col, 0.25, 0.12); ctx.lineWidth = 1; for (let x = -AH; x < AW; x += 3) { ctx.beginPath(); ctx.moveTo(x, AH); ctx.lineTo(x + AH, 0); ctx.stroke(); } }
            const st = o.pattern === 'denim' ? 'rgba(214,150,70,.8)' : tone(o.col, -0.4, 0.8);
            ctx.fillStyle = tone(o.col, -0.08); ctx.fillRect(0, AY(0.08), AW, AH - AY(0.08));
            stitch(ctx, [[0, AY(0.08)], [AW, AY(0.08)]], st);
            stitch(ctx, [[AW / 2, 0], [AW / 2, AH]], st);
        }
    };
    function armBump(kind) {
        return clothTexture('bumpArm_' + kind, AW, AH, ctx => {
            ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, AW, AH);
            grain(ctx, AW, AH, kind === 'shirt' || kind === 'track' ? 0.05 : 0.12, 0.45);
            // pieghe al gomito (più fitte all'interno, u = 0.5) e all'attaccatura della spalla
            const v0 = kind === 'tee' ? 0.62 : 0.4;
            for (let i = 0; i < 4; i++) {
                const v = v0 + i * 0.05, a = 0.35 - i * 0.05;
                fold(ctx, [[AW * 0.3, AY(v)], [AW * 0.5, AY(v + 0.02)], [AW * 0.7, AY(v)]], 2.2, a);
            }
            fold(ctx, [[AW * 0.05, AY(0.9)], [AW * 0.25, AY(0.92)], [AW * 0.45, AY(0.9)]], 2, 0.2);
            if (kind === 'tee') { groove(ctx, [[0, AY(0.6)], [AW, AY(0.6)]], 0.8, 2.5); ctx.fillStyle = '#808080'; ctx.fillRect(0, AY(0.6) + 2, AW, AH); }
            else if (kind === 'shirt') groove(ctx, [[0, AY(0.1)], [AW, AY(0.1)]], 0.6, 1.4);
            else {
                const c = kind === 'track' ? 0.07 : 0.09;
                ribs(ctx, 0, AY(c), AW, AH, 2, 'rgba(0,0,0,.35)');
                groove(ctx, [[0, AY(c)], [AW, AY(c)]], 0.6, 1.5);
                // il polsino stringe: la manica si arriccia sopra
                fold(ctx, [[0, AY(c + 0.05)], [AW * 0.3, AY(c + 0.07)], [AW * 0.6, AY(c + 0.04)], [AW, AY(c + 0.06)]], 2, 0.3);
            }
        }, false);
    }

    // ---------- gambe (64 x 256): u = 0 esterno, 0.25 davanti; v = 0 caviglia
    const LW = 64, LH = 256, LY = v => (1 - v) * LH, LF = 16;
    const LEG_DRAW = {
        jeans(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, LW, LH);
            // diagonale del denim
            ctx.strokeStyle = tone(o.col, 0.3, 0.1); ctx.lineWidth = 1;
            for (let x = -LH; x < LW; x += 3) { ctx.beginPath(); ctx.moveTo(x, LH); ctx.lineTo(x + LH * 0.5, 0); ctx.stroke(); }
            grain(ctx, LW, LH, 0.08, 0.4);
            // scolorito su cosce e ginocchia, più scuro dietro al ginocchio
            const glow = (x, y, rx, ry, k) => {
                const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
                g.addColorStop(0, tone(o.col, k, 0.55)); g.addColorStop(1, tone(o.col, k, 0));
                ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
                ctx.fillStyle = g; ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2); ctx.restore();
            };
            glow(LF, LY(0.74), 12, 46, 0.22); glow(LF, LY(0.5), 9, 16, 0.18); glow(LF + 32, LY(0.52), 12, 12, -0.25);
            // baffature sotto le tasche
            for (let i = 0; i < 4; i++) line(ctx, [[LF - 2 + i, LY(0.93 - i * 0.025)], [LF + 10, LY(0.95 - i * 0.025)]], tone(o.col, 0.35, 0.35), 1.2, 0.6);
            const st = 'rgba(214,150,70,.75)';
            // cuciture laterali (doppia all'esterno), tasca, cintura con i passanti, orlo
            wrap(LW, dx => { stitch(ctx, [[dx + 1.5, 0], [dx + 1.5, LH]], st); stitch(ctx, [[dx - 1.5, 0], [dx - 1.5, LH]], st); });
            stitch(ctx, [[LW / 2, 0], [LW / 2, LH]], st);
            poly(ctx, [[LF + 8, 0], [LF + 5, LY(0.93)], [3, LY(0.89)]], null, tone(o.col, -0.35), 1.2);
            stitch(ctx, [[LF + 10, 0], [LF + 7, LY(0.92)], [3, LY(0.875)]], st);
            ctx.fillStyle = tone(o.col, -0.05); ctx.fillRect(0, 0, LW, 6);
            stitch(ctx, [[0, 6], [LW, 6]], st);
            ctx.fillStyle = tone(o.col, -0.15); ctx.fillRect(LF - 8, 0, 2, 9); ctx.fillRect(LF + 18, 0, 2, 9);
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, LH - 5, LW, 5);
            stitch(ctx, [[0, LH - 5], [LW, LH - 5]], st);
            if (o.rip) {
                // ginocchio strappato: la pelle sotto e i fili bianchi del denim
                const y = LY(0.5);
                ctx.fillStyle = tone(o.skin); ctx.beginPath(); ctx.ellipse(LF, y, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = 'rgba(236,236,230,.95)';
                for (let yy = y - 8; yy < y + 8; yy += 2.2) ctx.fillRect(LF - 8 + Math.random() * 2, yy, 16 - Math.random() * 3, 1);
                ctx.strokeStyle = tone(o.col, 0.6, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(LF, y, 8, 10, 0, 0, Math.PI * 2); ctx.stroke();
            }
        },
        chino(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, LW, LH);
            grain(ctx, LW, LH, 0.05, 0.3);
            // piega stirata sul davanti, cuciture, tasca a taglio obliquo
            ctx.fillStyle = tone(o.col, 0.12, 0.6); ctx.fillRect(LF - 0.5, LY(0.92), 1, LY(0) - LY(0.92));
            wrap(LW, dx => { ctx.fillStyle = tone(o.col, -0.3, 0.7); ctx.fillRect(dx - 0.5, 0, 1, LH); });
            ctx.fillStyle = tone(o.col, -0.3, 0.7); ctx.fillRect(LW / 2 - 0.5, 0, 1, LH);
            line(ctx, [[LF + 4, 0], [2, LY(0.86)]], tone(o.col, -0.35), 1.2, 0);
            ctx.fillStyle = tone(o.col, -0.06); ctx.fillRect(0, 0, LW, 6);
            ctx.fillStyle = tone(o.col, -0.25); ctx.fillRect(0, 6, LW, 1); ctx.fillRect(0, LH - 4, LW, 1);
        },
        track(ctx, o) {
            ctx.fillStyle = tone(o.col); ctx.fillRect(0, 0, LW, LH);
            grain(ctx, LW, LH, 0.035, 0.25);
            if (o.col2 != null) { ctx.fillStyle = tone(o.col2); wrap(LW, dx => { ctx.fillRect(dx + 1.5, 0, 2.5, LY(0.05)); ctx.fillRect(dx - 4, 0, 2.5, LY(0.05)); }); }
            ctx.fillStyle = tone(o.col, -0.12); ctx.fillRect(0, LY(0.05), LW, LH - LY(0.05));
            ribs(ctx, 0, LY(0.05), LW, LH, 2, tone(o.col, -0.25));
            ctx.fillStyle = tone(o.col, -0.1); ctx.fillRect(0, 0, LW, 7);
        }
    };
    function legBump(kind) {
        return clothTexture('bumpLeg_' + kind, LW, LH, ctx => {
            ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, LW, LH);
            grain(ctx, LW, LH, kind === 'jeans' ? 0.14 : 0.06, 0.45);
            if (kind === 'jeans') { ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1; for (let x = -LH; x < LW; x += 3) { ctx.beginPath(); ctx.moveTo(x, LH); ctx.lineTo(x + LH * 0.5, 0); ctx.stroke(); } }
            // pieghe dietro al ginocchio e davanti all'inguine; il tessuto si accumula sulla caviglia
            for (let i = 0; i < 3; i++) fold(ctx, [[LF + 20, LY(0.5 + i * 0.03)], [LF + 32, LY(0.52 + i * 0.03)], [LF + 44, LY(0.5 + i * 0.03)]], 2.4, 0.35);
            for (let i = 0; i < 3; i++) fold(ctx, [[LF - 4, LY(0.92 - i * 0.03)], [LF + 6, LY(0.9 - i * 0.03)], [LF + 18, LY(0.93 - i * 0.03)]], 1.8, 0.22);
            if (kind !== 'track') {
                for (let i = 0; i < 3; i++) fold(ctx, [[0, LY(0.05 + i * 0.035)], [LW * 0.3, LY(0.07 + i * 0.035)], [LW * 0.6, LY(0.04 + i * 0.035)], [LW, LY(0.06 + i * 0.035)]], 2, 0.3);
                wrap(LW, dx => groove(ctx, [[dx, 0], [dx, LH]], 0.5, 1.4));
                groove(ctx, [[LW / 2, 0], [LW / 2, LH]], 0.4, 1.2);
                groove(ctx, [[0, 6], [LW, 6]], 0.5, 1.2);
                if (kind === 'chino') ridge(ctx, [[LF, LY(0.92)], [LF, LH]], 0.5, 1.5);
                else groove(ctx, [[LF + 8, 0], [LF + 5, LY(0.93)], [3, LY(0.89)]], 0.5, 1.2);
            } else {
                ribs(ctx, 0, LY(0.05), LW, LH, 2, 'rgba(0,0,0,.35)');
                for (let i = 0; i < 2; i++) fold(ctx, [[0, LY(0.08 + i * 0.04)], [LW * 0.5, LY(0.1 + i * 0.04)], [LW, LY(0.08 + i * 0.04)]], 2.2, 0.35);
            }
        }, false);
    }

    const okey = o => Object.keys(o).sort().map(k => k + '=' + o[k]).join(',');
    // materiale del busto. kind: tee, sweater, hoodie, shirt, vest, track, jacket, strapless; logo: { clubId, box }
    function torsoMaterial(kind, o, front, logo) {
        const key = 'T_' + kind + '_' + okey(o) + (logo ? '_' + logo.clubId : '');
        const tex = clothTexture(key, TW, TH, ctx => TORSO_DRAW[kind](ctx, o), true,
            logo ? { img: logoImage(logo.clubId), boxes: [logo.box] } : null, logo ? 2 : 1);
        const flag = kind === 'bomber' ? o.quilt : o.zip;
        const bump = clothTexture('bumpT_' + kind + (flag ? 'Z' : ''), TW, TH, ctx => TORSO_BUMP[kind](ctx, flag), false);
        const rough = { track: 0.5, shirt: 0.72, vest: 0.65, strapless: 0.7, blazer: 0.72, bomber: o.quilt ? 0.42 : 0.55 }[kind] || 0.88;
        return clothMat(key, front, 1, tex, bump, rough, 0.9);
    }
    function armMaterial(kind, o, front, side) {
        const key = 'A_' + kind + '_' + okey(o);
        const tex = clothTexture(key, AW, AH, ctx => ARM_DRAW[kind](ctx, o));
        const rough = { track: 0.5, shirt: 0.72, blazer: 0.72, bomber: o.quilt ? 0.42 : 0.55 }[kind] || 0.88;
        const bk = { long: 'knit', blazer: 'shirt', bomber: 'track' }[kind] || kind;
        return clothMat(key, front, side, tex, armBump(bk), rough, 0.9);
    }
    function legMaterial(kind, o, front, side) {
        const key = 'L_' + kind + '_' + okey(o);
        const tex = clothTexture(key, LW, LH, ctx => LEG_DRAW[kind](ctx, o));
        const rough = { track: 0.55, chino: 0.8 }[kind] || 0.92;
        return clothMat(key, front, side, tex, legBump(kind), rough, 0.9);
    }

    // ---------- cappuccio: rotolo attorno alla base del collo (più spesso dietro) e cappuccio ripiegato
    // sulla schiena. Nel sistema del busto (centro del busto all'origine, davanti +X).
    function hoodGeometry(R, h, female) {
        const D = bodyDetail();
        return geo(['hood2', mm(R), mm(h), female ? 'f' : 'm', D.low ? 'lo' : 'hi'].join('_'), () => {
            const NT = D.low ? 18 : 32, NP = D.low ? 6 : 10;
            const pos = [], idx = [];
            for (let i = 0; i <= NT; i++) {
                const th = i / NT * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
                const back = (1 - c) / 2;
                const t = 0.93 + 0.03 * Math.abs(s) + 0.012 * back;
                const [d, w] = torsoAt(female, t);
                const a = d * R, b = w * R;
                const nx = c / a, nz = s / b, nl = Math.hypot(nx, nz);
                const rt = (0.011 + 0.014 * back * back) * (R / 0.2);
                const cx = a * c + nx / nl * rt * 0.3, cz = b * s + nz / nl * rt * 0.3;
                const cy = -h / 2 + t * h + rt * 0.2 + 0.008 * back;
                for (let j = 0; j <= NP; j++) {
                    const ph = j / NP * Math.PI * 2, rr = rt * Math.cos(ph);
                    pos.push(cx + nx / nl * rr, cy + rt * 1.05 * Math.sin(ph), cz + nz / nl * rr);
                }
            }
            for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) {
                const a0 = i * (NP + 1) + j, b0 = a0 + NP + 1;
                idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1);
            }
            const ring = new THREE.BufferGeometry();
            ring.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            ring.setIndex(idx);
            ring.computeVertexNormals();
            // cappuccio ripiegato sulla parte alta della schiena
            const tb = 0.84, [db] = torsoAt(female, tb);
            const flap = new THREE.SphereGeometry(1, D.low ? 10 : 16, D.low ? 7 : 10);
            flap.scale(0.05 * (R / 0.2), 0.11 * (h / 0.55), 0.13 * (R / 0.2));
            flap.translate(-db * R + 0.016, -h / 2 + tb * h, 0);
            return mergeParts([ring, flap]);
        });
    }
    // tinta unita per cappuccio e colletti, un filo più scura: accanto al tessuto con la texture sembra uguale
    function hoodMat(hex, side) {
        const [r, g, b] = rgbOf(hex).map(c => Math.round(c * 0.88));
        return colorMat((r << 16) | (g << 8) | b, 0.88, side);
    }
    const cordMatFor = hex => colorMat(lumHex(hex) < 0.5 ? 0xf1f5f9 : 0x1f2937, 0.7);
    // cappuccio e cordini come figli del busto (seguono la sua scala); front '-z' ruota il gruppo
    function addHood(torso, mat, cordMat) {
        const ts = torso.userData.torsoShape;
        if (!ts) return null;
        const { R, h, female, front } = ts;
        const g = new THREE.Group();
        if (front === '-z') g.rotation.y = Math.PI / 2;
        g.add(new THREE.Mesh(hoodGeometry(R, h, female), mat));
        // cordini: dal rotolo scendono sul petto seguendone la curva
        const t0 = 0.93, t1 = 0.93 - 0.14 / h;
        const cordGeo = geo('cord2', () => new THREE.CylinderGeometry(0.0055, 0.0055, 1, 5));
        const tipGeo = geo('cordTip', () => new THREE.CylinderGeometry(0.008, 0.008, 0.022, 6));
        [-0.032, 0.032].forEach(z => {
            const surf = t => { const [d, w] = torsoAt(female, t); return d * R * Math.sqrt(Math.max(0, 1 - (z / (w * R)) ** 2)) + 0.009; };
            const x0 = surf(t0), x1 = surf(t1), y0 = -h / 2 + t0 * h, y1 = -h / 2 + t1 * h;
            const L = Math.hypot(x1 - x0, y1 - y0);
            const cord = new THREE.Mesh(cordGeo, cordMat);
            cord.scale.y = L;
            cord.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
            cord.rotation.z = Math.atan2(x1 - x0, -(y1 - y0));
            const tip = new THREE.Mesh(tipGeo, cordMat);
            tip.position.set(x1 + (x1 - x0) / L * 0.008, y1 - 0.008, z);
            tip.rotation.z = cord.rotation.z;
            g.add(cord, tip);
        });
        torso.add(g);
        return g;
    }
    // colletto (alto della tuta o della giacca, o della camicia) attorno alla base del collo
    function addCollar(torso, mat, kind) {
        const ts = torso.userData.torsoShape;
        if (!ts) return null;
        const k = ts.R / 0.2;
        const g = geo('collar2_' + kind + '_' + mm(k), () => kind === 'shirt'
            ? new THREE.CylinderGeometry(0.066 * k, 0.078 * k, 0.05, 18, 1, true)
            : new THREE.CylinderGeometry(0.068 * k, 0.08 * k, 0.05, 18, 1, true));
        const m = new THREE.Mesh(g, mat);
        m.position.y = ts.h / 2 + (kind === 'shirt' ? 0.002 : 0.0);
        torso.add(m);
        return m;
    }

    // ---------- scarpe: sneaker (tomaia e suola in un solo mesh, colori nei vertici)
    const SHOE_STYLES = [
        [[0xf4f4f5, 0xf4f4f5], 16], [[0x18181b, 0xf4f4f5], 18], [[0x1e3a8a, 0xf4f4f5], 6], [[0x6b7280, 0xf4f4f5], 10],
        [[0xb91c1c, 0xf4f4f5], 3], [[0x18181b, 0x18181b], 15], [[0x4a3222, 0x22170f], 12], [[0xcbb89a, 0xf4f4f5], 6],
        [[0xe5e7eb, 0x9a6b43], 5]
    ];
    const DRESS_SHOES = [0x15110e, 0x0d0b09];
    let shoeMat = null;
    const SHOE_MAT = () => shoeMat || (shoeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    function sneakerGeometry(front, upper, sole, dress) {
        const D = bodyDetail();
        return geo(['sneaker', front, upper, sole, dress ? 'd' : 's', D.low ? 'lo' : 'hi'].join('_'), () => {
            const seg = D.low ? 10 : 16, sm = D.low ? 10 : 18;
            const part = (prof, y0, hex) => {
                const g = ellipticLathe(prof, seg, sm, '+x', true, true);
                g.rotateZ(-Math.PI / 2);
                const p = g.attributes.position;
                for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, p.getY(i)) + y0);
                g.deleteAttribute('uv');
                g.computeVertexNormals();
                const c = new THREE.Color(hex), col = new Float32Array(p.count * 3);
                for (let i = 0; i < p.count; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
                g.setAttribute('color', new THREE.BufferAttribute(col, 3));
                return g;
            };
            // [lunghezza dal tallone alla punta, mezza altezza, mezza larghezza]
            const UP = dress
                ? [[-0.092, 0.045, 0.03], [-0.082, 0.07, 0.04], [-0.055, 0.08, 0.045], [-0.01, 0.075, 0.047], [0.04, 0.055, 0.049], [0.09, 0.04, 0.046], [0.13, 0.03, 0.038], [0.165, 0.02, 0.022]]
                : [[-0.095, 0.05, 0.031], [-0.086, 0.077, 0.043], [-0.062, 0.09, 0.049], [-0.02, 0.088, 0.051], [0.03, 0.07, 0.054], [0.08, 0.052, 0.054], [0.125, 0.042, 0.048], [0.155, 0.032, 0.037], [0.168, 0.018, 0.022]];
            const SO = UP.map(([x, , w]) => [x * 1.025 + 0.002, dress ? 0.016 : 0.025, w + 0.006]);
            const g = mergeParts([part(UP, dress ? 0.01 : 0.017, upper), part(SO, 0, sole)]);
            if (front === '-z') g.rotateY(Math.PI / 2);
            return g;
        });
    }

    // ---------- guardaroba del pubblico
    const JEANS = [[0x2b3f63, 30], [0x1d2b45, 25], [0x4f6b8f, 15], [0x1c1c1f, 18], [0x50555c, 8], [0x8aa3c2, 4]];
    const CHINOS = [[0xbfa983, 25], [0x5b4a3a, 15], [0x3a404a, 25], [0x1f2937, 20], [0xe5ddc9, 6], [0x4a5236, 9]];
    const TRACKS = [[0x1e2a4a, 35], [0x18181b, 35], [0x4b5563, 20], [0x7f1d1d, 10]];
    const JACKETS = [[[0x4a6890, 'denim'], 26], [[0x1c1c1e, 'plain'], 26], [[0x55603a, 'plain'], 16], [[0xa88a5e, 'plain'], 12], [[0x1f2a44, 'plain'], 12], [[0x5a2a22, 'plain'], 8]];
    const PLAID_DARK = [0x18181b, 0x1e293b, 0x14532d, 0x7f1d1d];
    const contrastOf = hex => (lumHex(hex) > 0.55 ? 0x1f2937 : 0xf4f4f5);

    // Veste il corpo modellato (upgradeBody) con un capo sopra e uno sotto.
    // top: [kind, opzioni]; pants: [kind, opzioni]; skinHex: per maniche corte, strappi e spalle scoperte
    function applyOutfit(root, top, pants, skinMat) {
        const B = root.userData.bodyParts;
        if (!B) return;
        const front = B.front;
        const skinHex = skinMat ? skinMat.color.getHex() : 0xc99178;
        if (top && B.torso) {
            const [kind, o] = top;
            const oo = kind === 'strapless' ? Object.assign({ skin: skinHex }, o) : o;
            B.torso.material = torsoMaterial(kind, oo, front, top[2]);
            B.sleeves.forEach(({ mesh, side }) => {
                if (kind === 'strapless') { if (skinMat) mesh.material = skinMat; return; }
                const ak = { tee: 'tee', sweater: 'long', hoodie: 'long', shirt: 'shirt', vest: 'shirt', track: 'track', jacket: 'jacket', blazer: 'blazer', bomber: 'bomber' }[kind];
                const ao = ak === 'tee' ? { col: o.col, skin: skinHex }
                    : ak === 'blazer' ? { col: o.col, col2: o.col2 }
                    : ak === 'bomber' ? { col: o.col, col2: o.col2, quilt: o.quilt ? 1 : 0 }
                    : ak === 'long' ? { col: o.col, ribbed: kind === 'sweater' ? 1 : 0, cuff: kind === 'hoodie' ? 0.1 : 0.08 }
                    : ak === 'shirt' ? { col: o.col, pattern: kind === 'vest' ? 'solid' : o.pattern, col2: o.col2 }
                    : ak === 'track' ? { col: o.col, col2: o.col2 != null ? o.col2 : contrastOf(o.col) }
                    : { col: o.col, pattern: o.pattern };
                mesh.material = armMaterial(ak, ao, front, side);
            });
        }
        if (pants) {
            const [kind, o] = pants;
            const oo = o.rip ? Object.assign({ skin: skinHex }, o) : o;
            B.legs.forEach(({ mesh, side }) => { mesh.material = legMaterial(kind, oo, front, side); });
        }
    }

    // capo a caso per un tifoso: il colore del palazzetto (base) resta quello del capo principale
    function pickFanOutfit(base, female, adult, standing, r) {
        const tops = [['tee', 26], ['sweater', 18], ['hoodie', 18], ['shirt', 14], ['jacket', 13], ['track', 6]];
        if (!female && adult) tops.push(['vest', 4]);
        if (female && adult) tops.push(['strapless', 5]);
        const kind = pickWeighted(tops, r());
        let o;
        if (kind === 'tee') o = { col: base, print: pickWeighted([['none', 55], ['band', 15], ['badge', 15], ['big', 15]], r()), col2: contrastOf(base) };
        else if (kind === 'sweater') o = { col: base, print: r() < 0.25 ? 'band' : 'none', col2: contrastOf(base) };
        else if (kind === 'hoodie') o = { col: base, zip: r() < 0.3 ? 1 : 0 };
        else if (kind === 'shirt') {
            const p = pickWeighted([['plaid', 45], ['solid', 35], ['stripes', 20]], r());
            o = p === 'solid' ? { col: r() < 0.5 ? base : pickWeighted([[0xf5f5f4, 50], [0xbcd3ee, 35], [0xe8d9c4, 15]], r()), pattern: 'solid' }
                : p === 'plaid' ? { col: base, pattern: 'plaid', col2: PLAID_DARK[Math.floor(r() * PLAID_DARK.length)] }
                : { col: 0xf4f4f5, pattern: 'stripes', col2: lumHex(base) > 0.8 ? 0x1e3a8a : base };
        } else if (kind === 'jacket') { const [col, pattern] = pickWeighted(JACKETS, r()); o = { col, pattern, col2: base }; }
        else if (kind === 'track') o = { col: lumHex(base) > 0.85 ? 0x1e2a4a : base, col2: lumHex(base) > 0.55 && lumHex(base) <= 0.85 ? 0x1f2937 : 0xf4f4f5 };
        else if (kind === 'vest') o = { col: pickWeighted([[0xf5f5f4, 60], [0xbcd3ee, 40]], r()), vest: pickWeighted([[0x2b2f36, 40], [0x1f2a44, 30], [0x4a3b2c, 15], [0x3f4a3a, 15]], r()), tie: base };
        else o = { col: base };
        let pants;
        if (kind === 'track' && standing && r() < 0.65) pants = ['track', { col: o.col, col2: o.col2 }];
        else {
            const p = r();
            if (p < 0.66) pants = ['jeans', { col: pickWeighted(JEANS, r()), rip: female && adult && r() < 0.28 ? 1 : 0 }];
            else if (p < 0.92 || !standing) pants = ['chino', { col: pickWeighted(CHINOS, r()) }];
            else pants = ['track', { col: pickWeighted(TRACKS, r()), col2: 0xf4f4f5 }];
        }
        return { top: [kind, o], pants, hood: kind === 'hoodie' };
    }

    // Abbigliamento dello staff in panchina (dopo upgradeBody, front '-z').
    // opts: { role: 'coach' | 'equipment', primary, secondary (colori dello staff), random }
    // Allenatore: tuta della squadra, giacca e cravatta, felpa e jeans, giubbotto (anche trapuntato),
    // più di rado gilet o camicia e cravatta. opts.style forza uno stile (prove).
    // Attrezzista: tuta della squadra con le righe su maniche e pantaloni, oppure felpa col cappuccio.
    function dressStaff(root, opts = {}) {
        const B = root.userData.bodyParts;
        if (!B || !B.torso) return null;
        const r = opts.random || Math.random;
        const P = opts.primary, S = opts.secondary;
        const skinMat = root.userData.skinMat || null;
        let top, pants, style;
        const extra = [];
        if (opts.role === 'coach') {
            const tie = lumHex(S) < 0.85 ? S : P;
            const stripe = lumHex(P) > 0.6 ? (lumHex(S) < 0.5 ? S : 0x1f2937) : 0xf4f4f5;
            // tuta, giacca e cravatta, felpa e jeans (busto e maniche li sostituisce poi la giacca modellata di
            // src/game/CoachGarments.js); giubbotto, gilet e camicia restano per chi li chiede con opts.style
            const pick = opts.style || pickWeighted([['track', 36], ['suit', 36], ['hoodie', 28]], r());
            let dress = true;
            if (pick === 'track') {
                style = 'track';
                top = ['track', { col: P, col2: stripe }];
                pants = ['track', { col: P, col2: stripe }];
                extra.push(['collar', P, 'stand']);
                dress = false;
            } else if (pick === 'suit') {
                style = 'suit';
                const suit = pickWeighted([[0x23262d, 35], [0x1b2333, 35], [0x3d424b, 20], [0x111214, 10]], r());
                const shirt = r() < 0.65 ? 0xf5f5f4 : 0xbcd3ee;
                top = ['blazer', { col: suit, col2: shirt, tie }];
                pants = ['chino', { col: suit }];
                extra.push(['collar', shirt, 'shirt']);
            } else if (pick === 'hoodie') {
                style = 'hoodie';
                const col = r() < 0.6 ? P : pickWeighted([[0x1f2937, 50], [0x111214, 30], [0x6b7280, 20]], r());
                top = ['hoodie', { col, zip: r() < 0.3 ? 1 : 0 }];
                pants = ['jeans', { col: pickWeighted(JEANS, r()), rip: 0 }];
                extra.push(['hood', col]);
                dress = false;
            } else if (pick === 'bomber') {
                style = 'bomber';
                const quilt = opts.quilt != null ? !!opts.quilt : r() < 0.5;
                const col = lumHex(P) < 0.45 ? P : pickWeighted([[0x111214, 45], [0x1b2333, 35], [0x2f3a2a, 20]], r());
                top = ['bomber', { col, col2: lumHex(S) > 0.35 || lumHex(col) > 0.3 ? S : 0xf4f4f5, quilt: quilt ? 1 : 0 }];
                pants = r() < 0.55 ? ['jeans', { col: pickWeighted(JEANS, r()), rip: 0 }] : ['chino', { col: pickWeighted(CHINOS, r()) }];
                extra.push(['collar', col, 'stand']);
                dress = r() < 0.4;
            } else if (pick === 'vest') {
                style = 'vest';
                const shirt = r() < 0.6 ? 0xf5f5f4 : 0xbcd3ee;
                const vest = pickWeighted([[0x24272d, 40], [0x1d2638, 35], [0x3b3f46, 15], [0x3a2f26, 10]], r());
                top = ['vest', { col: shirt, vest, tie }];
                pants = ['chino', { col: vest === 0x3a2f26 ? 0x2a211b : 0x22252b }];
                extra.push(['collar', shirt, 'shirt']);
            } else {
                style = 'shirt';
                const shirt = r() < 0.55 ? 0xf5f5f4 : 0xbcd3ee;
                top = ['shirt', { col: shirt, pattern: 'solid', tie, belt: 1 }];
                pants = ['chino', { col: pickWeighted([[0x22252b, 50], [0x1f2937, 30], [0x3a404a, 20]], r()) }];
                extra.push(['collar', shirt, 'shirt']);
            }
            root.userData.shoeStyle = dress ? 'dress' : 'sneaker';
            setShoes(root, dress, r);
        } else {
            const stripe = lumHex(P) > 0.6 ? (lumHex(S) < 0.5 ? S : 0x1f2937) : 0xf4f4f5;
            if (r() < 0.6) {
                style = 'track';
                top = ['track', { col: P, col2: stripe }];
                pants = ['track', { col: P, col2: stripe }];
                extra.push(['collar', P, 'stand']);
            } else {
                style = 'hoodie';
                top = ['hoodie', { col: P, zip: 0 }];
                pants = r() < 0.5 ? ['track', { col: lumHex(P) > 0.5 ? 0x1f2937 : P, col2: stripe }] : ['jeans', { col: pickWeighted(JEANS, r()), rip: 0 }];
                extra.push(['hood', P]);
            }
        }
        applyOutfit(root, top, pants, skinMat);
        root.userData.outfit = { style, top: top[0], colors: top[1] };
        extra.forEach(([what, col, kind]) => {
            if (what === 'collar') addCollar(B.torso, hoodMat(col, THREE.DoubleSide), kind);
            else addHood(B.torso, hoodMat(col), cordMatFor(col));
        });
        return style;
    }

    // ---------- materiali dei tifosi di una squadra (maglia, felpa, bandierina), in cache per club
    const gearCache = {};
    const hexStr = v => (typeof v === 'number' ? '#' + v.toString(16).padStart(6, '0') : v);
    function lum(hex) {
        const n = parseInt(String(hex).replace('#', ''), 16);
        return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    }
    function logoImage(clubId) {
        const file = TEAM_DATA.logos && TEAM_DATA.logos[clubId];
        if (!file) return null;
        const img = new Image();
        img.src = 'assets/logos/' + file;
        return img;
    }
    // canvas -> texture; il logo viene disegnato appena l'immagine è pronta
    function canvasTexture(w, h, drawBase, logo, logoBoxes) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        drawBase(ctx, w, h);
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        const drawLogo = () => {
            logoBoxes.forEach(([cx, cy, size]) => {
                const k = Math.min(size / logo.naturalWidth, size / logo.naturalHeight);
                const lw = logo.naturalWidth * k, lh = logo.naturalHeight * k;
                ctx.drawImage(logo, cx - lw / 2, cy - lh / 2, lw, lh);
            });
            tex.needsUpdate = true;
        };
        if (logo && logoBoxes && logoBoxes.length) {
            if (logo.complete && logo.naturalWidth) drawLogo();
            else logo.addEventListener('load', drawLogo, { once: true });
        }
        return tex;
    }

    function fanGear(clubId) {
        if (gearCache[clubId]) return gearCache[clubId];
        const theme = (TEAM_DATA.rosterThemes && TEAM_DATA.rosterThemes[clubId]) || { primary: '#1e293b', secondary: '#f8fafc' };
        const club = (window.CLUB_ROSTERS && CLUB_ROSTERS[clubId]) || TEAM_DATA.rosters[clubId] || {};
        let primary = hexStr(theme.primary), secondary = hexStr(theme.secondary);
        // se i due colori sono quasi uguali il secondo diventa bianco o nero
        if (Math.abs(lum(primary) - lum(secondary)) < 0.18) secondary = lum(primary) > 0.5 ? '#111111' : '#ffffff';
        const ink = lum(primary) > 0.55 ? '#111111' : '#ffffff';
        const logo = logoImage(clubId);
        // Sul cilindro del busto u = 0.25 è il davanti (+X locale), u = 0.75 la schiena.
        const nums = [];
        ((club.lines && club.lines[0]) || []).forEach(p => p && p.num && nums.push(String(p.num)));
        if (!nums.length) nums.push('10');
        const jerseys = nums.slice(0, 4).map(num => new THREE.MeshStandardMaterial({
            roughness: 0.62,
            map: canvasTexture(512, 256, (ctx, W, H) => {
                ctx.fillStyle = primary; ctx.fillRect(0, 0, W, H);
                ctx.fillStyle = secondary; ctx.fillRect(0, 0, W, 34);             // spalle
                ctx.fillRect(0, 196, W, 14); ctx.fillRect(0, 220, W, 8);          // righe in fondo
                ctx.font = '900 112px Arial, sans-serif';
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.lineWidth = 8; ctx.strokeStyle = ink === '#ffffff' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.7)';
                ctx.strokeText(num, W * 0.75, 118);
                ctx.fillStyle = secondary; ctx.fillText(num, W * 0.75, 118);       // numero sulla schiena
            }, logo, [[128, 110, 84]])
        }));
        // felpe col cappuccio nei colori della squadra (tascone, coste, logo sul petto): vedi applyOutfit
        const hoodies = [primary, secondary].map(col => {
            const hex = parseInt(col.slice(1), 16);
            return { col: hex, plain: hoodMat(hex), string: cordMatFor(hex) };
        });
        const flagMat = new THREE.MeshStandardMaterial({
            roughness: 0.85, side: THREE.DoubleSide,
            map: canvasTexture(256, 160, (ctx, W, H) => {
                ctx.fillStyle = primary; ctx.fillRect(0, 0, W, H / 2);
                ctx.fillStyle = secondary; ctx.fillRect(0, H / 2, W, H / 2);
            }, logo, [[128, 80, 112]])
        });
        gearCache[clubId] = { primary, secondary, jerseys, jerseySleeve: colorMat(parseInt(primary.slice(1), 16), 0.62), hoodies, flagMat };
        return gearCache[clubId];
    }

    // ---------- capelli
    // Capelli lunghi delle donne: 'long' (sulle spalle) e 'bob' (alla mascella) sono il "sipario" della
    // variante (src/game/Heads.js), che cade dal cranio e lascia libero il viso; 'ponytail' è una coda
    // dietro la nuca sopra la cuffia.
    function addLongHair(head, headGroup, hairMat, style) {
        if (style === 'ponytail') {
            const tail = new THREE.Mesh(geo('pony', () => new THREE.SphereGeometry(0.07, 10, 8)), hairMat);
            tail.scale.set(0.75, 1.9, 0.75);
            tail.position.set(-0.17, -0.04, 0);
            tail.rotation.z = -0.35;
            const tie = new THREE.Mesh(geo('ponytie', () => new THREE.SphereGeometry(0.035, 8, 6)), hairMat);
            tie.position.set(-0.145, 0.06, 0);
            headGroup.add(tail, tie);
            return;
        }
        const g = head.userData.headVariant != null && HEADS()
            ? HEADS().longHairGeometry(head.userData.headVariant, headRadius(head), style) : null;
        if (!g) return;
        const m = new THREE.Mesh(g, colorMat(hairMat.color.getHex(), 0.8, THREE.DoubleSide));
        m.position.copy(head.position);
        m.quaternion.copy(head.quaternion);
        m.scale.copy(head.scale);
        m.userData.skullFit = true;          // segue già il cranio: fitToSkull non lo stringe
        headGroup.add(m);
    }

    function pickHairColor(female, adult, r) {
        const palette = adult ? HAIR_COLORS : HAIR_COLORS_YOUNG;
        return pickWeighted(female ? palette.filter(c => c[0] !== 0xd8d6d0) : palette, r());
    }

    function styleHair(head, hair, headGroup, female, adult, r, color) {
        const hairMat = colorMat(color, 0.8);
        if (!hair) return;
        if (!female && adult && r() < 0.08) {
            // calvo: niente calotta; a volte resta la corona di capelli su nuca e tempie
            hair.visible = false;
            if (r() < 0.6) {
                const fringe = new THREE.Mesh(geo('fringe', () => new THREE.SphereGeometry(0.149, 14, 5, -1.9, 3.8, Math.PI * 0.44, Math.PI * 0.17)),
                    colorMat(r() < 0.5 ? 0x8d8d8d : color, 0.85));
                headGroup.add(fringe);
            }
            return;
        }
        hair.material = hairMat;
        if (female) addLongHair(head, headGroup, hairMat, pickWeighted([['long', 55], ['ponytail', 15], ['bob', 30]], r()));
    }

    // ---------- abbigliamento
    function dressFan(bodyPivot, torso, arms, clubId, kind, r) {
        const gear = fanGear(clubId);
        if (kind === 'jersey') {
            torso.material = gear.jerseys[Math.floor(r() * gear.jerseys.length)];
            arms.forEach(a => { const sl = a.children.find(c => c.isMesh); if (sl) sl.material = gear.jerseySleeve; });
        } else if (kind === 'hoodie') {
            const hd = gear.hoodies[r() < 0.72 ? 0 : 1];
            const root = bodyPivot.parent;
            const logo = logoImage(clubId) ? { clubId, box: [FX, TY(0.66), 44] } : null;
            applyOutfit(root, ['hoodie', { col: hd.col, zip: 0 }, logo], null, root.userData.skinMat);
            addHood(torso, hd.plain, hd.string);
        }
    }

    function addFlag(arm, clubId) {
        const gear = fanGear(clubId);
        const pivot = new THREE.Group();
        pivot.position.set(0, -0.44, 0);                       // nella mano
        const stick = new THREE.Mesh(geo('flagstick', () => new THREE.CylinderGeometry(0.008, 0.008, 0.62, 5)), colorMat(0x3f3a35, 0.6));
        stick.position.y = 0.22;
        const cloth = new THREE.Mesh(geo('flagcloth', () => new THREE.PlaneGeometry(0.36, 0.23, 4, 1)), gear.flagMat);
        cloth.rotation.y = Math.PI / 2;                        // rivolta verso la pista (+X locale)
        cloth.position.set(0, 0.41, 0.185);
        pivot.add(stick, cloth);
        pivot.userData.cloth = cloth;
        arm.add(pivot);
        // la mano destra stringe l'asta: il pugno segue la bandierina (che resta verticale mentre il braccio
        // oscilla), girato di 90° perché l'asta attraversi le dita chiuse, pollice in su
        const old = arm.children.find(c => c.isMesh && (c.userData.isHand || (c.geometry && c.geometry.type === 'SphereGeometry')));
        if (old) {
            const fist = makeHand(old.material, 1, 'fist', '+x');
            fist.rotation.z = Math.PI / 2;
            fist.position.set(-0.058, 0, 0.02);
            pivot.add(fist);
            arm.remove(old);
            if (!old.userData.isHand) old.geometry.dispose();
        }
        return pivot;
    }

    // Chiamata per ogni tifoso subito dopo maybeMakeCrowdChild(): headGroup è figlio di bodyPivot,
    // la testa è il primo figlio di headGroup e la calotta dei capelli il secondo; il busto è il primo
    // mesh di bodyPivot e le braccia sono i gruppi di bodyPivot (quello con z > 0 è il destro).
    // opts (facoltativo): { female: true/false (forza il sesso), gear: false (niente maglia/felpa/bandierina),
    //                      shoes: false (niente scarpe, per chi mette i pattini) }
    function decorateCrowdMember(root, headGroup, isChild, opts = {}) {
        const bodyPivot = headGroup && headGroup.parent;
        if (!bodyPivot || typeof matchConfig === 'undefined') return;
        const r = Math.random;
        const head = headGroup.children[0], hair = headGroup.children[1];
        const torso = bodyPivot.children.find(c => c.isMesh);
        const arms = bodyPivot.children.filter(c => c.isGroup && c !== headGroup);
        const rightArm = arms.find(a => a.position.z > 0);
        const adult = !isChild;
        const female = opts.female != null ? !!opts.female : r() < FEMALE_RATIO;
        root.userData.female = female;

        // volto: testa modellata (anche anziani tra gli adulti), barba/baffi e colore dei capelli;
        // opts.look (giocatori del riscaldamento): il volto vero del giocatore, come in partita (playerTraits)
        const look = opts.look;
        const hairColor = look ? look.hair : pickHairColor(female, adult, r);
        let facial = 'none';
        if (look) facial = look.facial || 'none';
        else if (!female && adult) {
            const f = r();
            facial = f < 0.22 ? FACIAL_HAIR[Math.floor(r() * FACIAL_HAIR.length)] : f < 0.42 ? 'stubble' : 'none';
        }
        const variant = look
            ? applyHead(head, { variant: look.variant, female, facial, hair: hairColor })
            : applyHead(head, { female, age: adult ? 'any' : 'young', facial, hair: hairColor, crowd: true });
        const skinMat = variant != null ? skinMaterial(variant) : null;
        root.userData.skinMat = skinMat;

        // mani con le dita e corpo modellato al posto dei cilindri (collo e mani del colore del volto)
        arms.forEach(a => {
            const hand = replaceSphereHand(a, a.position.z > 0 ? 1 : -1, 'relaxed', '+x');
            if (hand && skinMat) hand.material = skinMat;
        });
        const handMesh = arms.length && arms[0].children.find(c => c.userData && c.userData.isHand);
        upgradeBody(root, bodyPivot, arms, { female, torsoScale: female ? 0.95 : 1, front: '+x', skinMat: skinMat || (handMesh ? handMesh.material : null), random: r, shoes: opts.shoes });

        styleHair(head, hair, headGroup, female, adult, r, hairColor);
        fitToSkull(head, headGroup.children);

        // corporatura: le donne un filo più minute
        if (female && torso) {
            torso.scale.set(0.95, 0.98, 0.95);   // la sagoma femminile è già nel profilo del busto
        }

        if (opts.gear === false) return;
        // vestiti: il colore che il palazzetto ha dato al busto resta quello del capo principale
        const outfit = torso && pickFanOutfit(torso.material.color ? torso.material.color.getHex() : 0x334155, female, adult,
            !!(root.userData.bodyParts && root.userData.bodyParts.standing), r);
        if (outfit) {
            applyOutfit(root, outfit.top, outfit.pants, skinMat);
            const col = outfit.top[1].col;
            if (outfit.hood) addHood(torso, hoodMat(col), cordMatFor(col));
            else if (outfit.top[0] === 'track') addCollar(torso, hoodMat(col, THREE.DoubleSide), 'stand');
            else if (outfit.top[0] === 'shirt' || outfit.top[0] === 'vest') addCollar(torso, hoodMat(col, THREE.DoubleSide), 'shirt');
            root.userData.outfit = outfit.top[0];
        }
        // tifo: 10% ospiti, il resto casa
        const guest = r() < GUEST_FAN_RATIO;
        const clubId = guest ? matchConfig.guestClub : matchConfig.homeClub;
        if (!clubId || !TEAM_DATA.rosterThemes[clubId]) return;
        root.userData.fanOf = guest ? 'guest' : 'home';
        const gearChance = guest ? 0.75 : 0.42;   // gli ospiti in trasferta si fanno riconoscere
        const g = r();
        if (torso && g < gearChance) {
            // via il capo scelto sopra (cappuccio o colletto), resta il pantalone
            torso.children.slice().forEach(c => torso.remove(c));
            dressFan(bodyPivot, torso, arms, clubId, g < gearChance * 0.5 ? 'jersey' : 'hoodie', r);
            root.userData.outfit = 'gear';
        }
        if (rightArm && r() < (guest ? 0.3 : 0.15)) root.userData.flagPivot = addFlag(rightArm, clubId);
    }

    // ---------- stemma della squadra sul petto (giacche dello staff)
    const crestTexCache = {};
    function crestTexture(clubId) {
        if (crestTexCache[clubId] !== undefined) return crestTexCache[clubId];
        const file = TEAM_DATA.logos && TEAM_DATA.logos[clubId];
        const tex = file ? new THREE.TextureLoader().load('assets/logos/' + file) : null;
        if (tex) tex.anisotropy = 4;
        return (crestTexCache[clubId] = tex);
    }

    // Stemma cucito sul lato sinistro del petto, appoggiato sulla sagoma del busto modellato
    // (serve upgradeBody prima). opts: { t: altezza sul busto 0..1, size }
    function addChestCrest(bodyPivot, clubId, opts = {}) {
        const torso = bodyPivot && bodyPivot.children.find(c => c.isMesh && c.userData.torsoShape);
        const tex = clubId && crestTexture(clubId);
        if (!torso || !tex) return null;
        const { R, h, female, front } = torso.userData.torsoShape;
        const t = opts.t != null ? opts.t : 0.6, size = opts.size || 0.095;
        if (opts.center) {
            // stemma grande al centro del petto: il piano è piegato sulla sagoma del busto (niente bordi sospesi)
            const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.6 });
            const key = ['crestC', mm(R), mm(h), mm(size), mm(t), female ? 'f' : 'm', front].join('_');
            const g = geo(key, () => {
                const pg = new THREE.PlaneGeometry(size, size, 12, 8);
                const p = pg.attributes.position;
                for (let i = 0; i < p.count; i++) {
                    const u = p.getX(i), v = p.getY(i);
                    const [dd, ww] = torsoAt(female, t + v / h);
                    const Wd = ww * R, Dd = dd * R;
                    const depth = Dd * Math.sqrt(Math.max(0, 1 - (u / Wd) * (u / Wd))) + 0.005;
                    // chi guarda +X ha la sinistra verso -Z (la destra dell'immagine va verso -Z);
                    // chi guarda -Z ha la sinistra verso -X
                    if (front === '-z') p.setXYZ(i, -u, v, -depth);
                    else p.setXYZ(i, depth, v, -u);
                }
                pg.computeVertexNormals();
                return pg;
            });
            const crest = new THREE.Mesh(g, mat);
            crest.position.y = torso.position.y + (t - 0.5) * h;
            bodyPivot.add(crest);
            return crest;
        }
        const [d, w] = torsoAt(female, t);
        const D = d * R, Wd = w * R;
        // posizione sul petto: a metà fra lo sterno e il fianco, sull'ellisse della sezione
        const off = Wd * 0.42;
        const depth = D * Math.sqrt(Math.max(0, 1 - (off / Wd) * (off / Wd))) + 0.004;
        // normale dell'ellisse in quel punto: lo stemma segue la curvatura
        const yaw = Math.atan2(off / (Wd * Wd), depth / (D * D));
        const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.6 });
        const crest = new THREE.Mesh(geo('crestPlane', () => new THREE.PlaneGeometry(1, 1)), mat);
        crest.scale.set(size, size, 1);
        const y = torso.position.y + (t - 0.5) * h;
        // chi guarda +X ha la sinistra verso -Z; chi guarda -Z ha la sinistra verso -X
        if (front === '-z') {
            crest.position.set(-off, y, -depth);
            crest.rotation.set(-0.12, Math.PI + yaw, 0, 'YXZ');
        } else {
            crest.position.set(depth, y, -off);
            crest.rotation.set(-0.12, Math.PI / 2 - yaw, 0, 'YXZ');
        }
        bodyPivot.add(crest);
        return crest;
    }

    // pantaloncini della tuta: le UV di shortsGeometry sono quelle dei lathe (u = 0 fianco, 0.25 davanti, v dal basso)
    function sweatShortsMaterial(col) {
        const stripe = lumHex(col) > 0.6 ? 0x1f2937 : 0xf4f4f5;
        const tex = clothTexture('sweatShorts_' + col, 64, 128, (ctx, W, H) => {
            ctx.fillStyle = tone(col); ctx.fillRect(0, 0, W, H);
            grain(ctx, W, H, 0.08, 0.45);
            // riga sui due fianchi
            ctx.fillStyle = tone(stripe);
            wrap(W, dx => ctx.fillRect(dx - 2, 0, 4, H));
            ctx.fillRect(W / 2 - 2, 0, 4, H);
            // orlo e tasche oblique (la vita resta sotto la felpa)
            ctx.fillStyle = tone(col, -0.18); ctx.fillRect(0, H - 6, W, 6);
            line(ctx, [[W * 0.1, 20], [W * 0.04, 70]], tone(col, -0.35), 1.2, 0);
            line(ctx, [[W * 0.4, 20], [W * 0.46, 70]], tone(col, -0.35), 1.2, 0);
        });
        const bump = clothTexture('bumpSweatShorts', 64, 128, (ctx, W, H) => {
            ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
            grain(ctx, W, H, 0.14, 0.45);
            groove(ctx, [[0, H - 6], [W, H - 6]], 0.5, 1.4);
            for (let i = 0; i < 3; i++) fold(ctx, [[W * 0.15, 30 + i * 22], [W * 0.25, 34 + i * 22], [W * 0.35, 30 + i * 22]], 2, 0.25);
        }, false);
        return clothMat('sweatShorts_' + col, '+x', 1, tex, bump, 0.9, 0.9);
    }

    // ---------- persona in piedi (bar, operatori, gente nei corridoi): stessa costruzione del pubblico
    // dei palazzetti, poi mani, volto, capelli e corpo modellati. Guarda verso +X locale.
    // opts: { female, top: colore maglia, pants, apron: colore grembiule, cap: colore cappellino, skin,
    //         shortSleeves, shorts: colore dei pantaloncini (gambe scoperte), socks: colore dei calzettoni,
    //         skates (pattini in linea: chi li usa va alzato di SKATE_LIFT), stick (bastone tenuto davanti),
    //         crestClub: stemma della squadra sul petto, hoodie: felpa col cappuccio (top = colore) e
    //         pantaloncini della tuta, per i giocatori del riscaldamento }
    function makePerson(opts = {}) {
        const root = new THREE.Group();
        const top = new THREE.MeshStandardMaterial({ color: opts.top != null ? opts.top : 0x334155, roughness: 0.7 });
        const pantsM = colorMat(opts.pants != null ? opts.pants : 0x1e293b, 0.8);
        const skinM = colorMat(opts.skin != null ? opts.skin : 0xd9a98f, 0.6);
        const hairM = colorMat(0x2a1d14, 0.8);
        [-0.11, 0.11].forEach(lz => {
            const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM);
            lg.position.set(0, 0.41, lz);
            root.add(lg);
        });
        const bodyPivot = new THREE.Group();
        bodyPivot.position.set(0, 0.82, 0);
        root.add(bodyPivot);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), top);
        torso.position.y = 0.27;
        bodyPivot.add(torso);
        const headGroup = new THREE.Group();
        headGroup.position.y = 0.69;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), skinM);   // diventa una testa modellata
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM);
        hair.position.x = -0.015;
        headGroup.add(head, hair);
        bodyPivot.add(headGroup);
        const arm = sz => {
            const ap = new THREE.Group();
            ap.position.set(0, 0.48, sz);
            const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), top);
            sl.position.y = -0.21;
            const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), skinM);
            hd.position.y = -0.44;
            ap.add(sl, hd);
            bodyPivot.add(ap);
            return ap;
        };
        const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
        decorateCrowdMember(root, headGroup, false, { female: opts.female, gear: false, shoes: opts.skates ? false : undefined, look: opts.look });
        // grembiule: telo sul davanti di busto e cosce, con il laccio in vita
        if (opts.apron != null) {
            const ts = torso.userData.torsoShape;
            const R = ts ? ts.R : 0.195;
            const [d] = ts ? torsoAt(ts.female, 0.4) : [0.75];
            const apronM = colorMat(opts.apron, 0.85, THREE.DoubleSide);
            // spicchio di cilindro aperto, centrato sul davanti (+X)
            const apron = new THREE.Mesh(geo('apron', () => new THREE.CylinderGeometry(1, 1.08, 1, 14, 1, true, Math.PI / 2 - 0.9, 1.8)), apronM);
            apron.scale.set(d * R + 0.014, 0.6, R * 0.98);
            apron.position.set(0, 0.04, 0);
            bodyPivot.add(apron);
            const tie = new THREE.Mesh(geo('apronTie', () => new THREE.TorusGeometry(1, 0.012, 4, 24)), apronM);
            tie.scale.set(d * R + 0.016, R * 0.96, 1);
            tie.rotation.x = Math.PI / 2;
            tie.position.y = 0.2;
            bodyPivot.add(tie);
        }
        if (opts.cap != null) {
            const capM = colorMat(opts.cap, 0.7);
            const crown = new THREE.Mesh(geo('capCrown', () => new THREE.SphereGeometry(0.155, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)), capM);
            crown.position.set(-0.01, 0.03, 0);
            const visor = new THREE.Mesh(geo('capVisor', () => new THREE.CylinderGeometry(0.11, 0.11, 0.012, 14, 1, false, 0, Math.PI)), capM);
            visor.scale.set(1, 1, 0.75);
            visor.position.set(0.1, 0.035, 0);
            visor.rotation.z = -0.12;
            headGroup.add(crown, visor);
            fitToSkull(head, [crown, visor]);
        }
        const skin = root.userData.skinMat || skinM;   // pelle del volto (braccia e gambe scoperte)
        // felpa col cappuccio (giocatori del riscaldamento): tascone, coste, cappuccio e logo della squadra
        // sul petto; con il bastone le maniche lunghe arrivano ai guanti da hockey
        let hoodieArms = null;
        if (opts.hoodie) {
            const col = opts.top != null ? opts.top : 0x6b7280;
            const logo = opts.crestClub && logoImage(opts.crestClub) ? { clubId: opts.crestClub, box: [FX, TY(0.62), 40] } : null;
            applyOutfit(root, ['hoodie', { col, zip: 0 }, logo], null, skin);
            const plain = hoodMat(col);
            addHood(torso, plain, cordMatFor(col));
            const upper = armMaterial('long', { col, ribbed: 0, cuff: 0.001 }, '+x', 1);
            hoodieArms = { top: plain, upper, fore: armMaterial('long', { col, ribbed: 0, cuff: 0.14 }, '+x', 1), joint: upper };
        }
        const out = { mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: 0, phase: Math.random() * Math.PI * 2, standing: true };

        // maniche corte (senza bastone): il braccio diventa pelle, la manica modellata copre spalla e metà braccio
        if (opts.shortSleeves && !opts.stick && !opts.hoodie) {
            [leftArmPivot, rightArmPivot].forEach(ap => {
                const arm = ap.children.find(c => c.isMesh && !c.userData.isHand && c.material === top);
                if (arm) arm.material = skin;
                ap.add(new THREE.Mesh(sleeveGeometry(), top));
            });
        }
        // pantaloncini e calzettoni modellati sulla gamba (niente tubi): le gambe diventano pelle
        const legs = root.children.filter(c => c.isMesh && c.material === pantsM);
        if (opts.shorts != null) {
            // pantaloncini della tuta (con la felpa): riga laterale, coste in vita e cordino
            const shortsM = opts.hoodie ? sweatShortsMaterial(opts.shorts) : colorMat(opts.shorts, 0.75);
            const socksM = colorMat(opts.socks != null ? opts.socks : opts.shorts, 0.8);
            legs.forEach(leg => { leg.material = skin; });
            const spots = legs.map(l => [l.position.x, l.position.z]);
            const key = spots.map(p => p.map(mm).join(',')).join(';') + (bodyDetail().low ? '_lo' : '_hi');
            root.add(new THREE.Mesh(geo('wuShorts_' + key, () => shortsGeometry(spots)), shortsM));
            root.add(new THREE.Mesh(geo('wuSocks_' + key, () => socksGeometry(spots)), socksM));
        }
        // pattini in linea come quelli dei giocatori in partita: scarpetta arrotondata con punta, collarino,
        // linguetta, telaio e quattro ruote (le ruote toccano y = -SKATE_LIFT). Un mesh per materiale.
        if (opts.skates) {
            const spots = legs.map(l => [l.position.x, l.position.z]);
            const key = 'skates2_' + spots.map(p => p.map(mm).join(',')).join(';') + (bodyDetail().low ? '_lo' : '_hi');
            const parts = geo(key, () => skateGeometries(spots));
            root.add(new THREE.Mesh(parts.boot, colorMat(0x141416, 0.35)), new THREE.Mesh(parts.tongue, colorMat(0xf1f1f1, 0.6)),
                new THREE.Mesh(parts.chassis, CHASSIS_MAT()), new THREE.Mesh(parts.wheels, colorMat(0xf5c518, 0.35)));
        }
        // bastone impugnato a due mani: braccia con gomito e guanti da hockey (al posto delle mani), che
        // a ogni fotogramma (updateGrip) si chiudono sull'asta qualunque sia la rotazione del bastone.
        // stickGroup ruota attorno alla mano alta (rotation.y = colpo laterale), stickBlade è il punto
        // della lama dove sta il disco.
        if (opts.stick) {
            const gloveM = colorMat(opts.gloves != null ? opts.gloves : 0x111114, 0.5);
            const trimM = colorMat(opts.gloves === 0xffffff ? 0x14235a : 0xffffff, 0.5);
            const arms = [leftArmPivot, rightArmPivot].map((ap, i) => buildAthleteArm(ap, i ? 1 : -1, hoodieArms ? hoodieArms.top : top, skin, gloveM, trimM, hoodieArms));
            const stick = new THREE.Group();
            stick.rotation.order = 'YXZ';
            stick.position.set(STICK.px, STICK.py, STICK.pz);       // mano alta
            const tilt = new THREE.Group();
            tilt.rotation.order = 'ZYX';
            tilt.rotation.set(STICK.tx, 0, STICK.tz);               // l'asta scende in avanti e verso destra
            stick.add(tilt);
            // lunghezza dell'asta perché il tallone della lama arrivi al pavimento
            const dir = new THREE.Vector3(0, -1, 0).applyEuler(tilt.rotation);
            const shaftLen = (STICK.py - (-SKATE_LIFT + 0.03)) / -dir.y;
            // stessa grafica delle stecche dei giocatori (marchio inventato, index.html), se disponibile
            const stickModel = ['nexa', 'vortex', 'apex'][Math.floor(Math.random() * 3)];
            const shaftMat = typeof getStickBrandMaterial === 'function' ? getStickBrandMaterial(stickModel) : colorMat(0x1f2937, 0.4);
            const shaft = new THREE.Mesh(geo('wuShaft_' + mm(shaftLen), () => new THREE.BoxGeometry(0.03, shaftLen + 0.09, 0.042)), shaftMat);
            shaft.position.y = -shaftLen / 2 + 0.045;
            const knob = new THREE.Mesh(geo('wuKnob', () => roundedBox(0.036, 0.07, 0.048, 0.01)), colorMat(0xf2f2f2, 0.9));
            knob.position.y = 0.07;
            tilt.add(shaft, knob);
            // lama piatta sul pavimento: dal tallone (fondo dell'asta) verso destra e un po' in avanti,
            // faccia di diritto verso il davanti; nastro sulla metà centrale
            const heel = dir.clone().multiplyScalar(shaftLen);
            const bDir = new THREE.Vector3(0.45, 0, 0.89);              // verso della punta della lama
            const bFace = new THREE.Vector3(0.89, 0, -0.45);            // faccia di diritto
            const bladeYaw = Math.atan2(-bDir.z, bDir.x);
            const bladeY = -SKATE_LIFT + 0.04 - STICK.py;                   // nel sistema del bastone (perno alla mano alta)
            const blade = new THREE.Mesh(geo('wuBlade2', () => {
                const g = roundedBox(0.3, 0.075, 0.016, 0.006);
                const p = g.attributes.position;                        // lama curva verso la faccia di diritto
                for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + 0.15) / 0.3; p.setZ(i, p.getZ(i) - t * t * 0.035); }
                g.computeVertexNormals();
                return g;
            }), colorMat(0x0c0c0e, 0.35));
            blade.rotation.y = bladeYaw;
            blade.position.set(heel.x + bDir.x * 0.14, bladeY, heel.z + bDir.z * 0.14);
            const tape = new THREE.Mesh(geo('wuTape', () => roundedBox(0.15, 0.079, 0.022, 0.006)), colorMat(Math.random() < 0.5 ? 0xf4f4f4 : 0x1a1a1d, 0.95));
            tape.rotation.y = bladeYaw;
            tape.position.set(heel.x + bDir.x * 0.16 + bFace.x * 0.004, bladeY, heel.z + bDir.z * 0.16 + bFace.z * 0.004);
            const tip = new THREE.Object3D();
            tip.position.set(heel.x + bDir.x * 0.15 + bFace.x * 0.05, bladeY - 0.02, heel.z + bDir.z * 0.15 + bFace.z * 0.05);
            stick.add(blade, tape, tip);
            root.add(stick);
            out.stickGroup = stick;
            out.stickBlade = tip;
            // impugnature sull'asta (nel sistema dell'asta): mano sinistra in cima, destra più in basso
            const grips = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -STICK.gap, 0)];
            const gw = new THREE.Vector3();
            out.updateGrip = () => {
                root.updateWorldMatrix(true, true);
                arms.forEach((arm, i) => {
                    tilt.localToWorld(gw.copy(grips[i]));
                    solveArm(arm, gw, root);
                });
            };
            out.updateGrip();
        }
        if (opts.crestClub && !opts.hoodie) addChestCrest(bodyPivot, opts.crestClub, opts.crestSize ? { t: 0.69, size: opts.crestSize, center: true } : { t: 0.62, size: 0.1 });
        out.lift = opts.skates ? SKATE_LIFT : 0;
        return out;
    }
    const SKATE_LIFT = 0.1;
    // bastone dei giocatori in riscaldamento (sistema della persona, guarda +X, destra = +Z): mano alta,
    // inclinazione dell'asta e distanza fra le mani, scelte perché le braccia ci arrivino per tutto il
    // movimento del colpo (busto piegato in avanti di ~0.2 rad)
    const STICK = { px: 0.2, py: 1.0, pz: 0.12, tx: -0.25, tz: 0.38, gap: 0.27 };
    const ARM_UPPER = 0.28, ARM_LOWER = 0.3;      // spalla-gomito, gomito-centro del guanto

    let chassisMat = null;
    const CHASSIS_MAT = () => chassisMat || (chassisMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.75, roughness: 0.25 }));

    // parallelepipedo arrotondato (quello dei giocatori se disponibile), sempre una copia propria
    function roundedBox(w, h, d, r) {
        return typeof createRoundedBoxGeometry === 'function' ? createRoundedBoxGeometry(w, h, d, r).clone() : new THREE.BoxGeometry(w, h, d);
    }
    // copia non indicizzata -> indicizzata per mergeParts (che vuole posizioni, normali e indici)
    function indexed(g) {
        if (g.index) return g;
        const n = g.attributes.position.count, idx = [];
        for (let i = 0; i < n; i++) idx.push(i);
        g.setIndex(idx);
        return g;
    }

    // manica corta modellata: segue spalla e bicipite, orlo chiuso (dal basso si vede la stoffa)
    function sleeveGeometry() {
        const D = bodyDetail();
        return geo('sleeve2' + (D.low ? '_lo' : '_hi'), () => ellipticLathe([
            [-0.16, 0.062, 0.066], [-0.12, 0.064, 0.068], [-0.05, 0.068, 0.072], [0.0, 0.069, 0.072], [0.035, 0.06, 0.064], [0.06, 0.04, 0.045]
        ], Math.max(10, D.seg - 4), D.sm, '+x', true, true));
    }

    // pantaloncini: bacino unico che copre le due anche e due gambe svasate sulle cosce (gamba alta 0.82, piedi a y = 0)
    function shortsGeometry(spots) {
        const D = bodyDetail(), seg = Math.max(10, D.seg - 4);
        const parts = [ellipticLathe([
            [0.69, 0.128, 0.2], [0.74, 0.142, 0.222], [0.79, 0.148, 0.222], [0.83, 0.143, 0.2], [0.86, 0.134, 0.178]
        ], D.seg, D.sm, '+x', true, true)];
        spots.forEach(([x, z]) => {
            const g = ellipticLathe([[0.5, 0.104, 0.108], [0.56, 0.104, 0.108], [0.66, 0.106, 0.11], [0.76, 0.104, 0.108]], seg, 0, '+x', true, true);
            g.translate(x, 0, z);
            parts.push(g);
        });
        return mergeParts(parts);
    }

    // calzettoni aderenti dalla caviglia a sotto il ginocchio (seguono il profilo di standingLegGeometry)
    function socksGeometry(spots) {
        const D = bodyDetail(), seg = Math.max(10, D.seg - 6);
        return mergeParts(spots.map(([x, z]) => {
            const g = ellipticLathe([
                [0.02, 0.047, 0.049], [0.06, 0.051, 0.053], [0.16, 0.067, 0.07], [0.25, 0.066, 0.069], [0.36, 0.059, 0.062], [0.42, 0.062, 0.065], [0.45, 0.066, 0.069]
            ], seg, D.sm, '+x', true, true);
            g.translate(x, 0, z);
            return g;
        }));
    }

    // pattini dei giocatori in partita, girati verso +X: { boot, tongue, chassis, wheels }
    function skateGeometries(spots) {
        const D = bodyDetail(), L = -SKATE_LIFT;
        const boot = [], tongue = [], chassis = [], wheels = [];
        spots.forEach(([x, z]) => {
            const up = indexed(roundedBox(0.26, 0.13, 0.105, 0.035)); up.translate(x + 0.03, L + 0.155, z); boot.push(up);
            const toe = new THREE.SphereGeometry(0.055, D.low ? 10 : 14, D.low ? 6 : 10); toe.scale(1.35, 0.75, 0.95); toe.translate(x + 0.155, L + 0.13, z); boot.push(toe);
            const cuff = ellipticLathe([[0.0, 0.078, 0.074], [0.05, 0.082, 0.078], [0.08, 0.08, 0.076]], D.low ? 10 : 14, 0, '+x', true, true);
            cuff.translate(x + 0.01, L + 0.21, z); boot.push(cuff);
            const tg = indexed(roundedBox(0.03, 0.11, 0.07, 0.012)); tg.rotateZ(-0.28); tg.translate(x + 0.085, L + 0.23, z); tongue.push(tg);
            const ch = indexed(roundedBox(0.3, 0.05, 0.03, 0.012)); ch.translate(x + 0.035, L + 0.065, z); chassis.push(ch);
            [-0.077, 0.0, 0.077, 0.152].forEach(dx => {
                const w = new THREE.CylinderGeometry(0.036, 0.036, 0.022, D.low ? 10 : 16); w.rotateX(Math.PI / 2); w.translate(x + dx - 0.005, L + 0.036, z); wheels.push(w);
            });
        });
        return { boot: mergeParts(boot), tongue: mergeParts(tongue), chassis: mergeParts(chassis), wheels: mergeParts(wheels) };
    }

    // Braccio da atleta con gomito, al posto di quello del pubblico: spalla e manica corta della maglia,
    // braccio e avambraccio nudi, guanto da hockey (polsino, dorso imbottito, dita a rullo, fasce).
    // Il centro del guanto è a ARM_LOWER sotto il gomito: è il punto che si chiude sull'asta.
    // sleeve (facoltativo, felpa del riscaldamento): { upper, fore, joint } coprono braccio, gomito e avambraccio
    function buildAthleteArm(ap, side, topM, skinM, gloveM, trimM, sleeve) {
        while (ap.children.length) ap.remove(ap.children[0]);   // geometrie condivise: niente dispose
        ap.rotation.set(0, 0, 0);
        const D = bodyDetail(), seg = Math.max(10, D.seg - 6);
        const shoulder = new THREE.Mesh(geo('wuShoulder' + D.seg, () => new THREE.SphereGeometry(0.066, seg, Math.max(6, seg >> 1))), sleeve ? sleeve.upper : topM);
        shoulder.scale.set(1, 0.9, 1.0);
        const upper = new THREE.Mesh(geo('wuUpper' + D.seg, () => ellipticLathe([
            [-ARM_UPPER - 0.01, 0.04, 0.043], [-0.24, 0.045, 0.048], [-0.17, 0.051, 0.055], [-0.09, 0.057, 0.061], [-0.02, 0.061, 0.064], [0.03, 0.05, 0.054]
        ], seg, D.sm, '+x', true, true)), sleeve ? sleeve.upper : skinM);
        if (sleeve) upper.scale.set(1.12, 1, 1.12);          // la felpa è più larga del braccio
        ap.add(shoulder, upper);
        if (sleeve) shoulder.scale.set(1.08, 1.0, 1.1);
        else ap.add(new THREE.Mesh(sleeveGeometry(), topM));
        const elbow = new THREE.Group();
        elbow.position.y = -ARM_UPPER;
        ap.add(elbow);
        const joint = new THREE.Mesh(geo('wuElbow' + D.seg, () => new THREE.SphereGeometry(0.042, seg, Math.max(6, seg >> 1))), sleeve ? sleeve.joint : skinM);
        if (sleeve) joint.scale.setScalar(1.15);
        const fore = new THREE.Mesh(geo('wuFore' + D.seg, () => ellipticLathe([
            [-0.2, 0.031, 0.036], [-0.14, 0.036, 0.042], [-0.07, 0.042, 0.048], [-0.01, 0.043, 0.047], [0.02, 0.04, 0.043]
        ], seg, D.sm, '+x', true, true)), sleeve ? sleeve.fore : skinM);
        if (sleeve) fore.scale.set(1.18, 1, 1.18);
        const glove = new THREE.Mesh(geo('wuGlove' + D.seg, () => {
            const cuff = ellipticLathe([[-0.255, 0.058, 0.062], [-0.215, 0.064, 0.068], [-0.17, 0.067, 0.071], [-0.16, 0.06, 0.064]], seg, 0, '+x', true, true);
            const back = indexed(roundedBox(0.11, 0.125, 0.105, 0.035)); back.translate(-0.005, -ARM_LOWER, 0);
            const roll = new THREE.CapsuleGeometry(0.036, 0.045, 3, D.low ? 8 : 12); roll.rotateX(Math.PI / 2); roll.translate(0.03, -ARM_LOWER - 0.055, 0);
            const thumb = new THREE.CapsuleGeometry(0.02, 0.04, 2, 8); thumb.rotateZ(0.7); thumb.translate(0.05, -ARM_LOWER + 0.03, 0);
            return mergeParts([cuff, back, roll, thumb]);
        }), gloveM);
        const trim = new THREE.Mesh(geo('wuGloveTrim', () => mergeParts([-0.2, -0.235].map(y => {
            const t = new THREE.TorusGeometry(1, 0.13, 4, 16); t.scale(0.066, 0.07, 0.066); t.rotateX(Math.PI / 2); t.translate(0, y, 0);
            return t;
        }))), trimM);
        elbow.add(joint, fore, glove, trim);
        return { pivot: ap, elbow, side, upper: ARM_UPPER, lower: ARM_LOWER };
    }

    // IK a due ossa: il centro del guanto va sul punto target (mondo), il gomito piega verso l'esterno
    // e in basso dietro. Le ossa puntano lungo il loro -Y locale.
    const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _T = new THREE.Vector3(), _dir = new THREE.Vector3(),
        _pole = new THREE.Vector3(), _q = new THREE.Quaternion(), _DOWN = new THREE.Vector3(0, -1, 0);
    function aimBone(pivot, from, to) {
        _dir.subVectors(to, from).normalize();
        pivot.parent.getWorldQuaternion(_q).invert();
        _dir.applyQuaternion(_q);
        pivot.quaternion.setFromUnitVectors(_DOWN, _dir);
        pivot.updateMatrixWorld(true);
    }
    function solveArm(arm, target, root) {
        const a = arm.upper, b = arm.lower;
        arm.pivot.getWorldPosition(_S);
        _T.subVectors(target, _S);
        const d = clamp(_T.length(), Math.abs(a - b) + 0.02, a + b - 0.002);
        _T.normalize();
        const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
        _pole.set(-0.35, -0.45, arm.side).applyQuaternion(root.getWorldQuaternion(_q));
        _pole.addScaledVector(_T, -_pole.dot(_T)).normalize();
        _E.copy(_S).addScaledVector(_T, x).addScaledVector(_pole, h);
        const hand = _T.multiplyScalar(d).add(_S);              // target raggiungibile (sulla stessa retta)
        aimBone(arm.pivot, _S, _E);
        aimBone(arm.elbow, _E, hand);
    }

    // Animazione della bandierina: il braccio la tiene alta e l'asta resta quasi verticale
    function updateCrowdFlag(fan, time, cheering) {
        const fp = fan.mesh.userData.flagPivot;
        if (!fp || fan.isTimekeeper) return;
        const arm = fan.rightArmPivot;
        if (!cheering) {
            arm.rotation.z = 0.95 + Math.sin(time * 2.1 + fan.phase) * 0.18;
            arm.rotation.x = -0.15;
        }
        const sway = Math.sin(time * (cheering ? 9 : 2.4) + fan.phase * 1.7);
        fp.rotation.z = -arm.rotation.z + sway * (cheering ? 0.5 : 0.18);
        fp.userData.cloth.rotation.x = sway * 0.25;
    }

    window.HIL_PEOPLE = { dressStaff, playerTraits, traitsOf, findPlayerInfo, applySkaterLook, decorateCrowdMember, updateCrowdFlag, makeHand, makeHeadGeometry, applyHead, fitToSkull, skinMaterial, upgradeBody, addChestCrest, makePerson, SKATE_LIFT };
})();
