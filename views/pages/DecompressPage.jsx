import Layout from '../components/Layout.jsx';
import ToolCard from '../components/ToolCard.jsx';

/**
 * Decompress screen view.
 */
export default function DecompressPage({ activePage }) {
  return (
    <Layout
      activePage={activePage}
      heroTitle="Decompress files"
      heroSubtitle="Restore compressed archives back to their original text."
    >
      <ToolCard
        mode="decompress"
        cardAriaLabel="Upload archive to decompress"
        cardTitle="Drop a compressed file here"
        cardHint="Accepts .huff, .lz78, and .hlz files up to 25 MB"
        buttonLabel="Choose file"
      />
    </Layout>
  );
}
