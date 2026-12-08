import SectionHead from './SectionHead';
import { asset } from '../lib/asset';
import { useGallery, useSiteSettings } from '../services/useSiteData';

export default function Gallery() {
  const { photoAlbumsUrl } = useSiteSettings();
  const gallery = useGallery();
  return (
    <section className="section" id="gallery">
      <div className="shell">
        <SectionHead block="gallery" color="var(--green-ink)" />
        <div className="gallery">
          {gallery.map((photo) => (
            <img
              key={photo.src}
              src={asset(photo.src)}
              alt={photo.alt}
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          ))}
        </div>
        {photoAlbumsUrl && (
          <p><a className="btn" href={photoAlbumsUrl} target="_blank" rel="noopener noreferrer" aria-label="View all albums (opens in new tab)">View all albums <span aria-hidden="true">↗</span></a></p>
        )}
      </div>
    </section>
  );
}
