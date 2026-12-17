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
      heroSubtitle="Project overview and background."
    >
      <InfoCard ariaLabel="About placeholder">
        About placeholder. Project information will be added here.
      </InfoCard>
    </Layout>
  );
}
