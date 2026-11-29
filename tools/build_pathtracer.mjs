// Genera src/vendor/pathtracer.min.js: il path tracer di three-gpu-pathtracer (versione WebGL, con
// three-mesh-bvh) in un bundle IIFE con la variabile globale HIL_PATHTRACER_LIB, per la modalità foto
// (src/graphics/PhotoMode.js), che lo carica solo quando serve.
// Il bundle NON contiene una seconda copia di three.js: ogni import di 'three' punta a window.THREE,
// quello di src/vendor/three.min.js (le classi devono essere le stesse della scena del gioco).
//
// Uso:  npm run build:pathtracer   (dopo aver cambiato la versione di three-gpu-pathtracer in package.json;
//       la versione va tenuta allineata con three: three-gpu-pathtracer 0.0.28 richiede three >= 0.187)
import { build } from 'esbuild';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'node_modules/three-gpu-pathtracer/package.json'), 'utf8'));
const bvh = JSON.parse(readFileSync(path.join(root, 'node_modules/three-mesh-bvh/package.json'), 'utf8')).version;

const threeGlobal = {
    name: 'three-global',
    setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'three-global' }));
        b.onLoad({ filter: /.*/, namespace: 'three-global' }, () => ({ contents: 'module.exports = window.THREE;', loader: 'js' }));
        // la parte WebGPU non serve: se un import la tirasse dentro, meglio saperlo subito
        b.onResolve({ filter: /^three\/(webgpu|tsl)$/ }, a => ({ errors: [{ text: `import non previsto di ${a.path} da ${a.importer}` }] }));
    }
};

await build({
    stdin: {
        contents: "export { WebGLPathTracer, PhysicalCamera, GradientEquirectTexture } from 'three-gpu-pathtracer';",
        resolveDir: root
    },
    bundle: true,
    format: 'iife',
    globalName: 'HIL_PATHTRACER_LIB',
    minify: true,
    target: 'es2020',
    legalComments: 'none',
    plugins: [threeGlobal],
    banner: { js: `/* three-gpu-pathtracer ${version} + three-mesh-bvh ${bvh} - MIT License - generato da tools/build_pathtracer.mjs (usa window.THREE) */` },
    outfile: path.join(root, 'src/vendor/pathtracer.min.js'),
    logLevel: 'info'
});
