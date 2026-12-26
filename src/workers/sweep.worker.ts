import type { Project, Sweep } from '../lab/project'
import { sampleCount, series, sweepError, sweepRow, type StepResult } from '../lab/sweep'

self.onmessage = ({ data }: { data: { project: Project; sweep: Sweep } }) => {
  const { project: p, sweep: s } = data
  try {
    const error = sweepError(p, s)
    if (error) throw Error(error)
    const rows: StepResult[] = []
    const total = sampleCount(s)
    let last = performance.now()
    for (let i = 0; i < total; i++) {
      rows.push(sweepRow(p, s, i))
      if (performance.now() - last > 60) {
        self.postMessage({ progress: (i + 1) / total })
        last = performance.now()
      }
    }
    self.postMessage({ result: series(p, s, rows) })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Sweep failed' })
  }
}
