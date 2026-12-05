# Case study: a launch site that sells specific homes

## Problem

Off-plan sales depend on a website doing a job that a show flat cannot do yet: letting a buyer understand a building that does not exist and decide which part of it they want. Most launch sites stop at mood. They show renders, then hand over to a PDF price list and a generic contact form. The enquiry that arrives says "interested, please call", and the sales team starts from zero.

The buyer of this site is the developer's sales and marketing lead. Their measure is not page views. It is how many enquiries arrive already attached to a home, and how little time is lost telling people that the home they liked went last week.

## Approach

Two halves, one object. The tower illustration carries the story at the top of the page and then becomes the control in the picker.

1. **Story.** A pinned scene scrubs from morning to dusk across four beats (quay, shared floors, homes, roof garden) while a marker shows which floors each beat describes. It teaches the building's layout before asking anyone to choose.
2. **Picker.** The elevation is a vertical slider. Each floor is tinted by the number of available homes that match the current filters, so "where are the free two-beds" is answered before any click. The plan and the list show the same six homes in two forms: the plan for orientation, the list for comparison and for keyboard and screen reader users.
3. **Enquiry.** The form opens from a home, so the home number, floor, size and price travel with the request. Reserved homes switch the same form to a waiting list request. Sold homes point to the nearest available home of the same size instead of ending the visit.

## Key decisions and tradeoffs

**The tower is one slider, not thirty buttons.** Thirty floor rows at any sensible tower size are about 14 px tall, far under a 44 px touch target. One large slider with arrow-key support, plus two 44 px step buttons, keeps the direct-manipulation feel without tiny targets. The cost: a tap on a phone lands within a floor or two of the intent, so the step buttons matter on touch.

**State lives in the URL.** Floor, home and filters are query parameters read through `useSyncExternalStore`. A sales agent can paste a link to home 2302 into an email. The cost: the server renders the default floor and the client corrects it after hydration when a link carries state, so there is a brief redraw on deep links. Reading `searchParams` on the server would remove that and make the page dynamic. For a launch page that should be served from a CDN, static won.

**SVG drawn in code instead of renders.** There are no renders of a fictional tower to licence, and drawing the scene in SVG kept the page light (the mobile LCP measured 0.8 s in the lab). Window grids use pattern fills rather than one element per window, which cut several hundred DOM nodes. The cost is obvious: a real launch lives on photoreal imagery, and this style would be replaced or paired with it.

**Animation code loads on first interaction.** GSAP, ScrollTrigger and SplitText are imported when the visitor first scrolls, moves a pointer or presses a key. Lighthouse mobile performance went from 84 to the low 90s with that change and the pattern fills together. The cost: the first few pixels of scroll happen before the timeline attaches. Lenis is loaded only on mouse and trackpad devices, and never under reduced motion.

**Status is never colour alone.** Available, reserved and sold each have a colour, a shape (filled, half, crossed) and a word, and sold homes are hatched on the plan.

**Native `<dialog>` for the form.** It brings focus trapping, Escape to close and focus return without a dependency. The cost is less control over exit animation, which was not worth a library.

**One validation schema.** The Zod schema in `lib/enquiry.ts` runs in the form and again in the route handler, which also checks that the home exists and is not sold. The client never decides whether an enquiry is acceptable.

## What a production version would add

- **A real inventory source.** Availability would come from the developer's CRM or sales system, with revalidation on change, rather than a generated table. Prices and statuses would be the server's, never the bundle's.
- **Durable enquiries.** The route handler keeps requests in process memory, which does not survive a restart or a serverless cold start. Production needs a database or CRM write, an idempotency key, rate limiting, spam protection and a confirmation email.
- **Holds and reservations.** A timed hold with a deposit step, so "reserved" is an action a buyer can take, not only a label.
- **Real floor plans.** Architect drawings per unit type with dimensions, downloadable as PDF, plus view photography or renders per aspect and height.
- **Analytics on the funnel that matters.** Floor viewed, home selected, form opened, form sent, by unit type, so the sales lead can see which homes attract interest and stall.
- **Sales-side tools.** An agent view to change a home's status and see enquiries by home.
- **Content and compliance.** A CMS for copy and specifications, legal disclaimers for the jurisdiction, cookie consent, and translations where the buyer base needs them.
- **Wider testing.** Safari, Firefox and real low-end phones, an automated accessibility scan in CI, and the end-to-end flow as a committed test suite.

## Second pass: from illustration to a real-time building

The first version told the story with a flat SVG drawing. It worked and scored well, and it was not in the same class as the best property sites, which are built around a real-time model of the building. The second pass rebuilt the page around one.

**What was studied.** The front-end bundle of quadplex80.com (111 West 57th) shows the pattern: a single route, one persistent three.js canvas, a GLB of the building lit by an HDR sky, text revealed with masked SplitText lines over 1.5 seconds, sound through Howler, and navigation by a virtual scroll that listens to wheel and touch and moves between scenes itself. It is beautiful, and it gives up native scroll to get there.

**What was kept from that pattern.** One persistent canvas behind the DOM, a single camera take, long expo eases, masked type.

**What was done differently, on purpose.**
- Native scroll drives everything. Nothing listens to the wheel. Keyboard, find-in-page, anchors and the browser's own scrollbar all keep working.
- The model does a job. The tower lifts open at the chosen floor and shows live availability, and the homes are clickable. The reference sells one penthouse and has nothing to pick.
- There is a floor for everyone: reduced motion, data saver and no-WebGL visitors get a designed poster and a 2D plan with the same flow.
- The model is generated by a script, so a developer's real floor plates can replace the sample ones without remodelling by hand.

**Where it still falls short of the references.** The reference uses an architect-grade model with baked textures and a photographic sky. This one is procedural geometry with flat materials and no baked lighting, sound or page transitions. Closing that gap takes art, not code: a detailed licensed or commissioned model, baked ambient occlusion, a real HDR sky, and photoreal interior images for each home type.

## Third pass: film for the story, a model for the job

The real-time tower of the second pass could not carry the beauty. Boxes with flat colours next to a photoreal clip read as a toy. So the two jobs were split.

- **Story:** scroll-scrubbed photoreal film replaces the 3D camera ride. Each clip is encoded with every frame as a keyframe, so native scroll can play it in either direction.
- **Picker:** the tower stays in real time, restyled as a white architectural model on a plinth. A model that admits it is a model looks deliberate, and the coloured homes read clearly against it.

Tradeoffs: the films cost about 6 MB against a few hundred KB for the model, so they load one at a time as they approach. The clips come from a text-only video model, so the building is consistent in character between shots, not identical. One clip drifted into a recognisable real skyline and was trimmed before that point. A production launch would replace the films with the developer's own renders or footage and keep the same mechanism.
