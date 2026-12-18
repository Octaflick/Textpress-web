/**
 * Centered informational card used on the Docs and About screens.
 */
export default function InfoCard({ ariaLabel, children }) {
  return (
    <section
      className="w-full max-w-card bg-surface border border-card-border rounded-card px-7 py-8 max-[600px]:px-5 max-[600px]:py-6 shadow-card text-left"
      aria-label={ariaLabel}
    >
      {children}
    </section>
  );
}
