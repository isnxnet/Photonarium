# Photonarium development roadmap

Updated 2026-12-26 · 0.1.0 · Phase 1 in progress

**Next task** — Start a new [Photonarium packages run](https://github.com/isnxnet/Photonarium/actions/workflows/packages.yml) from the updated main branch, signing **none**, validation only **unchecked** for all targets. Check runner budget first. Record the run link, revision, results and artifact names here. If validation fails, inspect the first failing trace in validation-diagnostics before changing the tests. Re-running run 1 will test the old code.

Read this file before substantial work. Update evidence, open problems, next task and dated history at the end of each milestone. Keep the [build guide](distribution/README.md) and [scientific record](docs/SCIENTIFIC_VALIDATION.md) consistent with this page.

## Product and architecture

Build an offline optical laboratory where learners can explore a bench and engineers can reproduce and explain a measurement. Preserve the interface, accessibility, responsiveness and working experiments. Keep one TypeScript solver and versioned project format across React, Three.js, Electron and Capacitor. Test migrations against saved setups. Keep calculations independent of the renderer, platform and edition.

- [x] Implemented — 3D bench editing, transforms, undo, ray inspection, material dispersion, geometric and wave models, detectors, plots, sweeps, saved projects, file exchange, 31 guides, five examples and an offline manual.
- [x] Implemented — [capability metadata](src/lab/capabilities.ts) with identical access for both editions. Free retains the full existing lab, including custom materials, sweeps and exports. Potential Pro additions include optimization, tolerance studies, automation and research integrations. No edition changes scientific accuracy.
- [ ] Planned — Consider offline one-time entitlements and platform adapters only after product decisions. No ads. Require owner approval for pricing, restrictions, purchases, paid programs, payment processing or publication.

## Platform evidence

Planned means scoped. Implemented means code exists. Build verified requires an actual artifact. Runtime verified requires launching and exercising it. Physical-device verified requires a real device. Blocked identifies missing prerequisites. A pass covers only the actions listed.

| Target | Highest evidence | Coverage and remaining work |
| --- | --- | --- |
| Windows x64 | Runtime verified | Packaged Electron and portable launcher, ANGLE D3D11, prism 3.34 mW, 57-point sweep. Packaged app also exercised drag, undo, import and reload. Setup and unsigned APPX build verified only. Test install, upgrade, removal and DPI. |
| Android | Physical-device verified, owner report | Debug APK built and signature checked. Owner reports a pass without device details. Record hardware, OS, build and checklist on repeat. Unsigned AAB build verified only. |
| Web and standalone HTML | Runtime verified | Offline Chrome checks below. Earlier Windows Chromium, Firefox and WebKit coverage in [verification](docs/VERIFICATION_RESULTS.md). PWA installation planned. |
| Linux x64 | Implemented | DEB and AppImage awaiting runner. Check sandbox, FUSE and display scaling. |
| macOS Intel | Implemented | x64 DMG awaiting build and Intel launch. Verify Gatekeeper and file handling. |
| macOS Apple Silicon | Implemented | arm64 DMG awaiting build and native launch. Check Retina rendering and gestures. |
| iPadOS | Implemented | Shared simulator and device build scripts. Blocked locally on Xcode and hardware. Test Pencil, split view and sharing. |
| iOS | Implemented | Same build prerequisites. Check safe areas, rotation, suspend/resume and sharing. WebKit viewport checks do not establish Safari or device compatibility. |

For **each** target record build ID, OS and device, startup, WebGL rendering, prism output, input and undo, save/reload, JSON round-trip, PNG/CSV export, resize or rotation, touch where supported, offline restart and sustained performance. Unlisted checks remain open. Keep simulator, unsigned archive, signed installation and physical results separate.

## Milestones and acceptance

1. [ ] **Stabilize packages.** Collect all unsigned/test builds and complete the platform checklist. Preserve [local baseline hashes](distribution/baseline-0.1.0.sha256) for comparison. Native binaries stay outside Git.
2. [ ] **Windows-first tooling.** Manual matrix, tag builds, npm caches, validation-only dispatch and failure traces implemented. Verify repeatable clean builds, Android emulator and Apple simulator smoke tests, desktop launches and browser coverage. Keep expensive jobs off ordinary pushes.
3. [ ] **Scientific QA before model expansion.** Maintain independent references for reflection, refraction, critical angles, lenses, power, polarization, Gaussian propagation, interference, diffraction, dispersion and sensors. Record assumptions, coordinates, units, valid ranges, errors and tolerances. Add boundary cases and compare light, typical and stress scenes for startup, frame time, simulation latency, memory and input response. See [performance](docs/PERFORMANCE.md).
4. [ ] **Edition architecture.** Keep all current workflows available offline. Test future entitlement adapters for parity of results and portable files before considering activation.
5. [ ] **Education.** Extend existing guides with accessible tutorials and explanations. Verify keyboard, touch and offline completion.
6. [ ] **Advanced optics.** Add components incrementally after phase 3. Require independent reference cases, documented approximations and file compatibility for each.
7. [ ] **Instrumentation.** Validate virtual instruments against known inputs, units, sampling, noise and saturation limits.
8. [ ] **Engineering analysis.** Extend sweeps, optimization, tolerancing, seeded Monte Carlo, component editing, imaging and reports. Require reproducible exports and cancellable long jobs.
9. [ ] **Research integration.** Validate batch/API and measured-data workflows against the same interactive setups, with provenance and explicit units.
10. [ ] **Distribution.** Evaluate installable offline PWA on Apple devices. Verify signing, privacy, release notes and upgrade paths per store before any approved release.

## Results and open issues

- [GitHub run 1](https://github.com/isnxnet/Photonarium/actions/runs/52059028598/job/160967510155), ffcf3e3 — checks and package passed. Portable tests took 14m13s. Five of 22 timed out at 45s, covering bench editing, camera, gizmos, materials and cancellation. Native jobs never started. Hosted performance remains unverified after changes.
- Windows local, CI environment flag enabled — portable 22/22 in 43.7s, guides 2,798 readings, extracted kit 871 readings. Browser exports compared with Node demonstrate consistency. Independent accuracy checks are separate. TypeScript, 69 tests, 43 numerical comparisons, examples and formatting passed. Workflow YAML parsed and Apple Bash syntax passed. No Xcode execution.
- Known limits — no full vector diffraction or calibrated radiometry. Model-specific limitations and tolerances live in the scientific record. Signing, store readiness and device endurance remain open.

## History

- 2026-12-26 — Recorded existing Windows and Android outputs and owner device report. Expanded hosted test budgets, isolated the cancellation race, added trace collection and simulator packaging, tested Brewster reflectance in both directions and introduced passive edition metadata.
