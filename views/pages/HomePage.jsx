import Layout from '../components/Layout.jsx';
import ToolCard from '../components/ToolCard.jsx';

/**
 * Homepage (Compress screen view).
 */
export default function HomePage({ activePage }) {
  return (
    <Layout
      activePage={activePage}
      heroTitle="Compress files"
      heroSubtitle="Reduce file size without losing quality or clarity."
    >
      <ToolCard
        mode="compress"
        cardAriaLabel="Upload text file to compress"
        cardTitle="Drop a text file here"
        cardHint="UTF-8 text files up to 25 MB"
        buttonLabel="Choose file"
      />
    </Layout>
  );
}
