import { marked } from 'marked'
import { readFileSync, writeFileSync } from 'node:fs'
import temml from 'temml'
import { experiment } from '../src/lab/experiments'
import { spectrum } from '../src/physics/measure'
import { trace } from '../src/physics/trace'
import { cssWave } from '../src/render/colors'

const read = (path: string) => readFileSync(path, 'utf8')
const logo = read('public/photonarium.svg')
const fontPath = 'node_modules/@fontsource-variable/geist'
const font = readFileSync(fontPath + '/files/geist-latin-wght-normal.woff2').toString('base64')
const license = read(fontPath + '/LICENSE')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
const headingLinks: string[] = []
const titles: Record<string, string> = {
  guide: 'Using the bench',
  models: 'Models and limits',
  results: 'Verification results',
}
const targets: Record<string, string> = {
  '../README.md': 'guide',
  'USER_GUIDE.md': 'guide',
  'VERIFICATION_RESULTS.md': 'results',
  'SCIENTIFIC_VALIDATION.md': 'models',
}
let equations = 0

/** A measured spectrum in the header. Generate data with the same model and
 * sample weights as the live demonstration. No external images or fonts. */
function spectrumFigure() {
  const p = experiment(),
    t = trace(p)
  const samples = spectrum(t.readings[p.analysis.detector])
  const tracePath = samples
    .map(
      ({ x, y }, i) => (i ? 'L' : 'M') + (24 + 2 * (x - 400)).toFixed(2) + ' ' + (116 - 2.1 * y).toFixed(2),
    )
    .join('')
  const stops = Array.from(
    { length: 33 },
    (_, i) => '<stop offset="' + i / 32 + '" stop-color="' + cssWave(400 + 10 * i) + '"/>',
  ).join('')
  const ticks = Array.from(
    { length: 5 },
    (_, i) => '<text x="' + (24 + 160 * i) + '" y="139" text-anchor="middle">' + (400 + 80 * i) + '</text>',
  ).join('')
  return (
    '<figure><svg role="img" aria-label="Power per sampled wavelength in the starting prism experiment" viewBox="0 0 688 146"><defs><linearGradient id="s">' +
    stops +
    '</linearGradient></defs>' +
    '<g fill="none" stroke="currentColor" opacity=".2"><path d="M24 32H664M24 74H664M24 116H664"/></g>' +
    '<path d="' +
    tracePath +
    'V116H24Z" fill="url(#s)" opacity=".13"/><path d="' +
    tracePath +
    '" stroke="url(#s)" stroke-width="2.5" fill="none"/>' +
    '<g fill="currentColor" font-size="12">' +
    ticks +
    '</g></svg><figcaption>Prism Dispersion &nbsp; · &nbsp; Wavelength in nm &nbsp; · &nbsp; ' +
    samples.length +
    ' samples &nbsp; · &nbsp; ' +
    (t.energy.detected * 1000).toFixed(2) +
    ' mW on the screen</figcaption></figure>'
  )
}

function chapter(key: string, path: string) {
  // Protect TeX before Markdown consumes backslashes, underscores or table pipes.
  const formulas: string[] = []
  const input = read(path).replace(
    /\$\$([\s\S]+?)\$\$|\$([^$\r\n]+?)\$/g,
    (_, block: string, inline: string) => {
      const tex = (block ?? inline).trim()
      const math = temml.renderToString(tex, { displayMode: !!block, throwOnError: true })
      if (!math.includes('<math') || math.includes('tml-error')) throw Error('Cannot render ' + tex)
      equations++
      formulas.push(block ? '<span class="formula">' + math + '</span>' : math)
      return 'PHOTONARIUMFORMULA' + (formulas.length - 1) + 'END'
    },
  )
  let section = 0
  headingLinks.push('<a class="chapter" href="#' + key + '">' + titles[key] + '</a>')
  let body = marked
    .parse(input, { async: false })
    .replace(/PHOTONARIUMFORMULA(\d+)END/g, (_, i) => formulas[Number(i)])
  body = body
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, (_, href: string, name: string) => {
      if (href.startsWith('https://'))
        return '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + name + '</a>'
      if (targets[href]) return '<a href="#' + targets[href] + '">' + name + '</a>'
      return '<span title="In the project folder: ' + href + '">' + name + '</span>'
    })
    .replace(/<h2>(.*?)<\/h2>/g, (_, title: string) => {
      const id = key + '-' + ++section
      headingLinks.push('<a href="#' + id + '">' + title + '</a>')
      return '<h2 id="' + id + '">' + title + '</h2>'
    })
    .replaceAll('<table>', '<div class="wide"><table>')
    .replaceAll('</table>', '</table></div>')
  if (key === 'guide') body = body.replace('</p>', () => '</p>' + spectrumFigure())
  return (
    '<article id="' +
    key +
    '"><div class="eyebrow">0' +
    (Object.keys(titles).indexOf(key) + 1) +
    ' &nbsp; / &nbsp; ' +
    titles[key] +
    '</div>' +
    body +
    '</article>'
  )
}
const body =
  chapter('guide', 'docs/USER_GUIDE.md') +
  chapter('models', 'docs/SCIENTIFIC_VALIDATION.md') +
  chapter('results', 'docs/VERIFICATION_RESULTS.md')
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; font-src data:; style-src \'unsafe-inline\'; img-src data:; script-src \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Photonarium · Laboratory manual</title><style>@font-face{font-family:Geist;font-style:normal;font-weight:100 900;src:url(data:font/woff2;base64,' +
  font +
  ') format("woff2")}' +
  read('tools/manual.css') +
  '</style></head><body>' +
  '<aside><a class="brand" href="#guide">' +
  logo +
  'Photonarium</a><nav aria-label="Chapters">' +
  headingLinks.join('') +
  '</nav></aside>' +
  '<main>' +
  body +
  '<details><summary>Font license</summary><pre>' +
  license +
  '</pre></details></main></body></html>'
if (html.includes('PHOTONARIUMFORMULA') || html.includes('<script') || equations < 50)
  throw Error('Unexpected manual output')
writeFileSync('docs/Photonarium Manual.html', html)
console.log(
  'Offline manual generated with ' +
    equations +
    ' equations and ' +
    headingLinks.length +
    ' navigation links.',
)
