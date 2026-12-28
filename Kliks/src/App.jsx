import { Suspense, lazy, useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Lightbox from './components/Lightbox';
import HomePage from './pages/HomePage';
import PhotoPage from './pages/PhotoPage';
import NotFoundPage from './pages/NotFoundPage';
import { useLocalStorage } from './hooks/useLocalStorage';
import { trackVisit } from './lib/track';

const AdminPage = lazy(() => import('./pages/AdminPage'));

function App() {
  const location = useLocation();
  // Photos opened from within the site show over the page the visitor was on.
  const background = location.state?.background;
  const page = background ?? location;
  const { pathname, hash, key } = page;

  const [darkMode, setDarkMode] = useLocalStorage(
    'darkMode',
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!pathname.startsWith('/admin')) trackVisit();
  }, [pathname]);

  // Depends on the page underneath, so opening and closing a photo keeps the scroll position.
  const lastPath = useRef(null);
  useEffect(() => {
    // Glide between sections of one page; jump straight there when arriving from another.
    const behavior = lastPath.current === pathname ? 'auto' : 'instant';
    lastPath.current = pathname;
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ behavior });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, key]);

  return (
    <div id="top" className="min-h-screen">
      <a href="#main" className="btn-primary fixed left-4 top-3 z-50 -translate-y-24 focus:translate-y-0">
        Skip to content
      </a>
      <Header overHero={pathname === '/'} darkMode={darkMode} toggleDarkMode={() => setDarkMode((v) => !v)} />
      <main id="main">
        <Suspense fallback={<div className="min-h-screen" />}>
          <Routes location={page}>
            <Route path="/" element={<HomePage />} />
            <Route path="/photo/:id" element={<PhotoPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      {background && (
        <Routes>
          <Route path="/photo/:id" element={<Lightbox />} />
        </Routes>
      )}
    </div>
  );
}

export default App;
