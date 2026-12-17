import InfoCard from '../components/InfoCard.jsx';
import Layout from '../components/Layout.jsx';

/**
 * Library documentation screen view.
 */
export default function DocsPage({ activePage }) {
  return (
    <Layout
      activePage={activePage}
      heroTitle="Documentation"
      heroSubtitle="How to use textpress-wasm and its archive formats."
    >
      <InfoCard ariaLabel="Documentation placeholder">
        Documentation placeholder. Library usage, code examples, format details, and the ZPCM
        header specification will be added here.
      </InfoCard>
    </Layout>
  );
}
