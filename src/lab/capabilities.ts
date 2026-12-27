// Planning metadata only. No solver, file reader or UI control checks an edition.
export const available = [
  'bench',
  'instruments',
  'guides',
  'offline',
  'projectFiles',
  'exports',
  'sweeps',
  'customMaterials',
] as const

export const proposed = ['optimization', 'tolerancing', 'batchAutomation', 'researchApi'] as const
export type Capability = (typeof available)[number] | (typeof proposed)[number]
export type Edition = 'free' | 'pro'

// A future platform adapter may supply an offline entitlement. Proposed tools
// remain unavailable in both editions until an implementation actually ships.
export function capabilitiesFor(_edition: Edition): ReadonlySet<Capability> {
  return new Set(available)
}
