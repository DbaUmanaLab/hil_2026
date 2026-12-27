// Genera src/vendor/three-addons.min.js: gli addons di Three.js usati dal gioco in uno script classico,
// esposti in window.THREE_ADDONS e collegati al THREE globale di src/vendor/three.min.js:
//   DecalGeometry (three/addons/geometries/DecalGeometry.js) -> segni dei pattini sul pavimento (grafica Ultra)
//   RoomEnvironment (three/addons/environments/RoomEnvironment.js) -> riflessi di base, grafica Alta e Ultra
//   EffectComposer, RenderPass, UnrealBloomPass, OutputPass (three/addons/postprocessing) -> src/graphics/Composer.js
//
// Uso:  npm run build:addons   (dopo aver cambiato la versione di "three" in package.json)
import { build } from 'esbuild';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'node_modules/three/package.json'), 'utf8'));

const threeGlobal = {
    name: 'three-global',
    setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'three-global' }));
        b.onLoad({ filter: /.*/, namespace: 'three-global' }, () => ({ contents: 'module.exports = window.THREE;', loader: 'js' }));
    }
};

await build({
    stdin: { contents: "export { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'; export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'; export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; export { RenderPass } from 'three/addons/postprocessing/RenderPass.js'; export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';", resolveDir: root },
    bundle: true,
    format: 'iife',
    globalName: 'THREE_ADDONS',
    minify: true,
    target: 'es2020',
    legalComments: 'none',
    plugins: [threeGlobal],
    banner: { js: `/* three.js ${version} addons (DecalGeometry, RoomEnvironment, EffectComposer, RenderPass, UnrealBloomPass, OutputPass) - MIT License - https://threejs.org - generato da tools/build_three_addons.mjs */` },
    outfile: path.join(root, 'src/vendor/three-addons.min.js'),
    logLevel: 'info'
});
