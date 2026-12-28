import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const NotFoundPage = () => (
  <div className="shell flex min-h-[85vh] flex-col items-start justify-center pt-16">
    <Helmet>
      <title>Page not found | Kliks</title>
      <meta name="robots" content="noindex" />
    </Helmet>
    <h1 className="section-title">This one’s out of frame</h1>
    <p className="mt-4 text-lg text-muted">The page or photo you’re looking for isn’t here.</p>
    <Link to="/#gallery" className="btn-primary mt-8">
      Go to the gallery
    </Link>
  </div>
);

export default NotFoundPage;
