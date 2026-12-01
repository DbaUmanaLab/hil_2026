// Genera in src/vendor/ due bundle classici (script normali, niente moduli né rete):
//   rapier.min.js    @dimforge/rapier3d-compat -> window.RAPIER (il WebAssembly è incluso nel file, in base64)
//   mesh-bvh.min.js  three-mesh-bvh            -> window.MeshBVHLib (usa il THREE globale di src/vendor/three.min.js)
//
// Uso:  npm run build:physics   (dopo aver cambiato la versione dei pacchetti in package.json)
import { build } from 'esbuild';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ver = p => JSON.parse(readFileSync(path.join(root, 'node_modules', p, 'package.json'), 'utf8')).version;

await build({
    stdin: { contents: "import RAPIER from '@dimforge/rapier3d-compat'; window.RAPIER = RAPIER;", resolveDir: root },
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2020',
    legalComments: 'none',
    banner: { js: `/* @dimforge/rapier3d-compat ${ver('@dimforge/rapier3d-compat')} - Apache-2.0 - https://rapier.rs - generato da tools/build_physics.mjs */` },
    outfile: path.join(root, 'src/vendor/rapier.min.js'),
    logLevel: 'info'
});

// 'three' nel bundle di three-mesh-bvh diventa il THREE globale già caricato
const threeGlobal = {
    name: 'three-global',
    setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'three-global' }));
        b.onLoad({ filter: /.*/, namespace: 'three-global' }, () => ({ contents: 'module.exports = window.THREE;', loader: 'js' }));
    }
};
await build({
    stdin: { contents: "export * from 'three-mesh-bvh';", resolveDir: root },
    bundle: true,
    format: 'iife',
    globalName: 'MeshBVHLib',
    minify: true,
    target: 'es2020',
    legalComments: 'none',
    plugins: [threeGlobal],
    banner: { js: `/* three-mesh-bvh ${ver('three-mesh-bvh')} - MIT License - https://github.com/gkjohnson/three-mesh-bvh - generato da tools/build_physics.mjs */` },
    outfile: path.join(root, 'src/vendor/mesh-bvh.min.js'),
    logLevel: 'info'
});
