import { usePhotos } from '../context/PhotosContext';
import { portraitUrl } from '../lib/photo';
import Reveal from './Reveal';

const About = () => {
  const { photos, portrait } = usePhotos();
  const facts = [
    ['Photos', photos.length],
    ['Places', new Set(photos.map((p) => p.location).filter(Boolean)).size],
    ['Home base', 'Hyderabad'],
  ];

  return (
    <section id="about" className="bg-surface py-20 lg:py-28">
      <div className="shell grid items-center gap-10 md:grid-cols-[minmax(0,20rem)_1fr] lg:gap-20">
        <Reveal>
          <img
            src={portraitUrl(portrait, 640)}
            srcSet={[320, 640, 960].map((w) => `${portraitUrl(portrait, w)} ${w}w`).join(', ')}
            sizes="(min-width: 768px) 320px, 14rem"
            alt="Amaan Ahmed"
            loading="lazy"
            className="aspect-[4/5] w-56 rounded-md object-cover md:w-full"
          />
        </Reveal>
        <Reveal className="max-w-2xl">
          <h2 className="section-title">Moments matter, and I capture them</h2>
          <div className="mt-6 space-y-5 text-lg leading-relaxed text-muted">
            <p>
              Photography has always been a way for me to capture the little things that often go unnoticed. I enjoy taking
              photos of random moments, objects, and scenes that tell a story of their own. Mountains and greenery inspire me
              the most, as nature’s beauty brings me peace and clarity.
            </p>
            <p>
              Though I work as a software developer, photography is the hobby that keeps my creativity alive. Every time I
              click a photo, it feels like freezing a small piece of happiness forever. Traveling the world and experiencing
              different landscapes is one of my biggest dreams. I hope to capture unique places, cultures, and moments before
              my journey in this life ends.
            </p>
          </div>
          <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
            {facts.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-display text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
};

export default About;
