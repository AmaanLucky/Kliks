import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import Logo from './Logo';

const LINKS = [
  { to: '/#gallery', label: 'Gallery' },
  { to: '/#places', label: 'Places' },
  { to: '/#about', label: 'About' },
  { to: '/#contact', label: 'Contact' },
];

const iconButton = 'grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-muted/25';

const Header = ({ overHero, darkMode, toggleDarkMode }) => {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.7);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const clear = overHero && !scrolled && !open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        clear ? 'on-photo text-white' : 'border-b border-line bg-bg text-ink'
      }`}
    >
      <div className="shell flex h-16 items-center justify-between">
        <Link to="/" aria-label="Kliks home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <div className="flex items-center gap-1">
          <nav aria-label="Main" className="mr-3 hidden gap-1 md:flex">
            {LINKS.map((l) => (
              <Link key={l.to} to={l.to} className="rounded-full px-4 py-2.5 text-sm font-medium underline-offset-8 hover:underline">
                {l.label}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className={iconButton}
          >
            {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className={`${iconButton} md:hidden`}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Main" className="shell border-t border-line pb-6 pt-2 md:hidden">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="block py-3 font-display text-3xl">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
};

export default Header;
