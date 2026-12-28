import { Helmet } from 'react-helmet-async';
import Hero from '../components/Hero';
import Gallery from '../components/Gallery';
import Miniatures from '../components/Miniatures';
import Places from '../components/Places';
import About from '../components/About';
import Contact from '../components/Contact';

const HomePage = () => (
  <>
    <Helmet>
      <title>Kliks | Photography by Amaan Ahmed</title>
      <meta name="description" content="Skies, railways, streets, nature and miniature cars, photographed by Amaan Ahmed in and around Hyderabad." />
      <link rel="canonical" href={`${import.meta.env.VITE_SITE_URL}/`} />
    </Helmet>
    <Hero />
    <Gallery />
    <Miniatures />
    <Places />
    <About />
    <Contact />
  </>
);

export default HomePage;
