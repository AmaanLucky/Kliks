import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { blurUrl, imageUrl } from '../lib/photo';

const SLIDE_MS = 6000;
const SLOWEST_LOAD_MS = 12000;
const IDLE_MS = 3000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const slideUrl = (photo) => {
  const pixels = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio, 2);
  return imageUrl(photo.src, `w-${[1200, 1600, 2400].find((w) => w >= pixels) ?? 2400},q-80`);
};

const load = (photo) => {
  const img = new Image();
  img.src = slideUrl(photo);
  return img.decode().catch(() => {});
};

/** Fills the screen when that crops little; otherwise the whole photo sits on a blurred copy of itself. */
const Slide = ({ photo, step, playing }) => {
  const [ready, setReady] = useState(false);
  const fills = Math.abs(Math.log(photo.ratio / (window.innerWidth / window.innerHeight))) < 0.25;
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-black transition-opacity duration-[1200ms] ease-in-out"
      style={{ opacity: ready ? 1 : 0 }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-125 bg-cover bg-center opacity-50 blur-3xl"
        style={{ backgroundImage: `url("${blurUrl(photo)}")` }}
      />
      <img
        src={slideUrl(photo)}
        alt={photo.title}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
        className={`absolute inset-0 h-full w-full ${fills ? 'object-cover' : 'object-contain'} ${
          step % 2 ? 'slide-out' : 'slide-in'
        }`}
        style={{ animationPlayState: playing ? 'running' : 'paused' }}
      />
    </div>
  );
};

/** Plays `photos` full screen, one after another. Ask for browser full screen before mounting it. */
const Slideshow = ({ photos, onClose }) => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [idle, setIdle] = useState(false);
  const [awake, setAwake] = useState(!document.hidden);
  const dialogRef = useRef(null);
  const playRef = useRef(null);
  const idleTimer = useRef(null);

  const at = (n) => photos[((n % photos.length) + photos.length) % photos.length];
  const photo = at(step);
  const next = at(step + 1);
  const running = playing && awake;

  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onClose();
  }, [onClose]);

  // Closing before React removes the dialog lets the browser put focus back on the button.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    playRef.current.focus(); // so Space pauses, rather than pressing the close button
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      dialog.close();
    };
  }, []);

  useEffect(() => {
    // Escape leaves browser full screen first; one press should end the slideshow too.
    const onFullscreen = () => !document.fullscreenElement && close();
    const onVisibility = () => setAwake(!document.hidden);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('popstate', close);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('popstate', close);
    };
  }, [close]);

  // Move on once the slide has had its time and the next photo has arrived.
  useEffect(() => {
    let active = true;
    const loaded = Promise.race([load(next), wait(SLOWEST_LOAD_MS)]);
    if (running) Promise.all([wait(SLIDE_MS), loaded]).then(() => active && setStep((n) => n + 1));
    return () => {
      active = false;
    };
  }, [next, step, running]);

  // Keeps the screen from switching off while it plays.
  useEffect(() => {
    if (!running || !navigator.wakeLock) return undefined;
    const lock = navigator.wakeLock.request('screen').catch(() => null);
    return () => {
      lock.then((l) => l?.release());
    };
  }, [running]);

  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), IDLE_MS);
  }, []);
  useEffect(() => {
    wake();
    return () => clearTimeout(idleTimer.current);
  }, [wake]);

  const hidden = idle && playing;

  const onKeyDown = (e) => {
    wake();
    if (e.key === 'ArrowLeft') setStep((n) => n - 1);
    if (e.key === 'ArrowRight') setStep((n) => n + 1);
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      setPlaying((on) => !on);
    }
  };

  const button = 'grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-white hover:text-black';

  return (
    <dialog
      ref={dialogRef}
      aria-label="Slideshow"
      onKeyDown={onKeyDown}
      onPointerMove={wake}
      onPointerDown={wake}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // Browsers let a repeated Escape close the dialog regardless of onCancel.
      onClose={() => !dialogRef.current?.open && close()}
      className={`on-photo m-0 h-[100dvh] max-h-none w-screen max-w-none overflow-hidden bg-black text-white animate-lightbox ${hidden ? 'cursor-none' : ''}`}
    >
      {[step - 1, step].map((n) => (
        <Slide key={n} photo={at(n)} step={Math.abs(n)} playing={playing} />
      ))}

      <div className={`transition-opacity duration-500 ${hidden ? 'opacity-0' : ''}`}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/80 to-transparent" />
        <button type="button" onClick={close} aria-label="End slideshow" className={`${button} absolute right-3 top-3`}>
          <X className="h-6 w-6" />
        </button>
        <div className="shell absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pb-6">
          <div className="min-w-0" aria-live={playing ? 'off' : 'polite'}>
            <p className="font-display text-2xl font-medium leading-tight sm:text-4xl">{photo.title}</p>
            {photo.location && <p className="mt-1 text-sm text-white/85">{photo.location}</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep((n) => n - 1)} aria-label="Previous photo" className={button}>
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button ref={playRef} type="button" onClick={() => setPlaying((on) => !on)} aria-label={playing ? 'Pause' : 'Play'} className={button}>
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </button>
            <button type="button" onClick={() => setStep((n) => n + 1)} aria-label="Next photo" className={button}>
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

export default Slideshow;
