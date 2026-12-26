# Photonarium experiments and suggested sweeps

Choose **Experiments**, open a guide, then choose **Analysis → Run sweep**. The values below come from the default setups. Use **Restore suggested sweep** if you have changed the controls. Reopen a guide to restore its original hardware. Use **On bench** to inspect a single sample.

The tables give the smallest and largest sampled readings. The step uses the same unit as the endpoints. A dagger (†) identifies a sweep with a reference curve. A single number indicates a constant reading. Values smaller than 10⁻¹⁰ in magnitude are shown as zero here. The [unrounded CSV](benchmarks/guide-sweeps.csv) contains the input, reading, reference when available and detector or optical axis for every trial.

## Three comparisons to try

1. **Law of Reflection** varies a mirror by 8° and turns the outgoing beam by 16°. Inspect a ray in the log to relate azimuth to incidence measured from the surface normal.
2. **Malus’s Law** and **Quarter-Wave Retardance** use the same analyzer sweep. One curve goes from extinction to full transmission. The other stays at 2.5 mW because circular polarization projects equally onto every linear axis. Turn the plate’s fast axis to 0° and repeat.
3. **Chromatic & Spherical Aberration** and **Achromatic Doublet** both vary wavelength. Compare each curve’s spread using the same wavelength interval. The focus coordinate is local to the last active lens. A negative focus coordinate can represent a real reflected beam traveling toward decreasing X. Check the outgoing direction before classifying a focus as real or virtual.

## Geometrical optics

| Experiment | Component and parameter | Start to end (step) | Reading | Measured range | Trials |
| --- | --- | --- | --- | --- | ---: |
| Prism Dispersion | Triangular prism · Z rotation | −12 to 2 (0.25) ° | Detector power | 0.31542 to 3.5492 mW | 57 |
| Law of Reflection | Plane mirror · Z rotation | −94 to −86 (0.1) ° | Output azimuth † | −38 to −22 ° | 81 |
| Snell’s Law | Glass block · Z rotation | −32 to 10 (0.5) ° | Centroid U | −20.023 to 32.127 mm | 85 |
| Total Internal Reflection | Right-angle prism · Constant index n | 1.3 to 1.55 (0.002) | Detector power | 0 to 4.7079 mW | 126 |
| Convex Lens Imaging | Diverging fan · X position | −450 to −210 (5) mm | Axial focus † | 248.28 to 672 mm | 49 |
| Diverging Lens | Biconcave lens · Radius | 120 to 450 (5) mm | Axial focus † | −428.1 to −102.71 mm | 67 |
| Concave Mirror Focus | Concave mirror · Radius | 200 to 700 (5) mm | Axial focus † | −349.46 to −98.03 mm | 101 |
| Beam Expander | Collimator · X position | 15 to 95 (1) mm | Angular span | 0 to 2.0747 ° | 81 |
| Optical Collimation | Diverging fan · X position | −390 to −290 (1) mm | Angular span | 0 to 2.993 ° | 101 |
| Chromatic & Spherical Aberration | Collimated bundle · Wavelength | 400 to 720 (4) nm | Axial focus † | 238.17 to 246.73 mm | 81 |
| 3D Beam Steering | Lower mirror · Y rotation | 23 to 27 (0.05) ° | Centroid V | −35.011 to 31.542 mm | 81 |
| Achromatic Doublet | Collimated bundle · Wavelength | 420 to 700 (2) nm | Axial focus † | 180.71 to 181.64 mm | 141 |

## Instruments

| Experiment | Component and parameter | Start to end (step) | Reading | Measured range | Trials |
| --- | --- | --- | --- | --- | ---: |
| Lens Focusing | Biconvex lens · Radius | 150 to 420 (5) mm | Axial focus † | 143.3 to 409.89 mm | 55 |
| Beam Splitting | Beam splitter · Reflectance | 0 to 100 (2) % | Detector power | 0 to 5 mW | 51 |
| Photodiode Response | Photodiode · Y position | −90 to 90 (2) mm | Detector power | 0 to 4.2289 mW | 91 |
| Keplerian Telescope | Eyepiece · X position | 104 to 184 (1) mm | Angular span | 0 to 5.8238 ° | 81 |
| Galilean Telescope | Eyepiece · X position | −6 to 74 (1) mm | Angular span | 0 to 3.6279 ° | 81 |
| Projection Microscope | Diverging fan · Y position | −4 to 4 (0.2) mm | Centroid U | −19.649 to 19.649 mm | 41 |
| Three-Line Spectrometer | Triangular prism · Z rotation | −12 to 2 (0.25) ° | Detector power | 0.61288 to 3.5374 mW | 57 |
| Camera Image Formation | Image sensor · X position | 200 to 380 (2) mm | Target point blur · RMS | 0 to 5.6181 mm | 91 |
| Beam Profiling | Collimated bundle · Diameter | 5 to 100 (1) mm | Beam width · 4σ | 4.9974 to 99.948 mm | 96 |

## Wave optics

| Experiment | Component and parameter | Start to end (step) | Reading | Measured range | Trials |
| --- | --- | --- | --- | --- | ---: |
| Young’s Double Slit | Laser · Wavelength | 400 to 710 (5) nm | Fringe spacing † | 2.2903 to 4.0654 mm | 63 |
| Single-Slit Diffraction | Laser · Wavelength | 400 to 710 (5) nm | First minimum † | 11.505 to 20.433 mm | 63 |
| Diffraction Grating | Laser · Wavelength | 400 to 710 (5) nm | Fringe spacing † | 9.1877 to 16.316 mm | 63 |
| Circular Aperture | Laser · Wavelength | 400 to 710 (5) nm | First minimum † | 4.988 to 8.8542 mm | 63 |
| Fresnel Diffraction | Laser · Wavelength | 400 to 710 (5) nm | On-axis intensity | 0.67568 to 1.4166 rel. | 63 |
| Malus’s Law | Linear polarizer · Axis angle | 0 to 180 (2) ° | Detector power † | 0 to 5 mW | 91 |
| Quarter-Wave Retardance | Linear polarizer · Axis angle | 0 to 180 (2) ° | Detector power | 2.5 mW | 91 |
| Gaussian Beam Propagation | Beam profiler · X position | −150 to 480 (10) mm | Gaussian diameter † | 1.036 to 6.1131 mm | 64 |
| Michelson Interferometer | Translation mirror · Axial travel | −632.8 to 632.8 (3.164) nm | Detector power | 0 to 5 mW | 401 |
| Gaussian Beam Refocusing | Beam profiler · X position | 25 to 375 (2.5) mm | Gaussian diameter † | 0.33899 to 0.56346 mm | 141 |

## Verification method

The [offline check](../tools/check-kit.ts) opened the standalone build in Chrome with networking disabled. It selected each guide through the interface, ran its worker sweep, exported the result and recomputed each trial from the source setup in Node. All 2,798 readings across 31 guides were finite with no simulation warnings. The 14 complete reference curves were also compared. Each reading and reference agreed between runtimes within 10⁻⁹ in its display unit.

The [per-guide log](benchmarks/guides-verification.json) records absolute differences in the measured column. This check exercises the application and the same calculation in two runtimes. See [numerical comparisons](VERIFICATION_RESULTS.md) for the separate analytical tests and [model limits](SCIENTIFIC_VALIDATION.md) for the meaning of each result.

After building the release, run `npm run test:guides` with Chrome installed. The report, CSV and verification log are written to `artifacts`.
