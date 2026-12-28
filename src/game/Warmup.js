// --- src/game/Warmup.js ---
// Riscaldamento durante la presentazione del palazzetto (gameState 'arena_tour'): giocatori di
// entrambe le squadre, in felpa col cappuccio con lo stemma e pantaloncini della tuta, guanti da gioco, a coppie nella
// propria metà pista si passano il disco avanti e indietro (carica, passaggio, ricezione, palleggio).
// I giocatori della partita in quel momento sono in panchina: questi sono modelli a parte
// (HIL_PEOPLE.makePerson) che vengono tolti quando inizia la presentazione delle squadre.
// Script classico: usa a runtime THREE, scene, camera, matchConfig, CLUB_ROSTERS, puckPhysics,
// getActiveQualityPreset e window.gameAudio dello script principale.
(function () {
    'use strict';

    let state = null;

    function kitColors(clubId, kitId) {
        const club = typeof CLUB_ROSTERS !== 'undefined' && CLUB_ROSTERS[clubId];
        const kit = club && club.kits && (club.kits[kitId] || Object.values(club.kits)[0]);
        const shirt = kit ? kit.primary : 0xdc2626;
        let shorts = kit && kit.pants != null ? kit.pants : 0x111827;
        if (shorts === shirt) shorts = (shirt === 0xffffff ? 0x14235a : 0x111827);
        const gloves = kit && kit.glove != null ? kit.glove : 0x111114;
        const socks = kit && kit.socks != null ? kit.socks : shirt;      // calzettoni della divisa, come in partita
        return { shirt, shorts, socks, gloves, helmet: kit ? kit.helmet : undefined };
    }

    // giocatori di movimento della rosa, senza doppioni (uno può comparire in due linee)
    function rosterSkaters(clubId) {
        const club = typeof CLUB_ROSTERS !== 'undefined' && CLUB_ROSTERS[clubId];
        if (!club) return [];
        const all = [].concat(...(club.lines || []));
        return all.filter((p, i) => all.findIndex(q => q.num === p.num && q.name === p.name) === i);
    }

    // info: scheda del giocatore della rosa che si sta scaldando. Volto, pelle, capelli, barba, sesso, altezza e
    // corporatura sono i suoi, gli stessi del modello in partita (HIL_PEOPLE.playerTraits / applySkaterLook)
    function makePlayer(team, clubId, kitId, info) {
        const c = kitColors(clubId, kitId);
        const P = window.HIL_PEOPLE;
        const t = info && P.playerTraits ? P.playerTraits(clubId, info, false) : null;
        const look = t ? { variant: t.head, hair: t.hair, facial: t.facialHair !== 'none' ? t.facialHair : (t.stubble ? 'stubble' : 'none') } : null;
        const p = P.makePerson({
            female: t ? t.female : false, top: c.shirt, hoodie: true, shorts: c.shorts, socks: c.socks,
            skates: true, stick: true, gloves: c.gloves, crestClub: clubId, crestSize: 0.22, skin: 0xd6a38a, look,
            // corpo modellato: casco e volto del giocatore, come in partita
            helmet: window.HIL_PLAYER3D ? window.HIL_PLAYER3D.helmetFor(info) : undefined, helmetColor: c.helmet, head: t && P.skaterHead ? P.skaterHead(t, false) : undefined
        });
        if (t) {
            // altezza come in partita (tutto il modello in scala, piedi a terra); peso: busto più o meno largo
            const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
            const h = clamp(t.height / 181, 0.86, 1.1);
            p.mesh.scale.setScalar(h);
            p.lift *= h;
            const w = clamp(Math.sqrt(t.weight / Math.pow(t.height / 100, 2) / 24), 0.88, 1.15);
            const torso = p.bodyPivot.children.find(o => o.isMesh);
            if (torso) torso.scale.set(torso.scale.x * w, torso.scale.y, torso.scale.z * (1 + (w - 1) * 0.85));
        }
        p.team = team;
        p.info = info || null;
        return p;
    }

    function start() {
        stop();
        if (!window.HIL_PEOPLE || !window.HIL_PEOPLE.makePerson || typeof scene === 'undefined') return;
        const lowQ = getActiveQualityPreset().id === 'low';
        const group = new THREE.Group();
        scene.add(group);
        // dischi del riscaldamento a misura reale (quello della partita è ingrandito per vedersi in gioco)
        const pr = 0.055, ph = 0.03;
        const puckGeo = new THREE.CylinderGeometry(pr, pr, ph, 16);
        const puckMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.5 });
        const pairs = [];
        const featured = [];
        // la squadra di casa difende la porta a +Z: si scalda nella metà +Z, gli ospiti nella metà -Z
        [['home', 1, matchConfig.homeClub, matchConfig.homeKit], ['guest', -1, matchConfig.guestClub, matchConfig.guestKit]].forEach(([team, side, clubId, kitId]) => {
            const rows = lowQ ? [7, 13, 19] : [5.5, 10, 14.5, 19];
            // ogni giocatore del riscaldamento è uno vero della rosa: il miglior marcatore nella coppia più
            // vicina al centro (la inquadra la camera prima della presentazione delle squadre), gli altri a caso
            const roster = rosterSkaters(clubId);
            const star = roster.slice().sort((p, q) => (q.pts || 0) - (p.pts || 0) || (q.g || 0) - (p.g || 0))[0];
            const others = roster.filter(p => p !== star).sort(() => Math.random() - 0.5);
            const ids = star ? [star].concat(others) : others;
            let nextId = 0;
            rows.forEach((zr, i) => {
                const z = side * zr + (Math.random() - 0.5) * 0.6;
                const half = 2.7 + Math.random() * 0.8;
                const xc = (i % 2 ? 1.2 : -1.2) + (Math.random() - 0.5) * 0.8;
                const infoA = ids[nextId++ % Math.max(1, ids.length)] || null;
                const infoB = ids[nextId++ % Math.max(1, ids.length)] || null;
                const a = makePlayer(team, clubId, kitId, infoA), b = makePlayer(team, clubId, kitId, infoB);
                if (i === 0 && a.info) featured.push({ person: a, team, clubId, info: a.info });
                a.mesh.position.set(xc - half, a.lift, z);
                b.mesh.position.set(xc + half, b.lift, z);
                a.mesh.rotation.y = 0;            // guarda verso +X, cioè verso il compagno
                b.mesh.rotation.y = Math.PI;
                group.add(a.mesh, b.mesh);
                const puck = new THREE.Mesh(puckGeo, puckMat);
                puck.castShadow = !lowQ;
                group.add(puck);
                [a, b].forEach(p => { p.base = p.mesh.position.clone(); p.swing = 0; p.swingT = -1; });
                pairs.push({
                    players: [a, b], puck, holder: Math.random() < 0.5 ? 0 : 1,
                    phase: 'hold', t: 0, hold: 0.3 + Math.random() * 0.9, travel: 0.6, from: new THREE.Vector3(), to: new THREE.Vector3(),
                    puckY: ph / 2
                });
            });
        });
        // ombra in pista e su sé stessi, come i giocatori in partita (vetri e visiere no)
        if (!lowQ) pairs.forEach(pair => pair.players.forEach(p => p.mesh.traverse(m => {
            const t = m.isMesh && (Array.isArray(m.material) ? m.material[0] : m.material);
            if (t && !t.isMeshBasicMaterial && !(t.transparent && t.opacity < 0.5)) m.castShadow = m.receiveShadow = true;
        })));
        state = { group, pairs, featured, time: 0, puckGeo, puckMat };
        update(0);
    }

    // colpo di bastone: carica all'indietro (0..0.28 s), poi passaggio e accompagnamento (0.28..0.5 s)
    function swingAngle(t) {
        if (t < 0) return 0;
        if (t < 0.28) return -0.55 * Math.sin((t / 0.28) * Math.PI / 2);
        if (t < 0.4) return -0.55 + 1.05 * ((t - 0.28) / 0.12);
        if (t < 0.75) return 0.5 * (1 - (t - 0.4) / 0.35);
        return 0;
    }

    function bladePos(p, out) {
        p.stickBlade.getWorldPosition(out);
        return out;
    }

    function update(dt) {
        if (!state) return;
        state.time += dt;
        const T = state.time;
        // 1) pose: piccoli spostamenti sul posto, come chi pattina piano mentre si passa il disco
        state.pairs.forEach(pair => {
            pair.players.forEach(p => {
                p.mesh.position.z = p.base.z + Math.sin(T * 0.6 + p.phase) * 0.35;
                p.mesh.position.x = p.base.x + Math.sin(T * 0.45 + p.phase * 1.7) * 0.25;
                p.bodyPivot.rotation.z = -0.2 + Math.sin(T * 1.3 + p.phase) * 0.03;    // busto piegato in avanti, da hockey
                if (p.swingT >= 0) p.swingT += dt;
                if (p.swingT > 0.8) p.swingT = -1;
                let yaw = swingAngle(p.swingT);
                if (pair.phase === 'hold' && pair.players[pair.holder] === p && p.swingT < 0) yaw = Math.sin(T * 9 + p.phase) * 0.22;   // palleggio
                p.stickGroup.rotation.y = yaw;
                p.headGroup.rotation.set(0, Math.sin(T * 0.8 + p.phase) * 0.15, 0.14);   // sguardo al compagno, non a terra
                if (p.updateGrip) p.updateGrip();          // le mani restano chiuse sull'asta
            });
        });
        state.group.updateMatrixWorld(true);
        // 2) dischi: sulla lama di chi lo tiene, oppure in viaggio verso la lama del compagno
        state.pairs.forEach(pair => {
            pair.t += dt;
            const holder = pair.players[pair.holder], other = pair.players[1 - pair.holder];
            if (pair.phase === 'hold') {
                bladePos(holder, pair.puck.position);
                pair.puck.position.y = pair.puckY;
                // si carica il colpo un po' prima di lasciare partire il disco
                if (pair.t >= pair.hold && holder.swingT < 0) holder.swingT = 0;
                if (holder.swingT >= 0.34) {
                    pair.phase = 'travel'; pair.t = 0;
                    pair.from.copy(pair.puck.position);
                    pair.travel = 0.45 + Math.random() * 0.25;
                    // niente suono: durante il riscaldamento i passaggi sono solo di contorno
                }
            } else {
                // il disco va verso la lama del compagno (che si muove un poco)
                bladePos(other, pair.to);
                const k = Math.min(1, pair.t / pair.travel);
                pair.puck.position.lerpVectors(pair.from, pair.to, k);
                pair.puck.position.y = pair.puckY;
                pair.puck.rotation.y += dt * 12;
                if (k >= 1) {
                    pair.phase = 'hold'; pair.t = 0; pair.holder = 1 - pair.holder;
                    pair.hold = 0.5 + Math.random() * 1.0;
                    other.swingT = 0.62;     // ammortizza la ricezione (coda dell'accompagnamento)
                }
            }
        });
    }

    function stop() {
        if (!state) return;
        if (state.group.parent) state.group.parent.remove(state.group);
        state.puckGeo.dispose();
        state.puckMat.dispose();
        state = null;
    }

    // giocatori da presentare in primo piano: { person, team, clubId, info: scheda di teams.json }
    function featured() { return state ? state.featured.slice() : []; }

    // modelli in pista, per le ombre delle persone (src/graphics/PeopleShadows.js)
    function meshes() { return state ? [].concat(...state.pairs.map(pair => pair.players.map(p => p.mesh))) : []; }

    window.HIL_WARMUP = { start, update, stop, featured, meshes, isActive: () => !!state };
})();
