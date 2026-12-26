# Scientific validation of Photonarium 0.1

Photonarium is a teaching laboratory. Its outputs are predictions under the assumptions below. The comparisons establish agreement at specific test points. They do not establish accuracy for arbitrary optical designs, real instruments or manufactured parts. The solver contains no Maxwell grid, spectral radiometry calibration or full-field vector diffraction model.

[Reproduced numerical comparisons](VERIFICATION_RESULTS.md) · [Unrounded results](verification.json) · [Executable comparison cases](../tools/validate.ts) · [Automated tests](../tests) · [Using the bench](../README.md)

## Choose a model before interpreting a reading

| Question | Use | Reading and scope |
| --- | --- | --- |
| Where does a finite ray go? | Lasers, bundles, cones, dielectric bodies, mirrors and screens | Geometric position, direction, optical length and ray power. Ray count controls sampling. |
| How does a paraxial instrument form an image? | Ideal lens, object point or test target | Signed first-order imaging, no aberration in the ideal element. A physical lens uses its actual refracting surfaces. |
| Why do fringes move? | A centered laser, one mask and a parallel screen | Relative scalar intensity at the detector. No inferred aperture throughput. |
| How much of a Gaussian beam reaches a finite sensor? | Gaussian source and a normal detector, optionally with centered ideal lenses, plane mirrors and uniform plates | TEM₀₀ propagation and integrated power for qualified paths. |
| What does an analyzer transmit? | Linear laser, polarizers and retarders | Ideal transverse Jones state with a distinct unpolarized case. |
| What does a displaced mirror do? | Coherent Michelson guide | Phase-sensitive total power in two matched ports. |
| What does the glowing beam mean? | Display options | A drawing aid. Viewport brightness, beam width, glass shading, enlarged apertures and wavefront spacing are unsuitable for quantitative readings. |

## Coordinates, units and discretization

The [coordinate helpers](../src/physics/math.ts) define a right-handed frame centered on the top of the breadboard. X runs along the long edge, Y runs across it and Z points up. A component's local-to-world map is $p=c+R_z(\gamma)R_y(\beta)R_x(\alpha)p_{\rm local}$. The inverse uses the transpose. Sources emit about local +X. The detector plane is local $x=0$, with horizontal $U=y$ and vertical $V=z$. The surface of the board absorbs downward rays at world $Z=0$ inside its bounds.

The engine uses metres, radians, watts, inverse metres and dimensionless fractions in double precision. Source wavelengths are vacuum wavelengths under the unity-air approximation. Material data explicitly convert to micrometres. Graph axes, CSV headers and on-screen labels specify display units. Saved sweep ranges are in the parameter's displayed units. Direct component parameters are SI. Screen annotations are rounded independently of the calculation.

[Emission](../src/physics/emission.ts) uses a deterministic spiral with azimuth $i\pi(3-\sqrt{5})$ and radial fraction $\sqrt{(i+1/2)/N}$ for a uniform circular pupil. For a uniform solid-angle cone it samples $\cos\theta$ uniformly over its allowed interval. The fan is uniform in angle and the directional sheet is uniform along local Y. The illuminated test target launches equal-power cones from a discrete pattern of independent object points. One-point samples on a bundle or cone follow the axis.

The white source uses equally spaced wavelengths, including endpoints, and an **illustrative** spectral weight
$$
w(\lambda)=0.035+0.72e^{-[(\lambda-453)/16]^2/2}+e^{-[(\lambda-566)/58]^2/2},
$$
with $\lambda$ here in nm. Each sample carries $P_0 w_i/\sum_j w_j$. The three-line source splits power equally. The spectrum is power per sampled wavelength. Doubling the sample count changes power per sample, so compare integrated power or match the sampling between experiments. The white curve is a synthetic source and has no colorimetric calibration.

## Finite optical geometry

[Intersections](../src/physics/geometry.ts) run in each component's own coordinates. For the line $o+td$ with unit direction $d$, the plane $n\cdot x=b$ gives $t=(b-n\cdot o)/(n\cdot d)$. A finite outline then accepts or rejects the hit. Prisms and rectangular blocks use convex half-space clipping, including top, bottom and side faces. For spherical caps and cylindrical intersections the solver evaluates $at^2+2bt+c=0$ using $q=-b-\operatorname{sign}_+(b)\sqrt{b^2-ac}$ and roots $q/a,c/q$, with the repeated-root case handled separately. The sign at zero is positive. It keeps only the proper cap. Cylinders have optical power in local Y and finite extent along Z. Lens edges participate in tracing.

A positive signed radius puts the center of curvature to the right of the vertex, along local +X. A plane has infinite radius. The stable axial sag is
$$
s(R,\rho)=\operatorname{sgn}(R)\frac{\rho^2}{|R|+\sqrt{R^2-\rho^2}}.
$$
For center thickness $t_c$, the faces are at $-t_c/2+s(R_1,\rho)$ and $t_c/2+s(R_2,\rho)$. The radius must exceed the pupil radius. The mechanical edge thickness must be at least 0.1 mm. Lenses, stops, splitter diagonals, mirrors, detectors and glass bodies are finite. Outside a finite surface, a ray may miss the component completely.

A ray retains its current solid or the ambient medium. Interior starts are detected. At each interaction the nearest eligible forward surface is chosen again. The [spatial index](../src/physics/spatial.ts) conservatively bounds finite surfaces and preserves the same exact intersection functions. Overlapping, nested or exactly touching refractive solids have no supported medium-ordering rule. Leave air gaps safely above the self-intersection tolerance. Mounts, stands, source housings, mechanical collisions, bevels and screw holes have no optical interaction. A cube splitter uses its finite diagonal plane with ideal external faces. A mirror is a two-sided reflecting surface without substrate propagation.

## Reflection, refraction, propagation and power

In [optics](../src/physics/optics.ts), take a unit normal $n$ opposing the incident unit direction $d$, $c_i=-d\cdot n$, $\eta=n_1/n_2$ and $k=1-\eta^2(1-c_i^2)$. The reflected direction is $d_r=d-2(d\cdot n)n$. For $k\ge0$ the transmitted direction is $d_t=\eta d+(\eta c_i-\sqrt{k})n$. This implements $n_1\sin\theta_i=n_2\sin\theta_t$. For $k<0$ the ray undergoes total internal reflection. A critical angle exists when $n_1>n_2$ and equals $\arcsin(n_2/n_1)$. See [OpenStax, refraction](https://openstax.org/books/university-physics-volume-3/pages/1-3-refraction) and [total internal reflection](https://openstax.org/books/university-physics-volume-3/pages/1-4-total-internal-reflection).

At an uncoated, lossless boundary, with $c_t=\sqrt{k}$, the power coefficients are
$$
R=\tfrac12\left[\left(\frac{n_1 c_i-n_2 c_t}{n_1 c_i+n_2 c_t}\right)^2+
\left(\frac{n_1 c_t-n_2 c_i}{n_1 c_t+n_2 c_i}\right)^2\right],\qquad T=1-R .
$$
Equal indices transmit without reflection. For total internal reflection $R=1$. The model uses the unpolarized mean even when a Jones state is attached. It omits polarization-dependent attenuation and phase at glass interfaces. See R. Paschotta, RP Photonics Encyclopedia, [Fresnel equations](https://www.rp-photonics.com/fresnel_equations.html).

[Propagation](../src/physics/trace.ts) accumulates geometric length $\sum_j L_j$ and optical path length $\mathrm{OPL}=\sum_j n_j(\lambda)L_j$. Absorption within each homogeneous segment follows $P_{\rm out}=P_{\rm in}\exp(-\alpha L)$ for an intensity coefficient $\alpha$. A mirror absorbs its nonreflected power. A lossless partial mirror or splitter traces both ports. The ideal band-pass filter transmits $T_p \exp[-4\ln 2((\lambda-\lambda_c)/B)^2]$, where $B$ is the full width at half maximum. A physical coated filter may have a different response.

### Audit a power budget

Open **Lab settings → Power budget**. At the numerical cutoffs, the following bookkeeping identity still holds to floating-point precision.

$$
P_{\rm emitted}=P_{\rm detected}+P_{\rm absorbed}+P_{\rm escaped}+P_{\rm omitted}+P_{\rm limited}+P_{\rm reference}.
$$

* **Detected** counts incident power on absorbing instruments and qualified Gaussian capture before sensor electronics.
* **Absorbed** includes stops, the board, bulk loss and rejected power of lossy elements.
* **Escaped** includes rays leaving the traced volume and Gaussian power outside the active area.
* **Omitted** counts untraced Fresnel reflection when secondary reflections are disabled. Turn them on for ghost paths.
* **Limited** counts power discarded by depth, branch, segment and low-power guards. An incomplete trace can be biased toward earlier samples.
* **Reference** accounts for rays locating relative diffraction fields or unsupported wave paths. It is unavailable as a calibrated detector reading. An unsupported input at a mask is terminated with a warning.

A closed budget checks accounting, including untraced energy. To check convergence, increase the limits and density independently and compare the actual observable. A scalar diffraction profile alone cannot establish transmitted watts.

## Refractive materials and provenance

[The coefficient table](../src/physics/materials.ts) stores $(B_j,C_j)$ for
$$
n^2=1+\sum_j\frac{B_j\lambda^2}{\lambda^2-C_j},
\qquad V_d=\frac{n(587.56\,\mathrm{nm})-1}{n(486.13\,\mathrm{nm})-n(656.27\,\mathrm{nm})}.
$$
In the dispersion sum $\lambda$ is in µm and $C_j$ is in µm². The chosen display bands are conservative visible-light usage intervals within this application. The ray tracer issues an extrapolation warning outside them.

| ID | Band in nm | Basis for the refractive index |
| --- | --- | --- |
| `air` | 380–780 | Unity reference, with no humidity or atmospheric correction |
| `bk7` | 380–780 | [SCHOTT N-BK7, dispersion constants](https://media.schott.com/api/public/content/41e799d0bf874807a0bb8e702fbb75b5?v=54856406#page=1) |
| `sf11` | 390–780 | [SCHOTT N-SF11, optical glass collection, p. 101](https://www.schott.com/en-si/products/optical-glass/-/media/project/onex/products/o/optical-glass/downloads/schott-optical-glass-collection-datasheets-english-may2019.pdf?rev=5358bb64e13a44f2b37f5065490509af#page=101) |
| `silica` | 380–780 | [I. H. Malitson (1965), fused silica](https://refractiveindex.info/?shelf=main&book=SiO2&page=Malitson). Three tabulated resonance wavelengths are squared for $C_j$. |
| `water` | 380–780 | [M. Daimon and A. Masumura (2007), distilled water, 20 °C](https://refractiveindex.info/?shelf=main&book=H2O&page=Daimon-20.0C) |
| `acrylic` | 436.8–780 | [Sultanova et al. (2009), PMMA, fit by M. Polyanskiy](https://refractiveindex.info/?shelf=organic&book=poly_methyl_methacrylate&page=Sultanova). Shorter wavelengths are extrapolations. |

For the tabulated optical-constants database see [Polyanskiy, Scientific Data 11, 94 (2024)](https://doi.org/10.1038/s41597-023-02898-2). All coefficients are local. Built-in dielectrics are treated as lossless in bulk by default. Users can supply a constant index and intensity attenuation for a custom material. The optional loss controls describe a hypothetical laboratory. They carry no claim of measured absorption, mirror coating performance or melt-specific dispersion.

## Focusing, images and aberrations

For an ideal thin lens the simulation modifies the transverse slopes in the direction of travel by $-y/f,-z/f$. Thus a point at object distance $s$ has signed image distance $s'$ satisfying $1/s+1/s'=1/f$, and magnification $m=-s'/s$. This approximates paraxial optics even when a user enters a large ray angle. Positive $f$ converges a parallel bundle. For a spherical mirror the paraxial intercept in the local coordinate convention is $R_1/2$. A concave facing the incoming beam from the left has negative signed axial focus. See [OpenStax, thin lenses](https://openstax.org/books/university-physics-volume-3/pages/2-4-thin-lenses) and [spherical mirrors](https://openstax.org/books/university-physics-volume-3/pages/2-2-spherical-mirrors).

In a physical lens the refracting faces determine the rays. The inspector independently derives the paraxial effective focal length in air at the d line. For collimated illumination along +X, the paraxial image coordinate measured from the optic center is $X_p$.

$$
f_{\rm eff}^{-1}=(n-1)\left[\frac1{R_1}-\frac1{R_2}+\frac{(n-1)t_c}{n R_1 R_2}\right],
\qquad X_p=\frac{t_c}{2}+f_{\rm eff}\left(1-\frac{t_c(n-1)}{nR_1}\right).
$$

The distinction between principal planes, vertex and center matters when comparing a traced focus to an effective focal length. See [RIT, geometrical ray model and thick lenses](https://www.cis.rit.edu/class/simg712-01/notes/10-Ray_Model.pdf#page=62).

[Axial focus](../src/physics/measure.ts) fits the outgoing, primary, straight-line segments from an optic in its local frame. Write $r_i(X)=a_i+b_i X$ in the transverse plane and use weights $P_i$. After subtracting the weighted means of $a,b$, the minimum of the transverse variance is
$$
X_*=-\frac{\sum_i P_i(a_i-\bar a)\cdot(b_i-\bar b)}{\sum_i P_i\lVert b_i-\bar b\rVert^2}.
$$
The fit requires nonparallel lines from one source. In glass lenses it requires direct transmission through both optical faces, in either direction. It excludes rim exits, internal returns and secondary branches. A reticle has many object points, so it has no single focus fit. The camera's **Target point blur** instead groups rays by their launch point and takes the weighted RMS radial distance from each group's own centroid. Groups with fewer than two hits are omitted.

The RMS spot radius is $\sqrt{\sum_i P_i\lVert r_i(X_*)-\bar r(X_*)\rVert^2/\sum_i P_i}$. Fitted coordinates use the traced optic pose, including any seeded errors. For a real focus, the intercept plane lies forward along every fitted ray. For a virtual focus, all require backward extrapolation. A negative local X can be a real focus for a return path. The extrapolation ignores any later optical elements. The display crosshair marks the fitted centroid. It can lie off the lens axis.

**Move detector to focus** first evaluates a candidate setup. The sensor center lies on the lens axis and the sensor axes follow the lens axes, so the transverse image coordinates are preserved. It needs a real focus, a movable individual detector, negligible limited power, a plane on the board and no pose uncertainty. A second trace must collect the full direct bundle with no other hits, and reproduce the fitted centroid and radius to 10 nm in combined numerical error. This tests geometry consistency. It does not assign nanometer accuracy to a lens or a mechanical stage.

The [numerical verification](VERIFICATION_RESULTS.md) also tests the fitted focus of **Lens Focusing** against a separate three-plane detector scan at world X = 200, 220 and 240 mm. Each plane captures all 121 rays. In free propagation the mean squared spot radius is quadratic in plane position. It is evaluated from all weighted pair separations using $\sum_{ij}P_iP_j\lVert r_i-r_j\rVert^2/(2(\sum_iP_i)^2)$. The vertex of that quadratic predicts the independent reference position, then a fresh trace at the vertex supplies the RMS reference. This checks the focus estimator against hit coordinates using the same optical model.

[Longitudinal aberration](../src/physics/quality.ts) is available for an aligned collimated bundle or sheet entering one curved mirror or a centered sequence of axisymmetric lenses. For each nonaxial outgoing ray the closest approach to the axis is $X_i=x-d_x(y d_y+z d_z)/(d_y^2+d_z^2)$. The graph shows $X_i-X_p$ versus entrance radius. For glass the path must cross the front and then the back, without a secondary branch. Wavelength sweeps compute a new trace and paraxial prediction for every sample. The graph covers longitudinal spherical aberration and axial chromatic shifts. It does not measure coma, distortion or a general polychromatic point spread function.

### Air-spaced achromat

For a centered train the separate first-order reference propagates a ray of unit relative height $y$ and reduced angle $u=n\theta$ from an object at infinity. Translation by $t$ adds $tu/n$ to $y$. A refracting surface changes $u$ by $-(n_2-n_1)y/R$. An ideal thin lens changes $u$ by $-y/f$. With the last surface in air, $X_p=t_{\rm last}/2-y/u$ relative to the last center. The calculation rejects an afocal train, overlaps along the axis, decentering and incompatible axes. Paths used for the aberration diagram must have traversed every lens in order. See [RP Photonics Encyclopedia, ABCD Matrix, Dr. Rüdiger Paschotta](https://www.rp-photonics.com/abcd_matrix.html) and [RIT, ray matrices](https://www.cis.rit.edu/class/simg712-01/notes/10-Ray_Model.pdf#page=62).

The **Achromatic Doublet** is a teaching design. The N-BK7 element has radii +120 and −120 mm and thickness 16 mm. The N-SF11 element has radii −319.33 and +319.33 mm and thickness 8 mm. The 28 mm center spacing leaves 16 mm of air. The negative radius magnitude was chosen by bisecting the paraxial F–C focus difference between 250 and 400 mm and rounding to 0.01 mm. The design target is agreement within 1 µm between the 486.13 and 656.27 nm paraxial foci. The 2 mm beam test traces the four refracting faces independently. Larger beams shift best focus. The residual at other wavelengths is visible in the sweep. See [Edmund Optics, achromatic doublets](https://www.edmundoptics.com/knowledge-center/application-notes/optics/why-use-an-achromatic-lens/) for the general correction principle. These dimensions describe the example designed here.

## Scalar diffraction at the detector

The [detector-plane solver](../src/physics/waves.ts) requires one direct centered laser ray, a mask and free propagation to one rectangular detector perpendicular to that ray. The mask center tolerance is 1 µm, alignment uses $|\hat n\cdot d|\ge1-10^{-8}$, and long slits require parallel transverse U axes. The single incident ray specifies wavelength, direction and center for an assumed uniformly illuminated aperture. Aperture drawings enlarge small features. Changing the drawing style cannot alter the computed field.

An isolated source, mask and aligned screen can also be evaluated with the optical axis outside the detector. The field shifts by the projected axis intercept on the infinite detector plane, and the numeric grid samples only the active rectangle. **Detector center intensity** samples the field at $U=V=0$ on that moving detector. **On-axis intensity** follows the axial intercept and requires that it lie on the detector. Both are relative point measurements.

### Far field

Let $L$ be the mask-to-detector distance, $u$ the displacement in U from the axial intercept, $\sin\theta=u/\sqrt{u^2+L^2}$ and $\operatorname{sinc}(x)=\sin(x)/x$ with limit one. For $N$ identical long slits of width $a$ and center spacing $d$,
$$
\alpha=\pi a\sin\theta/\lambda,\quad \beta=\pi d\sin\theta/\lambda,\qquad
I/I_0=\operatorname{sinc}^2(\alpha)\left[\frac{\sin(N\beta)}{N\sin\beta}\right]^2 .
$$
The array factor uses $\beta$ reduced modulo $\pi$, then a ratio of sinc functions to avoid $0/0$ at order centers. The profile is invariant in the slit direction. A single slit gives a first minimum at $a\sin\theta=\lambda$. Two slits or a grating have principal interference orders at $d\sin\theta=m\lambda$. Their actual maxima can shift under the finite-width envelope. The predicted first-order offset may be outside the active detector or land at a missing order. The small-angle spacing $\lambda L/d$ is a reference. See [OpenStax, single-slit intensity](https://openstax.org/books/university-physics-volume-3/pages/4-2-intensity-in-single-slit-diffraction) and [diffraction equations](https://openstax.org/books/university-physics-volume-3/pages/4-key-equations).

For a circular opening of diameter $D$, use radial displacement in place of $u$, $q=\pi D\sin\theta/\lambda$ and $I/I_0=[2J_1(q)/q]^2$. The central limit is one. The first dark radius approaches $1.21966989\,\lambda L/D$ at small angles. $J_1$ uses a power series below argument 14 and a 12-term large-argument expansion above it. See [OpenStax, circular diffraction](https://openstax.org/books/university-physics-volume-3/pages/4-5-circular-apertures-and-resolution), [NIST DLMF §10.2](https://dlmf.nist.gov/10.2) and [§10.17](https://dlmf.nist.gov/10.17).

For the full illuminated half-span $b$ the application warns when the Fresnel number $b^2/(\lambda L)>0.1$. This is a conservative practical flag. It is not an error bound. The scalar angular models omit polarization, obliquity factors, finite slit length and detector angular response. Keep to small observation angles, especially for sub-wavelength-scale features.

### Ideal circular-pupil transfer

For a qualified circular Fraunhofer field with Fresnel number at most 0.1, the **Ideal MTF** tab treats the Airy intensity as the paraxial point response of a diffraction-limited, incoherent imaging reference. The normalized autocorrelation of a uniform circular pupil at $u=|\nu|/\nu_c$ is
$$
\nu_c=D/(\lambda L),\qquad
\operatorname{OTF}(\nu)=\operatorname{MTF}(\nu)=\frac2\pi[\arccos u-u\sqrt{1-u^2}]\quad(0\le u<1).
$$
The response is zero at and beyond cutoff. It is real and nonnegative in this case. MTF50 uses 48 bisections. The graph uses cycles per mm and excludes aberrations, field dependence, pixel integration, finite crop and noise. It is an analytical ideal reference for these dimensions. It cannot infer an arbitrary camera's measured MTF from a sparse spot diagram. See [SFU, modulation transfer and optical cutoff](https://www.sfu.ca/~gchapman/e894/e894l18n.pdf#page=10) and [Optikos, measuring MTF](https://www.optikos.com/blog/how-to-measure-mtf/).

### Near field

The **Fresnel slit** implements the paraxial integral for a single uniformly illuminated long slit. With $F(t)=\int_0^t\exp(i\pi v^2/2)\,dv=C(t)+i S(t)$ and $t_\pm=\sqrt{2/(\lambda L)}(u\pm a/2)$, the predicted intensity relative to the unobstructed plane wave is $\tfrac12|F(t_+)-F(t_-)|^2$. It can exceed one through constructive interference. For $|t|\le5$ composite Simpson quadrature uses $2\lceil16+6t^2\rceil$ intervals. For larger arguments the oscillatory tail uses eight correction terms in each auxiliary function. See [Konijnenberg, Adam and Urbach, Fresnel and Fraunhofer approximations](https://phys.libretexts.org/Bookshelves/Optics/BSc_Optics_%28Konijnenberg_Adam_and_Urbach%29/06%3A_Scalar_diffraction_optics/6.07%3A_Fresnel_and_Fraunhofer_Approximations), [NIST DLMF §7.2](https://dlmf.nist.gov/7.2) and [§7.12](https://dlmf.nist.gov/7.12).

Profiles adapt to the estimated transverse feature size and span 1,121 to 8,193 samples when settled. The solver warns when the step exceeds one third of that estimated scale. Thin fringes can still alias, especially away from the axis. Reduce screen width or increase the propagation length to resolve them. The reported **First minimum** or **First order** in the detector panel is the analytical angular location. Analysis sweeps look for local extrema in the sampled positive half-profile, with a three-point parabolic refinement and a relative threshold of 0.08 for bright peaks. A missing or faint first order can make peak identification ambiguous. Check the profile alongside the sweep.

## Gaussian beams

The [Gaussian solver](../src/physics/gaussian.ts) assumes a circular, paraxial, fundamental mode with a waist $w_0$ at the emitter. Radius means the $1/e^2$ intensity radius. For free propagation,
$$
z_R=\pi w_0^2/\lambda,\qquad w(z)=w_0\sqrt{1+(z/z_R)^2},\qquad
I(r)=\frac{2P}{\pi w^2}e^{-2r^2/w^2}.
$$
The far-field half divergence is $\lambda/(\pi w_0)$. The complex parameter $q=z+i z_R$ obeys $1/q=1/R-i\lambda/(\pi w^2)$. Free space adds $L$ to $q$. A centered thin lens applies $1/q'=1/q-1/f$. The real and imaginary parts of the propagated parameter give the new waist location and Rayleigh length. See R. Paschotta, RP Photonics Encyclopedia, [Gaussian beams](https://www.rp-photonics.com/gaussian_beams.html) and [ABCD matrices](https://www.rp-photonics.com/abcd_matrix.html).

A qualified path needs a normal detector. Centered ideal lenses require a center error below 0.1 µm and clear radius at least $3w$. The divergence limit is 0.1 rad. A flat mirror folds the propagation frame without changing $q$. Normal, spatially uniform polarizers, ideal retarders and band-pass filters affect ray power and polarization without changing $q$. For incidence cosine $c$ the conservative clearance condition on a circular element is $\mathrm{offset}+3w/|c|\le A$, where $A$ is the clear radius. The solver checks for clipping by an intervening iris or the modeled planar stops near the beam. It does not test every arbitrary off-axis obstacle for contact with the Gaussian tails. The chief ray carries the axis. A successful field calculation replaces its power by the integrated captured fraction. The uncaptured portion goes to the escaped budget. An isolated Gaussian and a single parallel sensor can also measure the tails when the axis passes outside the sensor. In that case the geometric ray log still shows the true miss. More complicated paths require a chief-ray hit. The model omits aberrations, clipping diffraction, astigmatism, higher modes and nonideal beam quality.

In one transverse coordinate the collected fraction between limits relative to the beam center is
$$
p(a,b)=\tfrac12[\operatorname{erf}(\sqrt 2 b/w)-\operatorname{erf}(\sqrt 2 a/w)].
$$
A rectangle uses the product over U and V. A centered disk of radius $A$ gives $1-\exp(-2A^2/w^2)$. For an offset disk the solver integrates the radial Gaussian along each angular chord, then uses adaptive Simpson quadrature in angle. The per-interval refinement target is $10^{-12}$ in the integral difference, with a depth cap of 20. A transformed variable removes the exterior tangent singularity. At more than $5w$ outside or inside the nearest edge, the bounded tail is below $e^{-50}$. The [beam tests](../tests/gaussian.test.ts) include independent numerical integration over displaced sensors.


## Polarization and coherent returns

[Polarization](../src/physics/polarization.ts) uses a complex unit electric vector transverse to the ray. A laser starts linearly polarized at the chosen angle from local +Y toward +Z. A missing Jones state means unpolarized. The analyzer axis is projected onto the plane transverse to the direction and normalized. A polarizer with real unit axis $a$ passes $P|a\cdot E|^2$, then prepares a linear state along $a$. The first ideal polarizer transmits half the unpolarized power. Two linear directions differing by $\theta$ give $P/P_0=\cos^2\theta$. An ideal retarder advances the orthogonal component by $\pi/2$ or $\pi$ relative to its fast axis, with unit power transmission. At direction changes the state follows the shortest rotation, with the original transverse basis retained at exact reversal. This simplified treatment omits birefringent walk-off, Fresnel phase, wavelength-dependent retardance, depolarization and partial polarization. See [OpenStax, polarization](https://openstax.org/books/university-physics-volume-3/pages/1-7-polarization) and [Konijnenberg, Adam and Urbach, manipulating polarization](https://phys.libretexts.org/Bookshelves/Optics/BSc_Optics_%28Konijnenberg_Adam_and_Urbach%29/04%3A_Polarization/4.03%3A_Creating_and_Manipulating_Polarisation_States).

The **Coherent Michelson returns** option handles one monochromatic laser going directly to a lossless splitter, then one mirror per arm and a return to the same splitter. For matched returns with incident powers $P_r,P_t$ from the originally reflected and transmitted arms, amplitude factors $r=i\sqrt{R}$, $t=\sqrt{T}$ and optical path difference $\Delta$, the two output powers are
$$
P_+=TP_r+RP_t+2\sqrt{RT P_r P_t}\cos(2\pi\Delta/\lambda),\qquad
P_-=P_r+P_t-P_+ .
$$
This convention gives a bright measured port for equal ideal arms. A displacement $x$ along one mirror normal at normal incidence changes the round trip by $2x$, giving $P_+/P_0=4RT\cos^2(2\pi x/\lambda)$ for equal initial paths and perfect mirrors. Unequal reflectances reduce contrast. Matching requires positions within $10^{-7}$ m and the reflected and transmitted output unit vectors within $10^{-7}$ in norm. Unpaired paths propagate independently. Mismatched returns add incoherently. The approximation assumes perfect temporal coherence and scalar mode overlap. Continuous visibility variation with misalignment, spatial fringes and general interferometer graphs are outside its scope. See [OpenStax, Michelson interferometer](https://openstax.org/books/university-physics-volume-3/pages/3-5-the-michelson-interferometer).

## What the instruments measure

* A screen or sensor absorbs rays on the finite active area. Photodiodes and power meters integrate over a disk. The geometric detector model has uniform, wavelength-independent responsivity. It does not convert light to electrical current.
* Geometric detector statistics use incident powers as weights. Centroids are weighted means, beam widths are $4\sqrt{\operatorname{Var}(U)}$ and $4\sqrt{\operatorname{Var}(V)}$, and full span is $\max U-\min U$. The reported azimuth is the angle of the power-weighted mean direction in world XY. Elevation is the angle above the board. Angular span is twice the maximum deviation from the mean direction. For a mean vector with length at most $10^{-12}$ after division by total power, all three are undefined. A horizontal projection that small suppresses azimuth alone, as in the 90° vertical fold. For a nonsymmetric sample it need not equal the largest pairwise angle.
* A ray-log row describes the arriving segment at an intersection. Segment power includes propagation loss before that interaction. Angles are relative to the local surface normal. For a splitter the main outgoing angle describes the through port when present. Export the zero-based segment IDs and parent indices to reconstruct a branch. A null parent marks emission. Coherently combined outputs show one returning arm in this tree and use both arms in the power calculation. The finite endpoint drawn for an escaped ray is a tracing limit.
* The spot diagram uses equal U and V scales. The optional fit includes all hits in a window of at least 50 µm per side, limited by the detector bounds. Dot size is graphical. The geometric profile sums power in 100 columns. Heatmaps normally use 160 columns and 16 to 512 rows according to aspect ratio. Irradiance in a rectangular bin is $\sum_i P_i/(\Delta U\Delta V)$. Disk edge bins still divide by the entire rectangular cell. Rectangular Gaussian bins use their integrated fraction. Scalar diffraction and circular-detector Gaussian maps give pointwise relative intensity. Heatmap colors and the screen texture are contrast enhanced. Use the exported numeric values for integration.
* The spectral detector accumulates power in equal-wavelength samples at $10^{-6}$ nm grouping resolution. A digital sample's width, the emitter's sampling interval and the resolving power of a physical spectrometer are different quantities. No automatic spectral line-spread function is assumed.
* [Sweep calculations](../src/lab/sweep.ts) start from an immutable setup and retrace each value, with up to 2,001 trials per run. The interval is positive and the endpoints determine direction. A final incomplete interval is omitted. Unavailable measurements are missing values. A true missed geometric detector has zero incident power. On-axis intensity samples the analytic field at its axis when that point lies on the sensor. Sampled extrema and threshold widths are withheld if the profile has fewer than three samples per characteristic feature. Geometrical centroids and path length are undefined without hits. Reference curves use closed-form values only in selected configurations. A constant-index trial replaces the swept optic's dispersion with that scalar index and retains the original user absorption coefficient.

## Optional imperfections

[The realism settings](../src/physics/realism.ts) describe a repeatable hypothetical experiment. Each component has a deterministic pseudorandom substream derived from its saved identifier and the project seed. A Box–Muller transformation supplies independent standard normal samples. XYZ translations and Euler angles receive additive perturbations. Each finite radius is multiplied by $1+\sigma_R Z$ with $Z$ standard normal. If perturbed geometry is invalid the component retains its nominal optical parameters and the sampled pose. Extra mirror loss multiplies nominal reflectivity by $1-\ell$. Additional bulk attenuation in non-air solids adds to the custom intensity coefficient.

Readout samples have a separate substream for each detector and zero-based trial. With background $B$, RMS read noise $\sigma$, full scale $F$ and $b$ bits,
$$
h=F/(2^b-1),\qquad P_{\rm indicated}=h\,\mathrm{round}(\mathrm{clip}(P+B+\sigma Z,0,F)/h).
$$
Only the indicated meter value includes electronics. The beam, raw hit data, power fraction, optical budget and irradiance use optical power. A new readout sample draws fresh noise for the same hardware. A new seed changes both. The configuration is saved with the setup, including a chosen trial index. Tight wave alignment conditions can be broken by the tolerance settings. For a detector-only noise study set the position, angle and radius uncertainties to zero. Noise is additive and independent. Shot noise, dark current statistics, integration time and pixel-to-pixel nonuniformity are unmodeled.

## Numerical acceptance and reproducibility

Run the following commands from the project directory with dependencies installed.

```sh
npm test
npm run validate
```

The first runs the independent TypeScript tests in Node without a browser or graphics context. The second evaluates deterministic [comparison cases](../tools/validate.ts), writes the [comparison table](VERIFICATION_RESULTS.md) and [full precision data](verification.json), and fails on an out-of-tolerance result. All bounds are **absolute**, in the reported units. They were chosen separately for closed-form identities, rounded catalog data, small-angle approximations and sampled fields. Extra digits in the report show numerical residuals. They do not imply matching laboratory precision.

| Numerical control | Choice | Interpretation |
| --- | --- | --- |
| Forward hit | $t>10^{-8}$ m | Excludes the surface just hit. No artificial extra length is added to OPL. |
| Near-parallel plane | $|d\cdot n|<10^{-12}$ | Ignore that plane intersection. For a convex body, reject an outside parallel ray. |
| Quadratic degeneracy | $a<10^{-24}$ | Skip an effectively axial cylindrical side intersection. |
| Optical budget, default | 20 levels, 32 secondary branches per initial ray, 12,000 segments overall, $10^{-10}$ W cutoff | Adjustable in settings. Truncations above $10^{-6}$ of emitted power raise a notice. |
| Per-segment escape bound | $2\sqrt{W^2+D^2}+1$ metres with board dimensions in metres | Bounds the far endpoint for an open path. |
| Dragging preview | At most 0.4× source sampling and 3,500 segments, 361–881 field samples | Final values recalculate after release. Laser and three-line sources retain their defined samples. |
| Wide or dense benches | Surface index from 10 optical surfaces | [Fixed-seed accelerated versus exhaustive checks](../tests/spatial.test.ts) compare first hits, distances, faces and interior queries. |

The tests include known mirror and glass paths, incidence close to grazing, a slab with multiple reflected paths, a lifted two-mirror path, finite apertures, lens and mirror imaging, telescope signs, a target camera, calculated diffraction extrema, coherent power redistribution, polarization, Gaussian integration, serialization and guide recovery. The comparison report gives the maximum power-balance residual over nominal and deliberately limited traces of every guide, and the maximum change in detected power when setups are serialized and restored. A screen grab is useful for inspection but is never the reference for a numerical test.

### Limits on use

There is no error estimate for an arbitrary user arrangement. Use the ray log to inspect interactions, watch warnings, compare several densities and inspect the limited and omitted power. In particular, a visually smooth beam can contain very few samples. Avoid interpreting a single ray's apparent diameter, a false-color image or an extrapolated visible-band material as a calibrated measurement. Real systems require measured source spectra, coating data, alignment, environmental corrections, detector calibration and independent validation against the relevant physical apparatus.

