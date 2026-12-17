/**
 * Centered informational card used on the Docs and About placeholder screens.
 */
export default function InfoCard({ ariaLabel, children }) {
  return (
    <section
      className="w-full max-w-card bg-surface border border-card-border rounded-card px-7 py-9 shadow-card text-center"
      aria-label={ariaLabel}
    >
      <p className="m-0 text-base leading-[1.6] text-muted">{children}</p>
    </section>
  );
}
