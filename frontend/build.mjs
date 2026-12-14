import { build } from 'esbuild'
import { copyFile, readFile } from 'node:fs/promises'
const { version } = JSON.parse(await readFile(new URL('package.json', import.meta.url), 'utf8'))
await build({
  entryPoints: ['src/main.tsx'],
  outfile: 'dist/app.js',
  bundle: true,
  loader: { '.woff2': 'dataurl' },
  minify: true,
  jsx: 'automatic',
  target: 'chrome110',
  define: { 'process.env.NODE_ENV': '"production"', __PORTERN_VERSION__: JSON.stringify(version) },
})
await copyFile('index.html', 'dist/index.html')
await copyFile('../assets/Portern.svg', 'dist/Portern.svg')
await copyFile('node_modules/@fontsource-variable/space-grotesk/LICENSE', 'dist/space-grotesk-license.txt')
await copyFile('node_modules/@fontsource/ibm-plex-mono/LICENSE', 'dist/ibm-plex-mono-license.txt')
