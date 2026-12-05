# Property Launch: The Orrin

A launch site for an off-plan apartment tower. Visitors follow the building from the quay to the roof, then pick a floor on the tower itself, see which homes are available, reserved or sold, and send a viewing request for one specific home.

The Orrin and Port Selwyn are fictional. Every home, price and availability status is sample data generated in `lib/tower.ts`.

Designed and built by [KreatifyLabs](https://www.kreatifylabs.com).

## The buyer problem

Who buys this: the sales and marketing lead at a residential developer selling homes before the building exists.

The job: turn interest into enquiries that name a home. A brochure site with a PDF price list produces "please send information" emails. The sales team then spends its first call working out which floor, which size and whether that home is still free.

The one interaction that sells it: the tower is the control. Drag up the elevation, the floor plan redraws with live availability, and the enquiry form already knows which home you mean.

## Features

- One continuous camera move: a real-time 3D tower (three.js through React Three Fiber) sits behind the whole page. Native scroll drives the camera from the water to the roof garden while the light goes from morning to dusk and the windows come on.
- Open any floor: pick a floor and the storeys above lift away. The homes on that floor appear as blocks coloured by availability. Click a home in the building or in the list.
- Lift indicator: a floor readout follows the scroll and the picker, so you always know where you are in the building.
- Filters for bedrooms and "available only" update the tower slider, the 3D floor and the list together.
- Three availability states shown by colour, shape and word: available, reserved, sold.
- Enquiry flow validated in the browser and on the server, returning a reference from `POST /api/enquiries`. Reserved homes become a waiting list request. Sold homes point to the nearest available home of the same size.
- Linkable state: `/?floor=23&home=2302&beds=2`.
- Scroll is never taken over. Reduced motion, data saver and browsers without WebGL 2 get a drawn poster and a 2D floor plan with the same content and flow. Every section is in the DOM and readable with JavaScript off.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4
- three.js, React Three Fiber and drei for the scene, loaded after the page is usable
- Blender (Python module `bpy`) to model the facade, podium, roof garden and harbour: `tools/build_models.py` writes the GLB files in `public/models`
- GSAP SplitText (through the React Bits `SplitText` component) for heading reveals, Lenis for smooth scrolling on mouse and trackpad
- Zod for the enquiry schema shared by the form and the route handler

## Run it

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
```

Production build and checks:

```bash
npm run lint
npm run build
npm start
```

No environment variables are needed.

## Project map

| Path | Purpose |
| --- | --- |
| `app/page.tsx` | Page sections: hero, story, picker, specification, nearby, footer |
| `app/api/enquiries/route.ts` | Enquiry endpoint: validates, checks the home exists and is not sold, returns a reference |
| `lib/tower.ts` | Building model: floors, unit types, plan rectangles, sample availability and prices |
| `lib/enquiry.ts` | Zod schema and response types shared by client and server |
| `lib/useUrlState.ts` | Picker state stored in the query string |
| `components/Residences.tsx` | The picker: filters, elevation, plan, list, detail |
| `components/Elevation.tsx` | Tower elevation slider |
| `components/FloorPlan.tsx` | Floor plate drawn from unit rectangles |
| `components/EnquiryDialog.tsx` | Viewing and waiting list form |
| `components/scene/TowerScene.tsx` | The WebGL scene: sky, light, tower, lifting floors, camera |
| `components/scene/SceneHost.tsx` | Decides whether the scene runs and loads it after first paint |
| `components/Director.tsx` | Turns scroll into camera progress, interface tone and the lift readout |
| `components/Story.tsx` | Story text that rides over the camera move |
| `components/TowerArt.tsx` | Drawn poster used before and instead of the scene |
| `tools/build_models.py` | Blender script that generates the GLB models |

## Measured results

Measured on 5 December 2026 on the production build in headless Chromium **without a GPU** (WebGL ran on the CPU through SwiftShader). That makes the performance score a worst case, not a picture of a phone or laptop with a graphics chip. It still needs measuring on real devices.

| Preset | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile, software rendering | 54 | 97 | 100 | 100 | 3.4 s | 0 |
| Desktop, software rendering | 61 | 97 | 100 | 100 | 1.4 s | 0 |

The three accessibility points are contrast findings the audit computes against the page colour behind the transparent sections, not the scene that is actually behind the text. Two real contrast faults found in the same pass were fixed.

Checked with Playwright at 390 px and 1440 px: the full flow (filter, move floors by keyboard, step button and click, select a home, fail validation, submit, receive a reference, reopen from a deep link, sold-home redirect) passes with no console errors. Clicking a home in the 3D scene selects it (tested at 1440 px). No horizontal scroll at 360, 375, 768, 1024, 1280 or 1920 px. Not tested: Safari, Firefox, real phones, frame rate on real GPUs.

## Screenshots

| Desktop | Mobile |
| --- | --- |
| ![Hero at 1440 px](docs/screenshots/desktop-hero.png) | ![Hero at 390 px](docs/screenshots/mobile-hero.png) |
| ![Floor picker at 1440 px](docs/screenshots/desktop-picker.png) | ![Floor picker at 390 px](docs/screenshots/mobile-picker.png) |
| ![Roof garden at dusk](docs/screenshots/desktop-story.png) | |

## Assets and licences

- 3D models: built for this project by `tools/build_models.py` with Blender. No downloaded models, textures or HDR images.
- Interior and roof garden pictures (`public/images`): generated for this project with Google Gemini image generation on 5 December 2026. They are visualisations of a fictional building, labelled as such in the site footer.
- Poster, floor plan, map and icon: drawn in SVG in this repository. No photographs.
- three.js, React Three Fiber and drei: MIT. Blender is GPL, which covers the program and not the files it exports.
- Fonts: Bricolage Grotesque and Newsreader, both under the SIL Open Font License 1.1, self-hosted through the `@fontsource-variable` packages.
- `components/SplitText.tsx`: adapted from React Bits (reactbits.dev), which is published under MIT with the Commons Clause. One change from upstream is noted at the top of the file.
- GSAP: free under the standard GSAP licence, including its plugins. Lenis: MIT. Zod: MIT. Next.js, React and Tailwind CSS: MIT.
- Code in this repository: MIT, see `LICENSE`.
