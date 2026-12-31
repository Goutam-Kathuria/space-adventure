const esbuild = require('esbuild'),
  fs = require('fs')
const worker = esbuild.buildSync({
  entryPoints: ['src/relief.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'none',
}).outputFiles[0].text
const code = esbuild.buildSync({
  entryPoints: ['src/main.js'],
  target: 'es2020',
  define: { RELIEF_WORKER: JSON.stringify(worker) },
  write: false,
  bundle: true,
  minify: true,
  loader: { '.bin': 'binary', '.webp': 'dataurl', '.mp3': 'dataurl' },
  legalComments: 'none',
}).outputFiles[0].text
const html = fs
  .readFileSync('src/shell.html', 'utf8')
  .replace('/*css*/', () => fs.readFileSync('src/style.css', 'utf8'))
  .replace('/*bundle*/', () => code)
  .replaceAll(
    /FONT\(([^)]+)\)/g,
    (_, name) =>
      'data:font/woff2;base64,' +
      fs
        .readFileSync(
          'node_modules/@fontsource/' +
            name +
            '/files/' +
            name +
            '-latin-' +
            (name === 'space-grotesk' ? 500 : 400) +
            '-normal.woff2',
        )
        .toString('base64'),
  )
const licenses = [
  'three',
  '@fontsource/space-grotesk',
  '@fontsource/ibm-plex-mono',
]
  .map((pkg) => fs.readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')
fs.writeFileSync(
  'Echoes-V11.html',
  html.replace(
    '</body>',
    () =>
      '<script type="text/plain" id="licenses">' +
      licenses +
      '</script></body>',
  ),
)
