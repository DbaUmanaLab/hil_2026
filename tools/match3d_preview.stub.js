// quello che nel gioco dà index.html: partita, stemmi e montaggio del giocatore
var matchConfig = { userTeam: 'guest', difficulty: 'normal' };
var CLUB_ROSTERS = TEAM_DATA.rosters, CLUB_RATINGS = TEAM_DATA.ratings, ROSTER_THEMES = TEAM_DATA.rosterThemes;
function getUserTeam() { return matchConfig.userTeam; }
function getClubLogoSVG(id, cls) { return `<img src="${LOGOS[id]}" class="${cls}" alt="" draggable="false">`; }
window.HIL_STAGE_OPTS = { keep: /[?&#]shot/.test(location.href) };
window.HIL_STAGE_PLAYER = (side, club, p) => {
    const kitId = matchConfig[side + 'Kit'], k = club.kits[kitId], css = h => '#' + (h >>> 0).toString(16).padStart(6, '0'), B = HIL_BODIES3D, i = Object.keys(club.kits).indexOf(kitId), list = TEAM_DATA.jerseys[club.jerseyClubId];
    const info = HIL_PEOPLE.findPlayerInfo(club.id, p.num, p.name), kit = B.kitOf(list[Math.min(i, list.length - 1)]);
    const b = B.skater({ kit, number: p.num, name: p.name, club: club.id, helmet: HIL_PLAYER3D.helmetFor(info), model: HIL_PLAYER3D.modelFor(info), lod: 'hi',
        colors: { pants: css(k.pants), glove: css(k.glove), helmet: css(k.helmet), sock: css(k.socks != null ? k.socks : k.primary), accent: css(k.primary === 0xffffff ? k.pants : k.primary), pantsStyle: k.pantsStyle, pantsColors: k.pantsColors },
        head: HIL_PEOPLE.skaterHead(HIL_PEOPLE.traitsOf(club.id, p.num, p.name, false), false) });
    const stick = new THREE.Group(), add = (r, c, ro) => { const m = new THREE.Mesh(HIL_HELMETS.geometry('stick', r, 'hi'), new THREE.MeshStandardMaterial({ color: c, roughness: ro })); m.castShadow = true; stick.add(m); return m; };
    add('shaft', 0x16181d, .35).scale.set(2.2, 1, 1.25); add('knob', 0xf2f2f2, .9).scale.set(2.2, 1, 1.25); add('blade', 0xefefef, .9); b.setStick(stick);
    const s = Object.assign({}, b.fields, { clubId: club.id, jerseyNum: p.num, playerName: p.name, velocity: new THREE.Vector3(), rotationY: 0, stickGroup: stick, body3D: b.body, isRef: false, isGoalie: false });
    HIL_PEOPLE.applySkaterLook(s); s.mesh.rotation.order = 'YXZ'; return s;
};
