import InfoCard from '../components/InfoCard.jsx';
import Layout from '../components/Layout.jsx';

const CODE_SAMPLE = `import textpress from 'textpress-wasm';
const { createTextPress } = textpress;

const tp = await createTextPress();          // once per worker
const out = tp.compress(buffer, '.hlz');     // '.huff' | '.lz78' | '.hlz'
// { data, algorithm, originalSize, compressedSize, ratio }
const back = tp.decompress(out.data);
// { data, algorithm, originalSize, restoredSize }`;

/**
 * Library documentation screen view.
 */
export default function DocsPage({ activePage }) {
  return (
    <Layout
      activePage={activePage}
      heroTitle="Documentation"
      heroSubtitle="How textpress-wasm works, archive formats, and server handling."
    >
      <InfoCard ariaLabel="Library documentation">
        <div className="space-y-7 text-[0.9375rem] leading-[1.6] text-ink">
          <section aria-labelledby="docs-overview">
            <h2 id="docs-overview" className="m-0 mb-2 font-heading text-xl font-bold text-ink">
              What textpress-wasm does
            </h2>
            <p className="m-0 text-muted">
              <code className="px-1.5 py-0.5 rounded bg-soft text-primary font-mono text-sm">
                textpress-wasm
              </code>{' '}
              provides WebAssembly bindings for lossless text compression using Huffman coding,
              LZ78 dictionary compression, and an adaptive Huffman-LZ78 hybrid.
            </p>
          </section>

          <section aria-labelledby="docs-install">
            <h2 id="docs-install" className="m-0 mb-2 font-heading text-xl font-bold text-ink">
              Installation &amp; usage
            </h2>
            <p className="m-0 mb-3 text-muted">
              Install version <code className="font-mono text-sm text-ink">1.0.0</code> from npm:
            </p>
            <pre className="m-0 mb-4 p-3.5 rounded-button bg-soft border border-line overflow-x-auto text-sm font-mono text-ink">
              <code>npm i textpress-wasm</code>
            </pre>
            <p className="m-0 mb-2.5 text-muted">
              Note: the published package is CommonJS under{' '}
              <code className="font-mono text-sm text-ink">textpress-wasm</code> (unlike the
              scoped name shown in the package README). In ES modules, import the default export
              first:
            </p>
            <pre className="m-0 p-4 rounded-button bg-ink text-surface overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
              <code>{CODE_SAMPLE}</code>
            </pre>
          </section>

          <section aria-labelledby="docs-formats">
            <h2 id="docs-formats" className="m-0 mb-2.5 font-heading text-xl font-bold text-ink">
              Compression formats
            </h2>
            <ul className="m-0 pl-5 space-y-2 text-muted">
              <li>
                <strong className="text-ink">Hybrid (.hlz):</strong> Tries raw, Huffman, LZ78, and
                combined passes to store the smallest lossless result. Usually smallest, slowest.
              </li>
              <li>
                <strong className="text-ink">Huffman (.huff):</strong> Prefix coding based on byte
                frequencies. Fastest option.
              </li>
              <li>
                <strong className="text-ink">LZ78 (.lz78):</strong> Dictionary phrase compression
                suited for repetitive text; often rejected on ordinary prose if output grows.
              </li>
            </ul>
          </section>

          <section aria-labelledby="docs-header">
            <h2 id="docs-header" className="m-0 mb-2.5 font-heading text-xl font-bold text-ink">
              ZPCM archive header (9 bytes)
            </h2>
            <dl className="m-0 grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-button bg-dropzone-top border border-line">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Bytes 0–3
                </dt>
                <dd className="m-0 mt-1 text-sm font-medium text-ink">
                  4-byte magic (<code className="font-mono">ZPCM</code>)
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Byte 4
                </dt>
                <dd className="m-0 mt-1 text-sm font-medium text-ink">
                  1-byte algorithm (1 Huffman, 2 LZ78, 3 Hybrid)
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Bytes 5–8
                </dt>
                <dd className="m-0 mt-1 text-sm font-medium text-ink">
                  4-byte big-endian original size
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="docs-utf8">
            <h2 id="docs-utf8" className="m-0 mb-2 font-heading text-xl font-bold text-ink">
              UTF-8 limitation &amp; server handling
            </h2>
            <p className="m-0 mb-2.5 text-muted">
              In <code className="font-mono text-sm text-ink">textpress-wasm@1.0.0</code>, LZ78
              silently corrupts non-UTF-8 inputs (such as random bytes, Latin-1, or UTF-16) without
              throwing. To guarantee lossless results, the server validates{' '}
              <code className="font-mono text-sm text-ink">isUtf8(buffer)</code>, rejects outputs
              larger than the input (<code className="font-mono text-sm text-ink">NEGATIVE-RATIO</code>),
              and verifies a full byte-for-byte round trip before returning any compressed archive.
            </p>
            <p className="m-0 text-muted">
              Files you submit are uploaded to the server and kept strictly in memory inside an
              isolated worker thread for the duration of the job (up to 25 MB and 90 seconds). They
              are never written to disk, logs, or the database, and filenames, contents, and IP
              addresses are never stored.
            </p>
          </section>

          <section aria-labelledby="docs-links" className="pt-2 border-t border-line">
            <h2 id="docs-links" className="m-0 mb-2 font-heading text-lg font-bold text-ink">
              Links
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <a
                href="https://www.npmjs.com/package/textpress-wasm"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                textpress-wasm on npm
              </a>
              <span className="text-muted">GitHub repository: TODO (add owner URL)</span>
            </div>
          </section>
        </div>
      </InfoCard>
    </Layout>
  );
}
