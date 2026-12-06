import { TOWER } from "@/lib/tower";

/**
 * The opening curtain: wordmark, a rule that draws, then it lifts off the film.
 * It is plain CSS, so it costs no script time and never blocks input. A small script in the document head
 * turns it off after the first view of a session; reduced motion never sees it.
 */
export default function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <p className="intro-mark">{TOWER.name}</p>
      <span className="intro-rule" />
      <p className="intro-place ui">{TOWER.place}</p>
    </div>
  );
}
