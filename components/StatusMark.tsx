import { STATUS_LABEL, type UnitStatus } from "@/lib/tower";

/** Status shown by shape and word as well as colour: filled dot, half dot, crossed dot. */
export default function StatusMark({ status }: { status: UnitStatus }) {
  const colour = status === "available" ? "var(--avail)" : `var(--${status})`;
  return (
    <span className="ui inline-flex items-center gap-1.5 text-[length:var(--text-sm)] font-medium" style={{ color: colour }}>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
        <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
        {status === "available" ? <circle cx="6" cy="6" r="5" fill="currentColor" /> : null}
        {status === "reserved" ? <path d="M6 1 A5 5 0 0 1 6 11 Z" fill="currentColor" /> : null}
        {status === "sold" ? <path d="M2.5 9.5 L9.5 2.5" stroke="currentColor" strokeWidth="2" /> : null}
      </svg>
      {STATUS_LABEL[status]}
    </span>
  );
}
