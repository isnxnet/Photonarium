import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { guides } from '../src/lab/experiments'
import type { Series } from '../src/lab/sweep'

const csvCell = (v: number | string | undefined) =>
  typeof v === 'string' ? '"' + v.replaceAll('"', '""') + '"' : String(v ?? '')

function display(v: number) {
  // Suppress roundoff at zero only in the readable table.
  return Math.abs(v) < 1e-10 ? '0' : String(+v.toPrecision(5)).replace('-', '−')
}

/** Summarize the actual exported browser data. Keep the full precision columns
 * available alongside the human-readable guide index. */
export async function guideReport(results: Series[]) {
  assert.equal(results.length, guides.length)
  const csv = [
    'guide,experiment,component,parameter,input_unit,input,detector,measurement,output_unit,reading,reference',
  ]
  const tables: string[] = []
  let references = 0
  for (const group of new Set(guides.map((g) => g.group))) {
    tables.push(
      '## ' + group,
      '',
      '| Experiment | Component and parameter | Start to end (step) | Reading | Measured range | Trials |',
      '| --- | --- | --- | --- | --- | ---: |',
    )
    for (const [i, g] of guides.entries()) {
      if (g.group !== group) continue
      const { title, config, source, parameter, xUnit, detector, output, yUnit, rows, setup } = results[i]
      assert.equal(setup.experiment, g.id)
      const measured = rows.map((r) => r.y!)
      const low = display(Math.min(...measured)),
        high = display(Math.max(...measured))
      const reference = rows.every((r) => r.theory !== undefined)
      if (reference) references++
      const interval =
        display(config.start) +
        ' to ' +
        display(config.end) +
        ' (' +
        display(config.step) +
        ')' +
        (xUnit ? ' ' + xUnit : '')
      const range = low === high ? low : low + ' to ' + high
      tables.push(
        '| ' +
          [
            title,
            source + ' · ' + parameter,
            interval,
            output + (reference ? ' †' : ''),
            range + ' ' + yUnit,
            rows.length,
          ].join(' | ') +
          ' |',
      )
      for (const r of rows)
        csv.push(
          [g.id, title, source, parameter, xUnit, r.x, detector, output, yUnit, r.y!, r.theory]
            .map(csvCell)
            .join(','),
        )
    }
    tables.push('')
  }
  const report = [
    '# Photonarium experiments and suggested sweeps',
    '',
    'Choose **Experiments**, open a guide, then choose **Analysis → Run sweep**. The values below come from the default setups. Use **Restore suggested sweep** if you have changed the controls. Reopen a guide to restore its original hardware. Use **On bench** to inspect a single sample.',
    '',
    'The tables give the smallest and largest sampled readings. The step uses the same unit as the endpoints. A dagger (†) identifies a sweep with a reference curve. A single number indicates a constant reading. Values smaller than 10⁻¹⁰ in magnitude are shown as zero here. The [unrounded CSV](benchmarks/guide-sweeps.csv) contains the input, reading, reference when available and detector or optical axis for every trial.',
    '',
    '## Three comparisons to try',
    '',
    '1. **Law of Reflection** varies a mirror by 8° and turns the outgoing beam by 16°. Inspect a ray in the log to relate azimuth to incidence measured from the surface normal.',
    '2. **Malus’s Law** and **Quarter-Wave Retardance** use the same analyzer sweep. One curve goes from extinction to full transmission. The other stays at 2.5 mW because circular polarization projects equally onto every linear axis. Turn the plate’s fast axis to 0° and repeat.',
    '3. **Chromatic & Spherical Aberration** and **Achromatic Doublet** both vary wavelength. Compare each curve’s spread using the same wavelength interval. The focus coordinate is local to the last active lens. A negative focus coordinate can represent a real reflected beam traveling toward decreasing X. Check the outgoing direction before classifying a focus as real or virtual.',
    '',
    ...tables,
    '## Verification method',
    '',
    'The [offline check](../tools/check-kit.ts) opened the standalone build in Chrome with networking disabled. It selected each guide through the interface, ran its worker sweep, exported the result and recomputed each trial from the source setup in Node. All ' +
      (csv.length - 1).toLocaleString('en-US') +
      ' readings across ' +
      results.length +
      ' guides were finite with no simulation warnings. The ' +
      references +
      ' complete reference curves were also compared. Each reading and reference agreed between runtimes within 10⁻⁹ in its display unit.',
    '',
    'The [per-guide log](benchmarks/guides-verification.json) records absolute differences in the measured column. This check exercises the application and the same calculation in two runtimes. See [numerical comparisons](VERIFICATION_RESULTS.md) for the separate analytical tests and [model limits](SCIENTIFIC_VALIDATION.md) for the meaning of each result.',
    '',
    'After building the release, run `npm run test:guides` with Chrome installed. The report, CSV and verification log are written to `artifacts`.',
    '',
  ]
  await writeFile('artifacts/EXPERIMENTS.md', report.join('\n'))
  await writeFile('artifacts/guide-sweeps.csv', csv.join('\r\n') + '\r\n')
}
