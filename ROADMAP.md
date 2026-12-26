# Photonarium development plan

Each milestone must run locally, with a usable bench and a renderer-independent test suite. The first release favors experiments whose measurements we can reproduce analytically.

1. **Optical bench** — Establish SI coordinates, finite surfaces and ray paths. Open on an editable dispersion experiment. Connect the library, selection, transforms, detectors, camera and inspector. Test ray intersections, reflection, refraction and real browser input.
2. **Laboratory foundation** — Extend physical optics hardware, dispersion and power accounting. Add versioned files, recovery, undo, precision placement, detector plots and validated geometric experiments. Measure responsiveness.
3. **Experimentation** — Add detector-plane scalar diffraction, polarization and Gaussian models in stages, linked guides, comparisons, cancellable sweeps and exports. Verify each model against closed-form cases.
4. **Advanced work** — Add controlled imperfections, further imaging analysis, coherent paths and additional instruments only when the engine supports them. Document limits.
5. **Release checks** — Exercise the production build in installed Chrome, validate responsive layouts, input and recovery, audit render cost, document reproducible tests and outstanding work.

## Delivered in 0.1.0

The five stages above were developed incrementally. The release includes working examples in each stage. Later models have intentionally narrow validity conditions, detailed in the [scientific notes](docs/SCIENTIFIC_VALIDATION.md).

| Stage | Working in the release | How to inspect it |
| --- | --- | --- |
| 1. Bench | Editable prism demonstration, real 3D intersections, camera navigation, part placement, selection, gizmos, numeric editing, ruler and angle tools | Hover over the spectrum. Move the prism, pause, undo and change the material. Try **3D Beam Steering** in front and top views. |
| 2. Foundation | 44 registered component types, grouped doublet, finite material bodies, power budget, dispersion, local v1 files, camera bookmarks and recovery | Compare **Snell’s Law** with **Total Internal Reflection**. Enable secondary Fresnel branches. Export the setup and reload it. |
| 3. Experimentation | 31 editable guides, scalar detector fields, polarization, Gaussian optics, Michelson returns, cancellable worker sweeps, trial replay and data export | Run **Malus’s Law** and **Young’s Double Slit**. Compare their sweeps to the analytical overlays. |
| 4. Advanced work | Seeded imperfections, aberration and ideal pupil transfer plots, image blur, focus measurement and verified detector placement, signed telescope magnification and a physical achromatic pair | Try **Lens Focusing**, **Camera Image Formation** and **Achromatic Doublet**. Load the five [extra exercises](examples/README.md). |
| 5. Release | Keyboard controls, browser regression suite, on-demand drawing, bounded ray calculations, spatial acceleration, an offline manual, static site, single-file build and portable kit | Follow the [test instructions](README.md#reproduce-the-checks), [comparison report](docs/VERIFICATION_RESULTS.md) and [performance notes](docs/PERFORMANCE.md). |

## Remaining work

These are future developments. Each needs a numerical or interaction check before it becomes a supported feature.

1. **Broader hardware validation.** Profile integrated GPUs and high-DPI monitors, test Safari on actual macOS hardware, and measure sustained interaction with densely populated benches. Repeat the first wavelength edit and the measurement of drag latency on other GPUs. Extend keyboard-only and screen-reader testing with users.
2. **Stronger mechanical constraints.** Warn before overlapping or touching solids, test post and rail clearance and introduce optional finite housings. Check that mechanical limits never silently replace optical ray events.
3. **Additional optical models.** Validate propagation through short sequences of scalar masks, off-axis Gaussian detection after folded paths, and vector polarization changes at dielectric surfaces. Retain the separate, faster ideal models. Validate convergence against known slit, pupil, Gaussian and Fresnel cases before generalizing.
4. **Imaging and detectors.** Expand the ideal circular pupil reference to sampled, aberrated pupils only after independent PSF and MTF comparisons. Add field-dependent spot and distortion analysis. Keep measured detector calibration data separate from illustrative noise settings.
5. **Experiment records.** Add interchangeable custom material libraries, repeated-trial uncertainty studies, persistent comparison runs and migrations for future file versions. Test the current v1 setups as permanent compatibility fixtures.

The lab remains a teaching and exploration tool. No broad claim of optical-design accuracy is attached to the numerical checks.
