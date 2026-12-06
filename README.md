# Property Launch: The Orrin

A launch site for an off-plan apartment tower. Visitors follow the building from the quay to the roof, then pick a floor on the tower itself, see which homes are available, reserved or sold, and send a viewing request for one specific home.

The Orrin and Port Selwyn are fictional. Every home, price and availability status is sample data generated in `lib/tower.ts`.

Designed and built by [KreatifyLabs](https://www.kreatifylabs.com).

## The buyer problem

Who buys this: the sales and marketing lead at a residential developer selling homes before the building exists.

The job: turn interest into enquiries that name a home. A brochure site with a PDF price list produces "please send information" emails. The sales team then spends its first call working out which floor, which size and whether that home is still free.

The one interaction that sells it: the tower is the control. Drag up the elevation, the floor plan redraws with live availability, and the enquiry form already knows which home you mean.

## Features

- Film-led story: one sticky stage of photoreal film. Native scroll scrubs each clip forwards and backwards (approach across the water, the arcade on the quay, the rise up the facade, the roof garden) and crossfades to the next, with large type over it.
- Opening sequence: a floor counter runs up the building and a curtain lifts off the film. Once per session, skippable, never under reduced motion.
- Sound: an ambient loop behind a toggle in the header, off by default.
- Open any floor: below the film the tower appears as a white architectural model. Pick a floor and the storeys above lift away, showing that floor's homes as blocks coloured by availability. Click a home in the model or in the list.
- Lift readout: a floor counter follows the scroll and the picker.
- Filters for bedrooms and "available only" update the tower slider, the model and the list together.
- Three availability states shown by colour, shape and word: available, reserved, sold.
- Enquiry flow validated in the browser and on the server, returning a reference from `POST /api/enquiries`. Reserved homes become a waiting list request. Sold homes point to the nearest available home of the same size.
- Linkable state: `/?floor=23&home=2302&beds=2`.
- Scroll is never taken over. Reduced motion and data saver keep the film as stills. Browsers without WebGL 2 get a 2D floor plan. With JavaScript off the film stage becomes a plain page with every text block in order.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4
- Scroll-scrubbed H.264 film for the story, and three.js, React Three Fiber and drei for the model, loaded after the page is usable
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

Static build for GitHub Pages:

```bash
npm run build:pages   # writes ./out, served from /KreatifyLabs-Property-Launch
```

The static build has no server, so the enquiry form works out its reference in the browser with the same rules as `POST /api/enquiries`.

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
| `components/Director.tsx` | Turns scroll into the page stage and the lift readout |
| `components/Journey.tsx` | Film stage: scroll-scrubbed clips, crossfades and story text |
| `components/Intro.tsx` | Opening sequence (GSAP timeline) |
| `components/Sound.tsx` | Ambient sound toggle |
| `components/RevealHeading.tsx` | Section headings revealed with React Bits SplitText |
| `tools/build_models.py` | Blender script that generates the GLB models |

## Measured results

Checked on 5 December 2026 with Playwright in headless Chromium at 390 px and 1440 px: the full flow (filter, move floors by keyboard, step button and click, select a home, fail validation, submit, receive a reference, reopen from a deep link, sold-home redirect) passes with no console errors. Scrolling scrubs each film as expected. No horizontal scroll at 360, 375, 768, 1024, 1280 or 1920 px. All text is readable with JavaScript off.

Lighthouse 13 lab runs against the local production build (headless Chromium, software rendering): desktop performance 97, mobile 65 (4x CPU throttle; first paint 1.0 s, blocking time 620 ms; the largest paint is scored at 4.9 s because the opening floor counter is the largest element until the curtain lifts). Accessibility, best practices and SEO score 100 on both. The 3D model loads only once the visitor scrolls toward the picker, which is what keeps first load light. The films total about 9.6 MB at 540p for larger screens and about half that at 360p for phones, and they load one at a time as their section approaches, never on first paint. Not tested: Safari, Firefox, real phones, frame rate and seek smoothness on real devices.

## Screenshots

| Desktop | Mobile |
| --- | --- |
| ![Hero](docs/screenshots/desktop-hero.jpg) | ![Hero on a phone](docs/screenshots/mobile-hero.jpg) |
| ![Arcade film](docs/screenshots/desktop-arcade.jpg) | ![Picker on a phone](docs/screenshots/mobile-picker.jpg) |
| ![Roof garden film](docs/screenshots/desktop-garden.jpg) | |
| ![Floor picker with the white model](docs/screenshots/desktop-picker.jpg) | |
| ![Interiors](docs/screenshots/desktop-interiors.jpg) | |

## Assets and licences

- Films (`public/film`): four clips generated for this project with Google Gemini video generation on 5 December 2026, re-encoded with every frame as a keyframe so they can be scrubbed by scroll. They show a fictional building and are labelled as visualisations in the site footer.
- Interior pictures (`public/images/living.webp`, `kitchen.webp`): generated for this project with Google Gemini image generation on 5 December 2026, labelled the same way. `garden.webp` is a frame from the roof garden film.
- Ambient sound (`public/audio/ambient.m4a`): an original loop composed in code for this project. It is off until the visitor turns it on.
- 3D model parts (`public/models`): built for this project by `tools/build_models.py` with Blender. No downloaded models or textures.
- Floor plan, map and icon: drawn in SVG in this repository.
- Fonts: Bricolage Grotesque and Newsreader, both under the SIL Open Font License 1.1, self-hosted through the `@fontsource-variable` packages.
- `components/SplitText.tsx`: adapted from React Bits (reactbits.dev), MIT with the Commons Clause. Used for the section headings. One change from upstream is noted at the top of the file.
- three.js, React Three Fiber, drei, GSAP, Lenis, Zod, Next.js, React and Tailwind CSS under their own licences (MIT, and the standard GSAP licence).
- Code in this repository: MIT, see `LICENSE`.
