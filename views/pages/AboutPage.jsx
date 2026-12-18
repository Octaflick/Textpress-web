import InfoCard from '../components/InfoCard.jsx';
import Layout from '../components/Layout.jsx';

/**
 * Project info screen view.
 */
export default function AboutPage({ activePage }) {
  return (
    <Layout
      activePage={activePage}
      heroTitle="About Textpress"
      heroSubtitle="A web interface for testing and running textpress-wasm."
    >
      <InfoCard ariaLabel="About Textpress">
        <div className="space-y-6 text-[0.9375rem] leading-[1.6] text-ink">
          <section aria-labelledby="about-purpose">
            <h2 id="about-purpose" className="m-0 mb-2 font-heading text-xl font-bold text-ink">
              Project overview
            </h2>
            <p className="m-0 text-muted">
              Textpress Web showcases{' '}
              <code className="px-1.5 py-0.5 rounded bg-soft text-primary font-mono text-sm">
                textpress-wasm
              </code>
              , allowing you to compress UTF-8 text files with Huffman, LZ78, or a Hybrid pass and
              restore archives back to their original bytes.
            </p>
          </section>

          <section aria-labelledby="about-guarantees">
            <h2 id="about-guarantees" className="m-0 mb-2.5 font-heading text-xl font-bold text-ink">
              How jobs are processed
            </h2>
            <ul className="m-0 pl-5 space-y-2 text-muted">
              <li>
                Files are uploaded to the Express server and processed in memory inside a dedicated
                Node worker thread per job so health checks stay responsive.
              </li>
              <li>
                Every compressed file is checked to ensure it is smaller than its source and
                round-trips byte-for-byte before download.
              </li>
              <li>
                No file names, file contents, or IP addresses are written to disk, logs, or usage
                statistics.
              </li>
            </ul>
          </section>

          <section aria-labelledby="about-links" className="pt-2 border-t border-line">
            <h2 id="about-links" className="m-0 mb-2 font-heading text-lg font-bold text-ink">
              Explore
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <a
                href="/"
                className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                Compress files
              </a>
              <a
                href="/decompress"
                className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                Decompress files
              </a>
              <a
                href="/docs"
                className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                Read the docs
              </a>
              <span className="text-muted">GitHub: TODO (add owner URL)</span>
            </div>
          </section>
        </div>
      </InfoCard>
    </Layout>
  );
}
