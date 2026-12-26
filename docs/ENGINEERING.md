# Engineering notes

## Data flow

`Project` is the serializable source of truth. The unit and coordinate contract is in [math.ts](../src/physics/math.ts). The solver evaluates a complete project to a `Trace` with the actual part poses, energy budget, path records, hits, fields, meter indications and diagnostics. It uses TypeScript numbers and typed arrays. It does not import React, Three.js, the DOM or the WebGL renderer.

```text
catalog + experiment builders  →  Project  →  trace()  →  Trace
                                     ↑                    ↓
                          edits and restoration    measurements + plots
                                     ↑                    ↓
                              workspace input       3D drawing aids

copied Project + Sweep  →  Worker  →  series of measured trials
                                         ↓
                           trialProject()  →  editable Project
```

The **nominal** settings remain in the project. `actualParts` applies the translation stage and seeded hardware deviations to copies when needed. A detector's optical power and the electronic meter indication remain separate. Use the nominal coordinates for editing and the traced coordinates for intersections and drawings.

* `src/lab/catalog.ts` defines the part and field schema. Display values are multiplied by `factor` to obtain SI values. Positions and radii are in metres, rotation is in radians, optical power is in watts. World Z is height. Local +X is the nominal propagation direction. A detector's U and V are its local Y and Z. The transform is right-handed, in ZYX Euler order.
* `src/physics/geometry.ts` compiles finite local surfaces. `spatial.ts` uses exhaustive nearest hits in small scenes and a bounding volume hierarchy at ten surfaces. `trace.ts` advances branches on a stack. Its parent index and initial sample index keep each path inspectable. `waves.ts` and `gaussian.ts` attach qualified fields after propagation. `measure.ts` and `quality.ts` hold independent numerical observables.
* `src/lab/laboratory.ts` owns the workspace state. A drag is one undo transaction. It coalesces pointer edits using animation frames and settles with a full-density trace. Selection, camera movement, labels, lighting, panel and chart changes can reuse a trace. A paused workspace keeps the setup and suppresses the light output.
* `src/render/bench.ts` owns the renderer, camera, pointer handling, overlays and transform controls. It draws only on invalidation. Hardware uses separate head, mount and selection nodes. Model keys allow reuse while position or selected source parameters change. Drag previews have no effect on the optical model. Replaced geometries, materials and owned textures are disposed. The light meshes and heatmap textures consume the current trace.
* `src/ui` uses React for the interface and Canvas 2D for graphs. The detector cursor uses the plot's coordinate transform and the same numerical grid as exports. `src/lab/measurement.ts` gates available plots by model. The spectrum and spot probes select traced segment ancestry. There are no stored beam paths in presets.
* `src/lab/sweep.ts` validates the range, constructs trial projects and derives the measured and optional reference columns. `src/workers/sweep.worker.ts` evaluates a structured clone in a dedicated worker. Cancel terminates that worker. Trial replay calls the same project constructor with the same zero-based sample index. A pinned curve holds its original snapshot, even if the live bench changes.

## Portable setup format

The [v1 schema](../src/lab/project.ts) is plain UTF-8 JSON. Use the [parser](../src/lab/files.ts) to validate before mounting or tracing. A minimal bench has a version, nonempty title and a parts array.

```json
{
  "version": 1,
  "title": "New experiment",
  "parts": []
}
```

A complete file stores part IDs, kinds, names, enabled states, locks, optional group IDs, poses, material references and parameters. Other blocks hold materials, experiment ID, simulation and display settings, realism including random seed, analysis configuration and camera bookmarks. Numeric sweep endpoints and intervals are in the selected parameter's **display** units. This is an exception to the SI convention for stored poses and optical parameters.

The format accepts up to 150 parts, 128 custom media and eight bookmarks. File import caps size at 4 MB. Known missing optional v1 fields receive defaults, including later display options and the laser polarization. Unknown versions and invalid or ambiguous optical components are rejected before replacing the current project. New file versions should explicitly migrate old data before validating the current shape.

Browser storage keys use `photonarium:autosave` and `photonarium:saved:` followed by a title. A named save with an existing title replaces that named copy. The undo stack, ephemeral selection, active gesture, pin and completed sweep series are session-only. Exported analysis JSON includes the data and run setup. A measurement JSON is a result record. Import a setup file using its `.photonarium.json` name.

## Adding an optical component

1. Register a unique `kind` with a category, shape, interaction model, descriptive text, dimensional fields and default material if needed. Reuse an existing shape and model whenever the physics matches. A multi-part kit can expand into ordinary grouped parts.
2. For a new geometry, implement its finite intersection and interior test, conservative spatial bounds, optical contours and matching rendering geometry. Preserve the local axis convention. For a new interaction, implement the energy and state transitions in the engine. Account for every terminal path.
3. Add representative cases for both directions, aperture misses, near-grazing rays, invalid parameters, analytical references and energy closure. The random spatial comparison checks that acceleration preserves exhaustive results. Exercise serialization with material and group references.
4. Add a validated editable guide in `src/lab/experiments.ts` with an observable, a meaningful adjustment and limits. Give it a suggested sweep in `src/lab/sweep.ts`. Unsupported readings should be unavailable. Mark relative fields and display aids explicitly.
5. For hardware changes, start the dev server on 127.0.0.1 port 5173 and run `node tools/studio.mjs --thumbnails` in a second shell with Chrome installed. This isolated studio renders the local WebP library thumbnails. Brand artwork lives in `public/photonarium.svg`.
6. Run the [verification commands](../README.md#reproduce-the-checks), inspect the live setup and document the model and source data. The scripts in `tools/check-*.mjs` produce local inspection screenshots in `artifacts`.

## Builds

`npm run package` refreshes the comparison report, builds the manual, checks TypeScript, builds for static hosting and creates the offline file. `tools/manual.ts` renders repository-authored Markdown, protects TeX while parsing tables and compiles formulas to MathML. It embeds the local font, license and an SVG spectrum computed from the prism trace. The manual is a script-free, self-contained document with a restrictive content policy. It is loaded on demand in hosted mode.

`tools/package.mjs` runs an additional Vite build with inline assets, a single JavaScript module and an inline worker. It embeds local images, fonts, styles and third-party notices. The packager checks for unexpected assets, verifies the final module against the original compiled module and parses it as JavaScript before writing the release. The portable Playwright suite opens the file with networking disabled.

The generated `dist` directory, browser output, caches and installed dependencies are rebuildable. Keep `package-lock.json` for reproducibility. A fresh install removes untracked content inside `node_modules`, including any isolated optional test browser cache placed there.

### Plot and placement checks

The [focus fitter](../src/physics/measure.ts) works in the actual pose of the selected optic. The [placement command](../src/lab/focusPlane.ts) evaluates a separate candidate project, checks the rays hitting its active detector and compares the centroid and RMS radius to the fit. Failure leaves the live bench unchanged. Success becomes one ordinary undoable edit. A crosshair marks a real or virtual fitted spot when surface overlays are on.

The optional `analysis.fitSpots` field controls the displayed spot window. It does not affect tracing. The point renderer, mouse and keyboard cursors and exported PNG use the same detector coordinates. Older v1 projects without that option show the full detector. The original measurements are exported at full precision at either scale.

### Performance and distribution

A horizontal drag preserves the exact stored Z coordinate. This avoids invalidating mechanical geometry keys due to a floating-point difference in a ray-plane intersection. Repeated snapped positions are skipped. The renderer keeps the most recently drawn beam group alive until the new batch has acquired the same shader programs. Batches replaced before being drawn are freed immediately. This bounds the lifetime of detached geometry to one displayed batch. The board glows use a single additive draw. Radially symmetric fields use a tone lookup for visualization only. The numerical instrument grid is evaluated independently.

Use `npm run profile -- --diagnostic` for an additional instrumented pass. The script counts WebGL program, texture and buffer requests and records long animation frames when the browser supports the API. Counters are installed by the test harness in the isolated Chrome page. They are absent from the application.

The optional Windows [kit script](../tools/kit.ps1) creates the archive from the application, offline manual, quick-start text, five exercise files, a sampling CSV, exercise notes, the guide sweep CSV, numerical comparisons and license notices. It reopens the ZIP and compares each uncompressed file with the original using SHA-256. Run it again after rebuilding the portable application or changing a packaged file.

`npm run test:guides` opens `release/Photonarium.html` offline and downloads all built-in experiments’ suggested sweeps through the interface. To check the extracted distribution, use `npm run test:guides -- artifacts/kit`. The same harness runs the five file exercises with `npm run test:kit`. Both compare measured values and available reference columns against a fresh simulation in Node. The tests require an installed Chrome channel. To update the published guide records, copy `artifacts/EXPERIMENTS.md` to `docs` and `artifacts/guide-sweeps.csv` and `artifacts/guides-verification.json` to `docs/benchmarks` after the run succeeds. Rebuild the ZIP with the verified readings.
