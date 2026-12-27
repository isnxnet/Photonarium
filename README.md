# Photonarium

[Development roadmap and platform verification](phase.md)

[Native packages and build instructions](distribution/README.md) · [GitHub Actions](https://github.com/isnxnet/Photonarium/actions/workflows/packages.yml) · [Privacy](distribution/PRIVACY.md)

A local 3D laboratory for building optical experiments, tracing light through finite surfaces and testing predictions against simulated instruments. The opening bench disperses a synthetic white source through N-SF11 glass. Pick a wavelength in the spectrum to trace its path, then change the glass and see where it goes.

[Open the standalone application](release/Photonarium.html) · [Download the lab kit](release/Photonarium-0.1.0.zip) · [Offline laboratory manual](docs/Photonarium%20Manual.html) · [Printable instructions](docs/USER_GUIDE.md) · [Sample setups](examples/README.md)

![Photonarium running in Chrome, with an editable prism, projection screen, inspector and measured spectrum](docs/bench.png)

## Launch

**For immediate use**, open `release/Photonarium.html` in a desktop browser with WebGL 2 enabled. You can move this file by itself. The code, optics engine, Web Worker, fonts, component thumbnails, logo, manual and notices are embedded. There is no application server, account, model subscription, analytics or runtime download. Reference links in the manual open external sites only when followed.

**For a class or a second machine**, extract [the lab kit](release/Photonarium-0.1.0.zip) and open `Photonarium.html`. The kit also includes the separate offline manual, five exercises, a sampling study, the [full data for all 31 guide sweeps](docs/benchmarks/guide-sweeps.csv), numerical comparisons, third-party notices and quick-start instructions.

**To work from source**, use Node.js 22.12 or newer and npm. In the project directory run the following commands. A clean dependency installation requires registry access. On Windows, `npm.cmd` works in PowerShell even if local script execution is restricted.

```sh
npm ci
npm run dev
```

Open the printed local URL, normally [127.0.0.1:5173](http://127.0.0.1:5173). For static hosting run `npm run build` and serve the entire `dist` directory on localhost or over HTTPS. Use `npm run preview` to test that build locally. A direct file launch uses the standalone build in `release`. Run `npm run package` to regenerate both outputs.

## Try it

1. Hover over the spectrum to isolate a ray. Click to pin it, then press Escape to clear. Switch to **Spot diagram** or **Heatmap** to inspect individual hits or finite-area readings.
2. Drag a component from the library. Its preview shows the snapped position. Click a library item to insert it on the incoming beam. Use G to move, R to rotate, F to focus and Home to reset the camera. Press **?** for shortcuts or open **Photonarium menu → Laboratory manual**.
3. Choose **Experiments → Lens Focusing**. Enable **Display options → Surfaces and angles**. In the lens inspector click **Move detector to focus** and compare the [fitted spot diagram](docs/focal-plane.png) with the full sensor. Change the beam diameter and repeat.
4. Choose **Experiments → Achromatic Doublet**. In **Analysis**, run the suggested [wavelength sweep](docs/guide-achromat.png). Pin it, change the diameter of the collimated bundle and repeat. Use **On bench** to load a sampled trial. Undo returns to your previous bench.
5. Use **Save** for a named local copy. Choose **Export → Setup JSON** to keep or share a durable file. Moving a standalone HTML file, changing host or browser profile, or clearing site data can change the available local copies. Restore with **Photonarium menu → Import JSON**.

## Included in 0.1

* One editable 3D workspace with a configurable board, rails, posts, tilt supports, rotation stages, camera presets and bookmarks, a component tree, numeric transforms, alignment, fine positioning, grouping, undo, rulers and angular measurements.
* 44 registered component types and an editable air-spaced crown/flint doublet. Nine source types and six detector types are available. The component library remains open to custom experiments.
* 31 [interactive guides and their measured ranges](docs/EXPERIMENTS.md) across geometric optics, wave optics and instruments. Five additional [portable exercises](examples/README.md) include configured detector and parameter sweeps.
* Independent 3D ray tracing, refracting solids, signed curved surfaces, dispersion, partial reflection, total internal reflection, absorption, optical path length and a power budget. Separate models handle paraxial lenses, coherent Michelson returns, Jones polarization, Gaussian beams and detector-plane diffraction.
* Spectra, profiles, spatial cursors, irradiance maps, spot diagrams, image blur, axial focus, longitudinal aberrations and an ideal circular-pupil MTF reference. Seeded perturbations, background, noise, saturation and quantization can be turned on independently of visualization.
* Cancellable background sweeps, theoretical references for compatible setups, pinned comparisons, replayable samples, CSV and JSON data, labeled plot PNGs and viewport screenshots.

## Science and verification

Read [models, assumptions, tolerances and references](docs/SCIENTIFIC_VALIDATION.md), [the numerical comparison table](docs/VERIFICATION_RESULTS.md), [machine-readable comparison data](docs/verification.json) and [browser and performance observations](docs/PERFORMANCE.md). The educational models have specific validity conditions. There is no general electromagnetic solver or commercial optical-design accuracy guarantee.

* Keep refractive bodies separated by air. Mechanical hardware is illustrative and does not occlude light. Screen glows, wavelength colors and visible light shafts are explanatory.
* Scalar masks require one centered laser and an aligned screen. The result is relative intensity. Gaussian capture is supported only for qualified paraxial paths. Polarization uses ideal elements, and glass uses unpolarized Fresnel power.
* Use the coherent mode for the documented two-return Michelson layout. The ideal MTF applies to the circular Fraunhofer pupil. Arbitrary mixed and partially coherent fields are outside this version.
* Check the power budget and sampling before drawing conclusions. Numerical caps can omit paths. The fast interactive preview recalculates at the configured density on release.

### Reproduce the checks

| Command | Purpose |
| --- | --- |
| `npm run check` | Strict TypeScript, renderer-independent tests, numerical verification, and regeneration and validation of the five sample setups |
| `npm run format:check` | Verify code formatting |
| `npm run package` | Rebuild the numerical report, offline manual, hosted assets and single-file release |
| `npm run test:browser` | Run the interaction suite with installed Chrome against the production build |
| `npm run test:edge` | Repeat with installed Microsoft Edge |
| `npm run test:portable` | Open the standalone file in Chrome with networking disabled |
| `npm run test:engines` | Run the hosted build in Playwright Firefox and WebKit. Install those test binaries first with `npx playwright install firefox webkit`. |
| `npm run test:portable:engines` | Check offline file launch in Edge and the two additional Playwright engines |
| `npm run test:guides` | Launch the offline file in Chrome, run and export every suggested sweep, and compare measurements and references against Node |
| `npm run test:kit` | After extracting the kit into `artifacts/kit`, open the extracted HTML offline in Chrome and compare all five worker sweeps with Node |
| `npm run benchmark` | Measure Node trace times, including dense benches and a constrained ray budget |
| `npm run profile` | Open an isolated headed Chrome session and measure load, orbit, dragging, wave edits and a parameter sweep |

Run browser commands sequentially after packaging. They share the test preview port and result directory. The test suite uses temporary browser profiles. The performance profile creates `artifacts/performance-headed.json`. To re-create the ZIP on Windows, run `.\tools\kit.ps1` in PowerShell after `npm run check` and `npm run package`. The script compares each archived file with its original.

## Project structure

The application uses TypeScript, React, Three.js, Vite, local Geist fonts and Lucide icons. The plots use Canvas 2D. The manual is compiled to static HTML and MathML with Marked and Temml as build tools. Third-party runtime licenses are in [the notices](THIRD_PARTY_NOTICES.txt).

| Path | Responsibility |
| --- | --- |
| [src/physics](src/physics) | SI vector math, finite optical surfaces, acceleration, propagation, materials, wave models, measurement and tolerances |
| [src/lab/catalog.ts](src/lab/catalog.ts) | Component registration, shapes, interaction models, dimensional fields and defaults |
| [src/lab](src/lab) | Project schema, experiment builders, file checks, transformations, measurement selection, sweep logic and state transactions |
| [src/render](src/render) | Procedural instruments, optical glass, board, light drawings, camera, picking and on-demand WebGL rendering |
| [src/ui](src/ui) and [src/workers](src/workers) | Workspace controls, accessible dialogs, plots and background sweeps |
| [tests](tests), [e2e](e2e) and [tools](tools) | Physics regression tests, browser checks, comparison generation, profiling, thumbnails and packaging |

For coordinate conventions, file compatibility, extension points and build details see [engineering notes](docs/ENGINEERING.md). [The roadmap](ROADMAP.md) records phase coverage and the remaining work.
