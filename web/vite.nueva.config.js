// La página nueva, construida al lado de la de hoy: sale a bot/paginas/nueva/ y no toca bot/paginas/inicio/.
// ⚠️ NUNCA la misma carpeta que `vite.config.js`: `emptyOutDir` borraría la página de hoy.
// `npm run build:nueva` (en web/). Lo construido se commitea: el ciclo no construye.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// 🚦 qué rutas ya abre la página nueva (`nueva/listas.json`): las de `src/nueva/rutas.json` cuya página existe, y los
// alias de los links viejos. La lee `web/montar.py` para el primer script de la página, que decide qué app baja.
// Y la lista de pedazos (`trozos.json`), como la de hoy.
const PRIMERO = ['lobby', 'ranking', 'eventos', 'perfiles', 'videos'];
const DESPUES = ['cuenta', 'tienda', 'comunidad', 'pase', 'llave', 'crews', 'ligas', 'servidores', 'plazas', 'guia'];
function listas() {
  return {
    name: 'listas-nueva',
    generateBundle(_, bundle) {
      const T = JSON.parse(fs.readFileSync(path.join(AQUI, 'src/nueva/rutas.json'), 'utf8'));
      const hay = (n) => fs.existsSync(path.join(AQUI, 'src/nueva/paginas', n + '.jsx'));
      const lista = Object.keys(T.paginas).filter((seg) => hay(T.paginas[seg]));
      this.emitFile({ type: 'asset', fileName: 'listas.json', source: JSON.stringify({ listas: lista, alias: T.alias }) });
      // 📦 lo que se precarga, EN ORDEN (30/12/2026): lo que hace falta para abrir cada página de `PRIMERO`, y después las demás.
      // Iban los 161 pedazos de golpe —el Dashboard, los paneles, el mapa de Plazas—, 1,5 MB que en un celular caían justo
      // cuando la persona empezaba a deslizar
      const C = Object.values(bundle).filter((c) => c.type === 'chunk');
      const con = (f, v) => { if (!v.has(f) && bundle[f]) { v.add(f); (bundle[f].imports || []).forEach((x) => con(x, v)); } return v; };
      const pagina = (n) => { const c = C.find((x) => (x.moduleIds || []).some((m) => m.replace(/\\/g, '/').endsWith('/nueva/paginas/' + n + '.jsx'))); if (!c) this.error('precarga: no hay página «' + n + '»'); return [...con(c.fileName, new Set())]; };
      const junta = (ns, ya) => [...new Set(ns.flatMap(pagina))].filter((f) => !bundle[f].isEntry && !ya.includes(f));
      const c = junta(PRIMERO, []);
      // 🚀 qué piezas pide cada página, para que el primer script las baje JUNTO con el código principal (web/montar.py). Antes
      // las pedía el código ya corriendo: en un celular, un segundo y medio de espera con la red quieta
      const nombre = (f) => f.replace(/^nueva-|\.js$/g, ''), ns = [], p = {};
      [...new Set(lista.map((seg) => T.paginas[seg]))].forEach((n) => {
        p[n] = junta([n], []).map(nombre).map((x) => { if (!ns.includes(x)) ns.push(x); return ns.indexOf(x); });
      });
      this.emitFile({ type: 'asset', fileName: 'pedazos.json', source: JSON.stringify({ n: ns, p, s: Object.fromEntries(lista.map((seg) => [seg, T.paginas[seg]])) }) });
      this.emitFile({ type: 'asset', fileName: 'trozos.json', source: JSON.stringify({ c, r: junta(DESPUES, c) }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), listas()],
  base: '/nueva/',
  build: {
    outDir: '../bot/paginas/nueva',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    target: 'es2019',
    rollupOptions: {
      input: 'src/nueva/main.jsx',
      output: {
        // nombre fijo, sin caché larga; los pedazos, con su huella (ver src/version.js)
        entryFileNames: 'nueva.js',
        chunkFileNames: 'nueva-[name]-[hash].js',
        assetFileNames: (a) => ((a.name || '').endsWith('.css') ? 'nueva.css' : 'f/[name][extname]'),
      },
    },
  },
});
