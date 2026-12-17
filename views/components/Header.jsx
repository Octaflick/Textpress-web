const NAV_ITEMS = [
  { id: 'compress', label: 'Compress', href: '/' },
  { id: 'decompress', label: 'Decompress', href: '/decompress' },
  { id: 'docs', label: 'Docs', href: '/docs' },
  { id: 'about', label: 'About', href: '/about' },
];

/**
 * Shared site header with brand mark and primary navigation.
 */
export default function Header({ activePage }) {
  return (
    <header className="bg-surface border-b border-line">
      <div className="w-[min(1568px,calc(100%-32px))] mx-auto min-h-[88px] flex items-center justify-between gap-4 max-[600px]:flex-wrap max-[600px]:py-[14px] max-[600px]:min-h-0">
        <a
          className="inline-flex items-center gap-3 shrink-0 rounded-button"
          href="/"
          aria-label="Textpress home"
        >
          <span
            className="w-10 h-10 rounded-button bg-primary text-surface inline-flex items-center justify-center"
            aria-hidden="true"
          >
            <svg viewBox="0 0 40 40" width="40" height="40" fill="none">
              <path
                d="M10 10H30M13 16H27M16 22H24M19 28H21"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-heading text-[1.375rem] font-bold tracking-[0.03em] leading-none text-ink">
            TEXTPRESS
          </span>
        </a>

        <nav
          className="flex items-center gap-2.5 flex-wrap max-[600px]:w-full max-[600px]:grid max-[600px]:grid-cols-2 max-[600px]:gap-2"
          aria-label="Primary"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center justify-center min-h-[41px] px-[18px] max-[600px]:px-3 rounded-nav border text-[0.9375rem] max-[600px]:text-[0.875rem] transition-[background-color,border-color,color] duration-150 ease-out motion-reduce:transition-none ${
                  isActive
                    ? 'bg-soft border-transparent text-primary font-semibold'
                    : 'border-nav-border text-ink font-medium hover:bg-soft hover:border-transparent'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
