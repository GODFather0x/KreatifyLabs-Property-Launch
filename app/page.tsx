import SmoothScroll from "@/components/SmoothScroll";
import Director from "@/components/Director";
import SceneHost from "@/components/scene/SceneHost";
import Story from "@/components/Story";
import Residences from "@/components/Residences";
import { HarbourScene } from "@/components/TowerArt";
import { ALL_UNITS, TOWER } from "@/lib/tower";

const INCLUDED = [
  { term: "Ceilings", detail: "2.7 metres clear in every living room and bedroom." },
  { term: "Glazing", detail: "Triple glazed, with an opening panel in each room." },
  { term: "Heating and cooling", detail: "Heat pump system with a control in every room." },
  { term: "Floors", detail: "Engineered oak, with stone in kitchens and bathrooms." },
  { term: "Storage", detail: "A lockable basement store and two bike spaces per home." },
  { term: "Connection", detail: "Full fibre to each home, live on the day you move in." },
] as const;

const VIEWS = [
  { src: "/images/living.webp", alt: "Living room with a full-height window wall looking over the harbour at dusk" },
  { src: "/images/kitchen.webp", alt: "Kitchen with oak fronts, a stone worktop and a tall window over the quay" },
  { src: "/images/garden.webp", alt: "Roof garden with a timber pergola and planting above the city at blue hour" },
] as const;

const NEARBY = [
  { place: "Ferry pier", minutes: 3 },
  { place: "Market hall", minutes: 4 },
  { place: "Selwyn Central station", minutes: 6 },
  { place: "Harbour park", minutes: 9 },
] as const;

export default function Home() {
  const available = ALL_UNITS.filter((unit) => unit.status === "available").length;

  return (
    <>
      <SmoothScroll />
      <Director />
      <a href="#main" className="skip">
        Skip to content
      </a>

      {/* Drawn poster first, live scene over it once it is ready. Both are decoration: all content is in the DOM. */}
      <div className="poster" aria-hidden="true">
        <div className="poster-dusk" />
        <HarbourScene uid="poster" />
      </div>
      <SceneHost />
      <div className="sky-veil" aria-hidden="true" />

      <header className="site-header sky-zone" data-ui>
        <div className="container flex h-[var(--header-h)] items-center justify-between gap-4">
          <a href="#top" className="ui flex min-h-11 items-center text-[length:var(--text-lg)] font-bold tracking-tight text-ink">
            {TOWER.name}
          </a>
          <nav aria-label="Sections" className="ui hidden items-center gap-1 text-[length:var(--text-sm)] font-medium text-ink md:flex">
            <a href="#building" className="flex min-h-11 items-center rounded-full px-4">
              The building
            </a>
            <a href="#included" className="flex min-h-11 items-center rounded-full px-4">
              Inside each home
            </a>
            <a href="#nearby" className="flex min-h-11 items-center rounded-full px-4">
              Nearby
            </a>
          </nav>
          <a href="#homes" className="btn btn-primary !min-h-11 !py-2">
            Choose a floor
          </a>
        </div>
      </header>

      <div className="lift sky-zone" aria-hidden="true">
        <div className="lift-readout">
          <span className="ui text-[length:var(--text-xs)] font-semibold">Floor</span>
          <strong id="lift-floor">G</strong>
        </div>
        <div className="lift-track">
          <span id="lift-bar" />
        </div>
      </div>

      <main id="main" className="relative z-10">
        <section id="journey" className="sky-zone">
          <div id="top" className="container flex min-h-[100svh] flex-col justify-start pb-16 pt-[calc(var(--header-h)+9svh)] md:justify-center md:pt-[var(--header-h)]">
            <h1 className="max-w-[11ch] text-[length:var(--text-display)] leading-[0.96] tracking-[-0.03em]">
              <span className="hero-line">
                <span>Thirty floors</span>
              </span>
              <span className="hero-line">
                <span>of homes above</span>
              </span>
              <span className="hero-line">
                <span>the harbour</span>
              </span>
            </h1>
            <p className="rise mt-6 max-w-[27rem] text-[length:var(--text-lg)] leading-[1.45] text-muted">
              <span className="nums">{ALL_UNITS.length}</span> homes on the old quay in {TOWER.place}, <span className="nums">{available}</span> still
              available. Open any floor and see which.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3">
              <a href="#homes" className="btn btn-primary">
                Choose a floor
              </a>
              <a href="#building" className="btn btn-ghost">
                Ride up the building
              </a>
            </div>
          </div>
          <Story />
        </section>

        <Residences />

        <div className="bg-bg">
          <section id="included" aria-labelledby="included-title" className="defer-paint border-t border-line py-[var(--section)]">
            <div className="container mb-14 grid gap-4 sm:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,4fr)]">
              {VIEWS.map((view) => (
                // Plain img: three small local WebP files, lazy-loaded, with fixed dimensions.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={view.src}
                  src={view.src}
                  alt={view.alt}
                  width={1024}
                  height={1024}
                  loading="lazy"
                  decoding="async"
                  className="h-[18rem] w-full rounded-[var(--radius-lg)] object-cover outline outline-1 -outline-offset-1 outline-white/10 md:h-[26rem]"
                />
              ))}
            </div>
            <div className="container grid gap-10 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-16">
              <h2 id="included-title" className="text-[length:var(--text-2xl)] leading-[1.04]">
                What every home comes with
              </h2>
              <dl className="grid gap-x-10 sm:grid-cols-2">
                {INCLUDED.map((item) => (
                  <div key={item.term} className="border-t border-line py-5">
                    <dt className="ui font-semibold">{item.term}</dt>
                    <dd className="mt-1 text-muted">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section id="nearby" aria-labelledby="nearby-title" className="defer-paint border-t border-line py-[var(--section)]">
            <div className="container grid items-center gap-10 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-16">
              <svg viewBox="0 0 560 360" className="h-auto w-full rounded-[var(--radius-lg)] bg-surface" role="img" aria-labelledby="map-title">
                <title id="map-title">Sketch map of the quay showing The Orrin beside the water with four places within a nine minute walk</title>
                <path d="M0 250 C120 230 220 300 340 270 S500 230 560 262 L560 360 L0 360 Z" fill="var(--water)" />
                <g stroke="var(--border-strong)" strokeWidth="10" strokeLinecap="round" fill="none" opacity="0.5">
                  <path d="M40 40 L210 110 L300 215" />
                  <path d="M300 215 L470 150 L530 50" />
                  <path d="M210 110 L380 60" />
                  <path d="M300 215 L150 228" />
                  <path d="M300 215 L352 262" />
                </g>
                <g fill="var(--text)">
                  <circle cx="380" cy="60" r="8" />
                  <circle cx="150" cy="228" r="8" />
                  <circle cx="470" cy="150" r="8" />
                  <circle cx="352" cy="262" r="8" />
                </g>
                <rect x="284" y="180" width="32" height="50" rx="4" fill="var(--accent)" />
                <g fontFamily="var(--font-display)" fontSize="17" fill="var(--text)">
                  <text x="326" y="204" fontWeight="650">The Orrin</text>
                  <text x="396" y="54">Station</text>
                  <text x="60" y="212">Market hall</text>
                  <text x="486" y="146">Park</text>
                  <text x="368" y="290">Ferry pier</text>
                </g>
              </svg>
              <div>
                <h2 id="nearby-title" className="text-[length:var(--text-2xl)] leading-[1.04]">
                  Ten minutes on foot covers most days
                </h2>
                <ul className="mt-6">
                  {NEARBY.map((item) => (
                    <li key={item.place} className="ui flex items-baseline justify-between gap-6 border-t border-line py-4">
                      <span className="font-medium">{item.place}</span>
                      <span className="nums text-muted">{item.minutes} min walk</span>
                    </li>
                  ))}
                </ul>
                <a href="#homes" className="btn btn-primary mt-8">
                  See available homes
                </a>
              </div>
            </div>
          </section>

          <footer className="border-t border-line bg-surface py-12">
            <div className="container ui grid gap-6 text-[length:var(--text-sm)] md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <div>
                <p className="text-[length:var(--text-lg)] font-bold">{TOWER.name}</p>
                <p className="mt-2 max-w-[44rem] text-muted">
                  The Orrin and Port Selwyn are fictional. Homes, prices and availability on this site are sample data. The
                  building is modelled in code, and the three interior and garden pictures are AI-generated visualisations, not photographs.
                </p>
              </div>
              <p>
                <a href="https://www.kreatifylabs.com" className="inline-flex min-h-11 items-center underline underline-offset-4" rel="noopener">
                  Designed and built by KreatifyLabs
                </a>
              </p>
            </div>
          </footer>
        </div>
      </main>
    </>
  );
}
