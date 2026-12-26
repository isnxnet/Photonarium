// Display palette only. More saturated than a colorimetric approximation in sRGB.
const stops: [number, number, number, number][] = [
  [380, 99, 33, 248],
  [410, 120, 56, 255],
  [439, 55, 72, 255],
  [465, 16, 145, 255],
  [485, 0, 236, 255],
  [505, 13, 255, 160],
  [532, 44, 255, 60],
  [555, 151, 255, 26],
  [578, 255, 239, 31],
  [600, 255, 142, 15],
  [620, 255, 70, 11],
  [650, 255, 24, 12],
  [700, 236, 14, 36],
  [780, 172, 7, 40],
]
export function rgb(w: number): [number, number, number] {
  let i = 1
  while (w > stops[i][0] && i < stops.length - 1) i++
  const a = stops[i - 1],
    b = stops[i]
  const t = Math.max(0, Math.min(1, (w - a[0]) / (b[0] - a[0])))
  return [1, 2, 3].map((k) => Math.round(a[k] + t * (b[k] - a[k]))) as [number, number, number]
}
export const cssWave = (w: number) => 'rgb(' + rgb(w).join(',') + ')'
