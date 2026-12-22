import { asset } from '../lib/asset';
import { youtubeId } from '../lib/youtube';
import YouTubeEmbed from './YouTubeEmbed';
import { useVideos } from '../services/useSiteData';
import SectionHead from './SectionHead';

export default function Videos() {
  const videos = useVideos();
  return (
    <section className="section" id="videos">
      <div className="shell">
        <SectionHead block="videos" color="var(--green-ink)" />
        <div className="video-list">
          {videos.map((v) => (
            <figure className="video-card" key={v.src}>
              {youtubeId(v.src)
                ? <YouTubeEmbed id={youtubeId(v.src)} title={v.title} />
                // eslint-disable-next-line jsx-a11y/media-has-caption -- stock clips have no caption files; YouTube carries its own
                : <video controls preload="none" poster={asset(v.poster)} src={v.src} aria-label={v.title} />}
              <figcaption>
                <strong>{v.title}</strong>
                <span>
                  {v.place}
                  {v.credit && <> · <a href={v.credit.source} target="_blank" rel="noopener noreferrer">Video</a> by {v.credit.author},{' '}<a href={v.credit.licenseUrl} target="_blank" rel="noopener noreferrer">{v.credit.license}</a></>}
                  {v.creditText && <> · {v.creditText}</>}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
