# Photonarium 0.1.0 — browser checks and performance

These observations cover one Windows desktop with an Intel Core i5-14600KF and an NVIDIA GeForce RTX 3070 Ti. Chrome used ANGLE with Direct3D 11. The results describe this build, these inputs and this system. Different hardware, browser settings, power plans, monitor refresh rates and other applications can change the timings.

## Release checks

* Strict TypeScript and formatting checks passed. The renderer-independent suite passed **67 of 67 tests**. All **43 numerical comparisons** met their stated tolerances. See the [comparison table](VERIFICATION_RESULTS.md), [equations and limitations](SCIENTIFIC_VALIDATION.md) and [sampling study](../examples/README.md#how-much-sampling-is-enough).
* The [interaction suite](../e2e/workspace.spec.ts) ran **22 scenarios in each of eight configurations**, for **176 passes**, with one worker and no retries. Each configuration used a fresh browser context per test. The hosted column used the production build over loopback HTTP. The offline column used the standalone HTML via a file URL with browser networking disabled. [Recorded test names and times](benchmarks/browser-checks.json) include the final prism position for the drag test.
* The installed Chrome and Edge channels ran on Windows. Firefox and WebKit were Playwright 1.66.1 engine builds on Windows. Real Safari on macOS and mobile browsers remain untested.

| Browser or test engine | Version | Hosted | Offline file |
| --- | --- | ---: | ---: |
| Google Chrome | 159.0.8154.113 | 22 / 22 | 22 / 22 |
| Microsoft Edge | 159.0.4402.78 | 22 / 22 | 22 / 22 |
| Firefox | 162.0.1, revision 1589 | 22 / 22 | 22 / 22 |
| WebKit | 27.2, revision 2413 | 22 / 22 | 22 / 22 |

The tests exercised WebGL startup, source edits, orbit, drag and drop, elevation, three-axis gizmos, optical surfaces, ray isolation, zoomed spot coordinates, focus placement and undo. They also exercised pause and recovery, named and portable projects, invalid imports, materials, seeded noise, sweep cancellation, comparison, replay, chart export, manual navigation and all 31 editable guides. The wavelength test checks the displayed Airy minimum against the first positive zero of J₁ after a drag, a single undo and a keyboard step. The checks collect JavaScript exceptions and browser console errors.

A [rigid transformation test](../tests/rigid.test.ts) elevates the whole optical assembly clear of the board and rotates each of the 31 experiments into six orientations, including both vertical directions. Across 186 transformations and 8,304 detector hit comparisons, the largest change in U or V was about 4.39 × 10⁻¹⁵ m. The acceptance bounds are 10⁻¹² m for local coordinates, path length and optical path length, 10⁻¹² W for power and 10⁻⁹ for relative profiles. This checks invariance in three dimensions. It does not test collisions with a stationary board.

The release HTML is **2,031,589 bytes**. The [portable kit](../release/Photonarium-0.1.0.zip) is **995,340 bytes** with 13 entries. Each file was checked against its original after compression. A [separate Chrome test](../tools/check-kit.ts) opened the extracted copy offline, imported all five exercise files and downloaded the resulting series. All **871 worker rows** matched a second calculation in Node to within the acceptance bound of 10⁻⁹ in each displayed unit. The [largest absolute difference](benchmarks/kit-verification.json) was about 3.33 × 10⁻¹⁶.

The [guide sweep check](EXPERIMENTS.md) exercised all 31 built-in setups, including guides whose initial display is the ray log. Every one of the **2,798 measurements** was finite, with no simulation warnings. The 1,123 reference values across 14 guides also agreed with Node to within 10⁻⁹ in the displayed unit. The [largest measured discrepancy](benchmarks/guides-verification.json) was 2.20 × 10⁻¹³ mm for the vertical screen coordinate in 3D Beam Steering. Repeating the tests on the extracted kit produced a [CSV](benchmarks/guide-sweeps.csv) identical byte for byte to its packaged copy.

These checks establish distribution, serialization, worker and export consistency. Both runtimes use the same optical engine. The analytical comparisons address scientific agreement.

## Interactive Chrome measurements

The [profile script](../tools/profile.mjs) drives an ordinary installed Chrome window with a temporary profile. Each trial launches a new browser. The production build runs on 127.0.0.1 with a 1440 × 900 CSS pixel viewport. The bench canvas draws 1365 × 918 pixels at High quality. Load time starts at navigation after launching Chrome and ends when the 3D compass is visible. The suggested prism sweep runs from −12° to +2° in 0.25° increments. Its wall time includes clicking Run, starting the worker, computing 57 traces and waiting for a results row in the page.

Orbit and prism dragging each use a continuous pointer gesture with 131 move events. Each wavelength slider gesture has 56 moves. The script samples the visible numeric input to verify actual edits. Frame intervals are differences between successive browser animation callbacks during each gesture. They measure callback cadence. A callback does not guarantee a distinct GPU presentation, every move becoming a frame, or a particular input-to-display latency. The sweep does not share the main rendering thread.

| High quality | Load (ms) | Orbit P95 (ms) | Prism drag P95 (ms) | Sweep (ms) |
| --- | ---: | ---: | ---: | ---: |
| [Run 1](benchmarks/chrome-1.json) | 1,327 | 16.8 | 16.8 | 117 |
| [Run 2](benchmarks/chrome-2.json) | 1,375 | 16.8 | 16.8 | 108 |
| [Run 3](benchmarks/chrome-3.json) | 1,316 | 16.8 | 16.8 | 120 |

Each drag visited 28 distinct X values. Each wavelength edit visited 53 distinct displayed wavelengths. In the three ordinary runs, orbit, drag and all three wavelength edits had median intervals of 16.7 ms. Both P95 and the maximum interval were 16.8 ms for each gesture. Chrome reported no long main-thread tasks during these gestures.

### What changed during profiling

Drag P95 was 33.2 to 33.3 ms in the [first](benchmarks/initial-headed-1.json), [second](benchmarks/initial-headed-2.json) and [third](benchmarks/initial-headed-3.json) baseline runs. Horizontal movement now preserves exact height so small roundoff no longer rebuilds the mount. Repeated snapped positions are skipped. The renderer batches the glow on the board, lets consecutive beam groups share compiled shaders and avoids shadow updates when geometry stays put. These changes affect rendering and input handling. The final trace still uses the chosen sampling density.

The [earlier circular aperture edit](benchmarks/pre-slider.json) showed a 50.1 ms interval even though its P95 was 16.8 ms. The pause occurred at the first interaction with the wavelength control. Splitting its seven-stop spectrum into two adjoining four-stop gradients preserved the track colors. The long interval no longer appeared in any of the three ordinary runs, either CPU stress run or the separate diagnostic run. The optical solver and its input were unchanged.

The [baseline diagnostic](benchmarks/baseline-diagnostic.json) recorded 621 WebGL program creations and 13,322 buffer creations during the prism drag. In a separate [final diagnostic](benchmarks/performance-diagnostic-headed.json), the same gesture created zero programs, zero textures and 884 buffers. The 884 buffer deletions matched the creations. The script then loaded all 31 guides three times. At the end of each pass the counted WebGL objects were identical, with 16 programs, 19 textures, 595 buffers, 289 vertex arrays and 46 framebuffers. These are explicit creation and deletion counts. They do not measure memory in bytes or rule out all leaks.

### CPU stress check

The following two extra trials use a 4× slowdown setting in Chrome's CPU emulation, on the same physical GPU. Quality was chosen in the UI after load and again after each guide change. Both starts used High quality. The slowdown applies to the page session. It is an artificial stress test and cannot represent an integrated GPU, a specific laptop or a uniform slowdown of every browser process.

| Condition | Canvas pixels | Orbit, 131 moves | Prism, 131 moves | Circular aperture, 56 moves | 57-trial sweep |
| --- | --- | ---: | ---: | ---: | ---: |
| High, median of 3 ordinary runs | 1365 × 918 | 2.177 s | 2.179 s | 0.934 s | 117 ms |
| [High, 4× CPU slowdown](benchmarks/performance-cpu4-headed.json) | 1365 × 918 | 2.200 s | 2.478 s | 1.425 s | 137 ms |
| [Performance, 4× CPU slowdown](benchmarks/performance-cpu4-fast-headed.json) | 910 × 612 | 2.192 s | 2.458 s | 1.432 s | 147 ms |

The drag took 0.28 to 0.30 s longer under CPU throttling. The throttled drags spanned 148 animation intervals at High and 146 at Performance, compared with 130 at ordinary speed. Both throttled configurations still showed 28 distinct snapped X values and a 16.8 ms P95 interval. Performance mode reduced the number of rendered pixels by about 56%. This machine showed little difference between modes in this particular CPU-limited check. The elapsed times include Playwright dispatch and browser input scheduling.

## Optical engine timings

[These are full traces in Node.js v26.13.1](benchmarks/physics-benchmarks.json) without React, WebGL or a browser. They include surface compilation, event traversal, detector fields and scalar meter readouts. They exclude building the UI's heatmap raster, fitting a chart and preparing GPU geometry. A segment is one straight leg of a path. It can end at an optical interface, a detector, the board or the trace boundary.

| Setup | Parts | Segments | Median (ms) | P95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Prism dispersion | 3 | 483 | 0.268 | 0.484 |
| Lens focusing | 3 | 363 | 0.436 | 0.850 |
| Camera target | 3 | 364 | 0.181 | 0.336 |
| Young’s double slit | 3 | 2 | 0.091 | 0.114 |
| Fresnel slit | 3 | 2 | 0.840 | 1.109 |
| Circular aperture | 3 | 2 | 0.065 | 0.088 |
| Gaussian refocusing | 3 | 2 | 0.024 | 0.048 |
| Achromatic doublet | 4 | 505 | 0.841 | 1.370 |
| Beam profiling | 2 | 401 | 0.208 | 0.332 |
| Michelson | 5 | 6 | 0.015 | 0.021 |
| Prism with secondary reflections | 3 | 2,752 | 1.211 | 1.628 |
| Dense synthetic lens bench | 99 | 4,812 | 8.429 | 9.365 |
| Budget stress test | 139 | 500 | 0.985 | 1.629 |

The [benchmark](../tools/physics-benchmark.ts) performs 30 warm-up runs followed by 200 timed runs per ordinary setup. The last two cases use four warm-ups and 20 measurements. The dense test adds 96 off-axis lenses to the focusing experiment and sends 1,604 rays. Bounding boxes reject those off-axis surfaces. The 139-part test intentionally enforces a 500-segment cap with many additional sources. It leaves **99.75% of power untraced**. Its short time only tests the budget mechanism. In the secondary-reflection prism run, about 0.000165% of launched power reaches a limit. Inspect the power budget before interpreting partial data.

## Reproducing the measurements

From the project root, run the [build and test commands](../README.md#reproduce-the-checks) before profiling. Run the following one at a time with the Chrome test window in the foreground. The profile command uses port 4174 and closes its preview after each run. Output goes into `artifacts`. A repeated command overwrites the corresponding local result, so copy it between trials.

```sh
npm run benchmark
npm run profile
npm run profile -- --diagnostic
npm run profile -- --cpu4
npm run profile -- --cpu4 --performance
```

For the kit check, extract the ZIP into `artifacts/kit` and run `npm run test:kit`. The extracted HTML should be at `artifacts/kit/Photonarium.html`. Run `npm run test:guides -- artifacts/kit` for all built-in sweeps from that copy. Both commands use isolated Chrome profiles with networking disabled.

For slower machines try **Lab settings → Quality → Performance**. Turn off unnecessary secondary paths or overlays and use modest sample counts while editing. Recheck measurements at higher density with sufficient path limits. A stable frame rate or a smooth-looking beam alone gives no information about the convergence of the scientific result.
