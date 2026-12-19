import Header from './Header.jsx';
import TextDecode from './TextDecode.jsx';

/**
 * Shared page shell containing the site header, centered hero, and page body.
 */
export default function Layout({ activePage, heroTitle, heroSubtitle, children }) {
  return (
    <>
      <Header activePage={activePage} />
      <main className="w-[min(1568px,calc(100%-32px))] mx-auto pt-[clamp(44px,8vh,108px)] pb-[clamp(48px,8vh,96px)] flex flex-col items-center">
        <section
          className="text-center max-w-[560px] mb-[clamp(32px,5vh,54px)]"
          aria-labelledby="page-title"
        >
          <h1
            id="page-title"
            className="m-0 mb-[18px] font-heading text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-[1.05] tracking-[-0.03em] text-ink"
          >
            <TextDecode text={heroTitle} />
          </h1>
          <p className="m-0 text-[clamp(1rem,1.5vw,1.25rem)] font-normal leading-normal text-muted">
            {heroSubtitle}
          </p>
        </section>

        {children}
      </main>
    </>
  );
}
