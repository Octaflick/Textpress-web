/**
 * Interactive tool card rendered on Compress and Decompress screens.
 * Currently displays the idle upload state; card states and API calls come next.
 */
export default function ToolCard({ cardAriaLabel, cardTitle, cardHint, buttonLabel }) {
  return (
    <section
      className="w-full max-w-card bg-surface border border-card-border rounded-card p-[13px] shadow-card"
      aria-label={cardAriaLabel}
    >
      <div className="min-h-[306px] max-[600px]:min-h-[280px] px-6 py-9 max-[600px]:px-[18px] max-[600px]:py-7 rounded-dropzone bg-linear-to-b from-dropzone-top to-surface flex flex-col items-center justify-center text-center">
        <div
          className="w-[68px] h-[68px] mb-6 rounded-icon bg-soft-icon text-primary flex items-center justify-center"
          aria-hidden="true"
        >
          <svg viewBox="944 498 30 30" width="30" height="30" fill="none">
            <path
              d="M948 520V523C948 525 949 526 951 526H967C969 526 970 525 970 523V508L962 500H951C949 500 948 501 948 503V508M962 500V506C962 507.333 962.667 508 964 508H970M962 518L957 513L952 518M957 513V523"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h2 className="m-0 mb-2 font-heading text-[clamp(1.375rem,2.6vw,1.625rem)] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
          {cardTitle}
        </h2>
        <p className="m-0 mb-7 text-[0.9375rem] leading-[1.45] text-muted">{cardHint}</p>

        <button
          type="button"
          className="min-h-[52px] min-w-[149px] px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer transition-[background-color,transform] duration-150 ease-out active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-none"
        >
          {buttonLabel}
        </button>

        <div className="sr-only" aria-live="polite" />
      </div>
    </section>
  );
}
