# Portable exercises

Open Photonarium, choose **Photonarium menu → Import JSON**, select a file below, then open **Analysis** and choose **Run sweep**. Use **On bench** in the results table to investigate a specific reading. The files include the parameter ranges and settings for the experiment.

| Setup | What to try |
| --- | --- |
| [Fringe scanner](fringe-scanner.photonarium.json) | Scan the center of a 6 mm active screen in 0.1 mm steps. The result is a 301-point relative intensity curve. Open the first trial. The reference ray passes beside the screen, but fringes remain visible. |
| [Folded polarimeter](folded-polarimeter.photonarium.json) | Trace a green Gaussian beam through an analyzer, fold mirror and band-pass filter. At 30° the disk should capture about 2.38 mW. Vary the detector diameter to separate the geometric collection factor from the polarization loss. |
| [Readout noise](readout-noise.photonarium.json) | A seeded six-bit sensor clips at 3.5 mW. Compare **Meter reading** to **Detector power**. Change just the readout sample to vary noise, then export the trial and import it again. |
| [Plate ghosts](plate-ghosts.photonarium.json) | Use the spot diagram and ray log to follow weak secondary reflections. Sweep the constant refractive index and inspect centroid U. Turn off secondary reflections and check the omitted power in settings. |

## How much sampling is enough?

Open [Finite detector sampling](finite-detector.photonarium.json). The 50 mm diameter collimated bundle illuminates a 50 mm diameter power meter offset by 25 mm. The sweep changes the number of rays across the pupil from 21 to 401 in steps of five. Watch the power fraction fluctuate around 39.10%.

For two circles of radius R with centers separated by R, the common area consists of two 120° sectors minus two equilateral triangles. Dividing by the illuminated area πR² gives a fraction of 2/3 − √3/(2π), or 39.1002%. The simulation independently counts finite, equal-power rays that intersect the disk.

Compare **Lab settings → Sampling density** at each of the five values below. Start from the unmodified setup with 401 requested rays. The prism and lens columns use the original **Prism Dispersion** and **Lens Focusing** guides. The [CSV](sampling.csv) also includes wavelength counts, screen centroids, RMS radii and the signed disk error in percentage points.

| Density | Prism power (mW) | Lens focus from center (mm) | Disk hits / rays | Disk power fraction |
| ---: | ---: | ---: | ---: | ---: |
| 0.25× | 3.3380 | 278.2207 | 41 / 100 | 41.000% |
| 0.5× | 3.3389 | 278.2183 | 79 / 201 | 39.303% |
| 1× | 3.3393 | 278.2177 | 159 / 401 | 39.651% |
| 2× | 3.3395 | 278.2176 | 315 / 802 | 39.277% |
| 4× | 3.3396 | 278.2175 | 628 / 1,604 | 39.152% |

The precision shown here makes numerical changes visible. Small changes in a smooth observable such as best focus can coexist with appreciable error at a hard aperture edge. The sample locations change with ray count. The 401-ray estimate is farther from the analytic area fraction than the 201-ray estimate, even though the 1,604-ray estimate is closer than either. Check several densities and a known reference when possible.

Run `npm run examples` to rebuild the five setups, validate them using the project parser, execute their 871 trials and regenerate the sampling CSV.
