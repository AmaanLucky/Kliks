import { Link } from 'react-router-dom';
import Logo from './Logo';

const Footer = () => (
  <footer className="on-photo bg-navy text-white">
    <div className="shell flex flex-wrap items-center justify-between gap-6 py-10">
      <Logo />
      <p className="text-sm text-white/80">© {new Date().getFullYear()} Amaan Ahmed. Please ask before using a photo.</p>
      <Link to="/#top" className="btn -mx-4 px-4 hover:bg-white/10">
        Back to top
      </Link>
    </div>
  </footer>
);

export default Footer;
