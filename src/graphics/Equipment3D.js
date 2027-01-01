// --- src/graphics/Equipment3D.js ---
// Dotazioni di tutti i palazzetti, dai modelli di Blender (src/graphics/Equipment3DModel.js, tools/generate_equipment3d.py):
// estintori col cartello, piantana del primo soccorso (DAE e cassetta) accanto alla Croce Rossa, due casse acustiche.
//   HIL_EQUIPMENT.build(group, arenaId)      estintori e casse, dopo il modulo del palazzetto
//   HIL_EQUIPMENT.aid(group, x, z, ry)       piantana del primo soccorso, rivolta verso la pista (ry 0: +x); la chiama buildRedCross
// Le posizioni stanno in src/graphics/EquipmentSpots.js.
(function () {
    'use strict';
    const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), UP = V(0, 1, 0);
    let signs = null;
    function mats() {
        if (!signs) {
            const map = loadFileTexture('assets/textures/common/safety_signs.jpg');
            if (window.HIL_LINEAR) map.colorSpace = THREE.SRGBColorSpace;
            signs = new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
        }
        return { q: signs };
    }
    const place = (group, piece, list, near) => { if (list.length) HIL_FITTINGS.place(group, piece, list, { cell: 10, near, cast: true, mats: mats() }); };
    // ry: verso in cui guarda, 0 = +x (come le persone)
    const stand = ([x, z, ry, y]) => new THREE.Matrix4().compose(V(x, y || 0, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), ONE);

    // cassa: punto sulla struttura e normale; il braccio esce lungo la normale, la cassa guarda la pista verso il basso
    function speakers(group, list) {
        const arms = [], boxes = [];
        list.forEach(([x, y, z, nx, ny, nz]) => {
            const n = V(nx, ny, nz).normalize(), at = V(x, y, z), len = 0.16 + 0.42 * Math.abs(n.y), joint = at.clone().addScaledVector(n, len);
            const side = V(0, 1, 0).cross(n).lengthSq() > 0.01 ? V(0, 1, 0).cross(n).normalize() : V(0, 0, 1), up = n.clone().cross(side);
            arms.push(new THREE.Matrix4().makeBasis(n.clone().multiplyScalar(len), up, side).setPosition(at));
            const aim = V(-joint.x * 0.8, 0, -joint.z * 0.45), d = Math.max(4, aim.length()), tilt = Math.max(0.2, Math.min(0.62, Math.atan2(joint.y - 1, d)));
            const dir = aim.normalize().multiplyScalar(Math.cos(tilt)).add(V(0, -Math.sin(tilt), 0)), zz = dir.clone().cross(UP).normalize(), yy = zz.clone().cross(dir);
            boxes.push(new THREE.Matrix4().makeBasis(dir, yy, zz).setPosition(joint));
        });
        place(group, 'cassa_staffa', arms, 12);
        place(group, 'cassa', boxes, 16);
    }
    function build(group, arenaId) {
        const S = window.HIL_EQUIPMENT_SPOTS[arenaId];
        if (!S || !window.HIL_EQUIPMENT_MODEL) return;
        place(group, 'estintore', (S.wall || []).map(stand), 9);
        place(group, 'estintore_terra', (S.floor || []).map(stand), 9);
        speakers(group, S.speakers || []);
    }
    const aid = (group, x, z, ry = 0) => place(group, 'soccorso', [stand([x, z, ry])], 9);

    window.HIL_EQUIPMENT = { build, aid };
})();
