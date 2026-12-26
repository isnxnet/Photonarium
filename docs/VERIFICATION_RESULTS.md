# Numerical verification results

**43 of 43 comparisons passed.** Run `npm run validate` from the project root to regenerate this file and the full precision [JSON data](verification.json).

Each tolerance is an absolute acceptance bound in the stated units. Displayed values are rounded after comparison. The diffraction positions use sampled profiles and small-angle references. Their differences include finite-envelope and finite-angle effects. See the [scientific validation notes](SCIENTIFIC_VALIDATION.md) for scope and sources.

| Check | Unit | Simulated | Reference | Absolute error | Tolerance | Result |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Plane reflection at 60° | ° | 60 | 60 | 7.105e-15 | 1.000e-10 | Pass |
| Elevation after a 45° vertical fold | ° | 90 | 90 | 1.421e-14 | 1.000e-10 | Pass |
| Raised beam, two reflections | mm | 940 | 940 | 1.137e-13 | 1.000e-9 | Pass |
| Snell, air to n = 1.5 at 30° | ° | 19.47122063 | 19.47122063 | 3.091e-13 | 1.000e-10 | Pass |
| Critical angle, 1.5 to air | ° | 41.8103149 | 41.8103149 | 4.050e-13 | 1.000e-10 | Pass |
| Fresnel reflectance at normal incidence | fraction | 0.04 | 0.04 | 6.939e-18 | 1.000e-12 | Pass |
| Fresnel transmission at 45° | fraction | 0.949760089 | 0.949760089 | 1.110e-16 | 1.000e-12 | Pass |
| Absorbing slab, primary transmission | fraction | 0.7697850268 | 0.7697850268 | 0 | 1.000e-12 | Pass |
| Optical path across 60 mm slab | mm | 630 | 630 | 0 | 1.000e-10 | Pass |
| Thin lens, s = 320 mm and f = 160 mm | mm | 320 | 320 | 5.684e-14 | 1.000e-8 | Pass |
| Signed transverse magnification | × | -1 | -1 | 1.110e-16 | 1.000e-10 | Pass |
| Concave mirror, 1 mm marginal height | mm | 199.999375 | 200 | 0.0006250029297 | 0.001 | Pass |
| Physical lens, focal plane from three detector positions | mm | 226.2177287 | 226.2177287 | 2.842e-14 | 1.000e-8 | Pass |
| RMS radius from pairwise distances at focus | µm | 188.3098857 | 188.3098857 | 0 | 1.000e-7 | Pass |
| Keplerian telescope slope ratio | × | -3 | -3 | 0 | 1.000e-10 | Pass |
| Galilean telescope slope ratio | × | 3 | 3 | 0 | 1.000e-10 | Pass |
| Two-stage microscope magnification | × | 4.912280702 | 4.912280702 | 1.776e-15 | 1.000e-9 | Pass |
| Double slit first peak spacing at 532 nm | mm | 3.046143433 | 3.059 | 0.01285656702 | 0.08 | Pass |
| Single slit first zero at 532 nm | mm | 15.30428535 | 15.295 | 0.009285354777 | 0.04 | Pass |
| Airy first minimum at 532 nm | mm | 6.633884567 | 6.632835907 | 0.001048660634 | 0.02 | Pass |
| Grating first order at 532 nm | mm | 12.22162169 | 12.236 | 0.01437831007 | 0.2 | Pass |
| Bessel J₁(20) | 1 | 0.06683312418 | 0.06683312418 | 4.043e-14 | 1.000e-10 | Pass |
| Fresnel C(3) | 1 | 0.6057217746 | 0.6057207893 | 9.853e-7 | 3.000e-6 | Pass |
| Fresnel S(6) | 1 | 0.4469607612 | 0.4469607612 | 0 | 3.000e-6 | Pass |
| Circular MTF at half cutoff | 1 | 0.391002219 | 0.391002219 | 1.665e-16 | 1.000e-12 | Pass |
| Gaussian radius at one Rayleigh length | µm | 84.85281374 | 84.85281374 | 0 | 1.000e-9 | Pass |
| Gaussian power in a ±σ square | fraction | 0.4660649427 | 0.4660649427 | 0 | 1.000e-12 | Pass |
| Refocused 200 µm waist radius | µm | 169.3408594 | 169.3408594 | 0 | 1.000e-9 | Pass |
| Maximum Malus residual, 181 angles | fraction | 5.551e-16 | 0 | 5.551e-16 | 1.000e-12 | Pass |
| Maximum Michelson residual, 101 positions | fraction | 1.341e-9 | 0 | 1.341e-9 | 5.000e-9 | Pass |
| N-BK7 index at 587.56 nm | 1 | 1.51680011 | 1.5168 | 1.097e-7 | 5.000e-6 | Pass |
| N-SF11 index at 587.56 nm | 1 | 1.784720217 | 1.78472 | 2.175e-7 | 6.000e-6 | Pass |
| N-SF11 Abbe number | 1 | 25.6795476 | 25.68 | 0.0004523989971 | 0.01 | Pass |
| Fused silica at 632.8 nm | 1 | 1.45701793 | 1.45702 | 2.070e-6 | 0.00001 | Pass |
| Water at 589 nm | 1 | 1.333358399 | 1.333 | 0.0003583993071 | 0.001 | Pass |
| PMMA at 589 nm | 1 | 1.490550446 | 1.491 | 0.0004495541479 | 0.001 | Pass |
| Doublet F–C separation, paraxial design goal | µm | 0.09288277936 | 0 | 0.09288277936 | 1 | Pass |
| Doublet F–C separation, 2 mm beam | µm | 0.4675197276 | 0 | 0.4675197276 | 1 | Pass |
| Doublet focus at 587.56 nm, 2 mm beam | mm | 181.4306112 | 181.4503735 | 0.01976224561 | 0.025 | Pass |
| Peak double-slit scan residual, 61 positions | relative | 1.665e-15 | 0 | 1.665e-15 | 1.000e-12 | Pass |
| Folded Gaussian, analyzer and filter | fraction | 0.1679474699 | 0.1679474699 | 8.327e-17 | 1.000e-12 | Pass |
| Maximum power balance residual, 62 runs | W | 2.602e-17 | 0 | 2.602e-17 | 1.000e-12 | Pass |
| Largest change in detected power after JSON restoration | W | 0 | 0 | 0 | 0 | Pass |
