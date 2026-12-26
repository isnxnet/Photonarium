# Photonarium laboratory manual

Build an experiment on the breadboard, follow a ray through its optical surfaces, and compare the instrument reading with a prediction. All calculations and rendering run on your device. The lab works offline. Only the optional external references in the science chapters require an internet connection.

## First light

Open **Photonarium.html** in a modern desktop browser with hardware acceleration and WebGL 2 enabled. A new workspace opens on a white-light prism experiment. On later visits Photonarium attempts to restore your last setup. To return to the starting example, choose **Experiments → Prism Dispersion**.

1. **Follow a wavelength.** Move over the spectrum at the foot of the viewport. One ray lights up across the whole path. Click to hold it. The readout shows wavelength, the screen coordinate U, and cumulative optical path length (OPL). Press Escape to release it.
2. **Change the glass.** With the triangular prism selected, switch from N-SF11 to N-BK7. Watch the fan of colors change direction. If some light misses the detector, move the screen or undo the change.
3. **Inspect the path.** Restore the original glass. Open **Display options → Surfaces and angles** and choose **Ray log**. Follow a row to see the ray at an interface. The first two intersections are refractions and the third is a detection.
4. **Audit the power.** In **Lab settings → Power budget**, compare emitted and detected power. The default source launches 5 mW in 161 wavelength samples and the original screen receives about 3.34 mW. Enable secondary Fresnel reflections to see where the omitted power goes.

The visible shafts, spill light and wavefront guides make the computation easier to follow. Clear air usually needs scattering to make a beam visible from the side. Read the instruments to quantify an effect.

## Build a bench

**Photonarium menu → New bench** creates an empty setup. Start with a laser, then click **Projection screen** in the component library. Photonarium can place a new part on the first incoming beam and orient its axis. Click **Biconvex lens** to insert it between the source and screen. Replace the laser with a collimated bundle when you want to locate a focus from several rays.

* Drag from **Components** to place a part at a chosen position. A translucent preview shows its snapped coordinates. Press Escape before releasing to cancel. Use **Scene** to select hardware hidden behind another part or toggle an element without deleting it. Search with a slash.
* Drag a selected part in the horizontal plane. Use the move gizmo or the Z position input for height. In front and side orthographic views, dragging directly changes height while preserving the hidden coordinate. The three rotation fields specify roll about X, pitch about Y and yaw about Z. Positive pitch turns the local X axis downward.
* Hold Alt for fine adjustments. A standard board drag follows the chosen snap interval. Fine translation uses 0.1 mm increments. Typed values give direct control. Use **Lab settings** for dimensions, hole pitch, snap interval and rail location.
* Shift-click several parts and choose **Group selection**. Move and rotate the selected hardware as an assembly. Click an individual name in the selection list to edit only that member. Lock a transform from its component actions menu to protect its position.
* **Align optical centers** projects the selected centers onto the selected source axis, or the first selected part's local X axis. The action preserves orientations. With one selected part, **Align to source** uses the first source on the bench.
* Click the component name to rename it. A material's **+** button creates a custom constant-index medium with an intensity attenuation coefficient. Save the setup to retain its material definitions.
* Turn on **High-visibility engineering light**, coordinate axes or labels in settings. The eye menu controls luminous beams, individual rays, envelopes and hidden paths. Use **Performance** quality on slower graphics hardware.

### Keyboard and mouse

| Action | Input |
| --- | --- |
| Orbit, pan, zoom | Drag empty space, right-drag, wheel |
| Select, move, rotate, pan tools | V, G, R, H |
| Distance and angle tools | M for two points, A for three points. The middle point is the vertex. Click a component for its center or empty board for a point on Z = 0. |
| Toggle snapping or labels | S or L |
| Nudge in X and Y, raise or lower in Z | Arrows, Page Up or Page Down. Hold Shift for 10 mm or Alt for 0.1 mm. |
| Front, side, top | 1, 3, 7 |
| Focus selection, reset camera | F, Home |
| Projection and bookmarks | Camera menu → Perspective, Orthographic or Save view. Up to eight views travel with a setup. |
| Multi-select, select all | Shift-click, Ctrl+A |
| Duplicate, group or ungroup, delete | Ctrl+D, Ctrl+G, Delete |
| Undo, redo | Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y |
| Save, open local copies | Ctrl+S, Ctrl+O |
| Pause or resume, exit a tool, help | Space, Escape, ? |

On a Mac, Command can replace Ctrl for application shortcuts. You can dismiss a panel by its header button or drag the top edge of the measurement panel to resize it. The undo history keeps the latest 80 edits for the current session.

## Read the detectors

In **Sandbox**, select a detector or use the detector list above the chart. Click a tab to switch views. **Analysis → Detector** provides more space without changing the setup. The available plots depend on the physical path and model.

* **Spectrum** groups detected power by sampled wavelength. Hover or focus the chart and press the arrow keys. If one ray corresponds to each wavelength, Enter or a click pins its path.
* **Beam profile** sums power in strips along U. **Spot diagram** plots individual hits without smoothing. Use **Fit spots** to frame all hits, or **Full detector** to see the active area. The zoom keeps equal physical scale on the two axes and preserves the actual U and V coordinates. Hover near a spot or use the arrows to inspect coordinates and power. Pin a hit to follow the ray back to its source.
* **Heatmap** shows a linear grid through a square-root color scale. Hover a cell to see its value and center coordinates. With the chart focused, Home finds the brightest cell, arrows move by one cell and Shift moves by ten. A grid value may be in W/m² or relative units.
* **Relative intensity** is a transverse cut through a computed field. The Gaussian power meter integrates its active area separately. A slit pattern alone provides no absolute wattage.
* **Ray log** lists physical intersections, their coordinates, incidence and exit angles, wavelength, power and OPL. Longer paths can contain reflected branches. Download JSON for parent segment indices and vector components.
* **Aberration** relates axial focus shift to the entrance radius. Hover a sample to reveal its actual ray. **Ideal MTF** gives the theoretical contrast transfer of a suitable circular pupil.

A live reading can change while an optic is dragged because the preview uses lower sampling density. Release the pointer for the final calculation. A warning badge opens the settings and power budget. A gap in a sweep means the requested reading could not be calculated. For example, two parallel rays cannot define a finite focus.

## Locate a real image

1. Open **Experiments → Lens Focusing**. Select the biconvex lens and switch on **Display options → Surfaces and angles**. The green marker shows the fitted focus. The lens center is at X = −52 mm. The inspector reports the focus 278.22 mm along the lens axis, so the best detector position is about 226.22 mm in world X.
2. Use **Move detector to focus** in the lens inspector. The profiler moves onto the lens axis and faces along that axis. Check the fitted spot diagram. Spherical aberration leaves a small but measurable spread, with an RMS radius of about 0.188 mm. Undo restores the original plane. Try increasing the incident bundle diameter and repeat.
3. In **Convex Lens Imaging**, move the source closer to the lens and compare the new best focus with the predicted image. Try **Diverging Lens** to see a virtual focus. The violet marker appears where backward extensions converge. A detector cannot collect light there from those outgoing rays.

The placement tool requires a real focus and an enabled, unlocked, ungrouped detector. It checks the proposed bench by tracing the rays again. A clipped or obstructed bundle, a plane outside the board or position and tilt uncertainty can prevent automatic placement. You can always explore those cases by moving the detector manually.

## Run and compare sweeps

Choose **Experiments → Malus’s Law**. The meter starts near 2.5 mW for a 5 mW laser and a 45° analyzer. Switch to **Analysis**. Each guide suggests a sweep. You can change the component, parameter, endpoints, positive interval, measurement and detector.

1. **Run sweep**. The default polarizer sweep samples 0° to 180° every 2°. Compare the orange measurement with the dashed prediction. At 90° an ideal crossed analyzer extinguishes the light.
2. **Pin to compare** keeps this result. Return to **Sandbox**, select the laser, halve its optical power, then rerun the same sweep. The original curve appears in blue. Compare like units and the same coordinate reference.
3. Choose **On bench** on a result row to inspect that exact trial. Undo returns to the previous setup. Each run uses a snapshot, so later edits leave the saved results unchanged.
4. **Export sweep** saves data as CSV or JSON, or a labeled graph as PNG. JSON includes the setup for the run and any compatible pinned comparison. Pinned results are temporary. Export them before reloading the page.

The worker accepts up to 2,001 samples. Large runs can be canceled. The **Detector power** metric reports the incident optical power. **Meter reading** includes the optional sensor response. **Output azimuth** measures direction in the board plane and **Output elevation** measures the angle above it. The reset button beside the sweep heading restores the suggested sweep.

### Scan a diffraction pattern

Open **Young’s Double Slit**. Select the projection screen and set its active width to 6 mm. In Analysis choose that screen as the sweep component, **Y position** as the parameter, −15 to 15 mm in 0.1 mm intervals, and **Detector center intensity** as the measurement.

The resulting curve scans a fixed point on the moving screen across the fringes. The axis can miss the narrow screen while fringes remain visible. The initial center-to-center slit spacing is 80 µm. Halve it and repeat the scan. The principal maxima should move about twice as far apart. A finite-width slit envelope changes the precise peak locations.

### Correct two colors

Open **Achromatic Doublet**. The actual beam traverses four refracting surfaces. Run the suggested wavelength sweep. Compare the broad curve with the much smaller red-to-blue focus difference. Increase the collimated bundle diameter from 12 to 24 mm and repeat. The first-order prediction is unchanged, while the best focus from the full ray set moves toward the lens.

In **Scene**, disable the flint element to observe the much larger wavelength dependence of a single crown lens. The focus reference becomes the center of the last active lens. Compare the change over wavelength within each curve when the reference plane changes.

### Resolve a mirror displacement

Open **Michelson Interferometer**. For a 632.8 nm laser, advance the translation mirror by 158.2 nm. This changes the round-trip path by half a wavelength and darkens the measured port. Another 158.2 nm restores a bright return. Compare with **Coherent Michelson returns** switched off to see the power-only limit.

### Separate sensor noise from alignment

Open **Photodiode Response**. Enable **Imperfections and sensor noise**. For a sensor-only comparison, zero the mechanical tolerances and extra losses. Set the read noise, background, full scale and ADC bits. Change **Readout sample** to vary the electronics with fixed hardware. **Resample tolerances** advances the seed and draws new manufacturing and positioning errors too. Save the seed and readout sample for a repeatable trial.

## Keep and share work

**Save** makes a named copy in the current browser. Edits also update a separate recovery copy. Browser profiles, different local ports, private windows and file locations can have separate storage. Storage can be blocked or cleared.

* **Export → Setup JSON** is the portable setup. Use **Photonarium menu → Import JSON** to restore it. The file includes components, groups, materials, settings, seed, detector selection, sweep configuration, sample number and camera bookmarks.
* **Export → Measurements** saves the selected dataset as CSV or JSON. JSON includes setup metadata, warnings and the optical budget. Most plots can also be exported as PNG. The CSV headings identify units.
* **Export → Viewport PNG** captures the 3D rendering. Use a graph or data export to preserve the readings.
* For reproducible comparisons, keep the setup and the exported results together. A saved setup contains the sweep configuration. It can regenerate results, and it does not store the session's undo stack.

### When a reading looks wrong

* **Zero power.** Check the source switch, active detector, elevation and local +X direction. Inspect the last geometric interaction. A ray outside a finite optical aperture can pass beside a component.
* **Missing wave plot.** Start from a wave guide. Use one centered monochromatic beam and a normal screen. Turn off positioning and tilt uncertainty for tightly aligned wave models. Leave space around a Gaussian beam.
* **Unexpectedly dim or truncated trace.** Inspect omitted and limited power. Raise the interaction limit for long paths, then check the segment and branch budgets. Use a higher sampling density for a sparsely filled pupil.
* **Sluggish navigation.** Try Performance quality, individual rays, fewer samples, or turn secondary reflections off. These last two change sampling or path coverage. Check convergence again before reporting results.
* **Empty 3D view.** Use a current desktop browser with WebGL 2 and hardware acceleration. If a managed browser blocks local workers or file storage, use the ordinary hosted build on localhost.
