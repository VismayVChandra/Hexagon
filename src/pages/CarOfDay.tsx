import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { buildMs, buildTimeLabel } from '../data/cars';
import { CAR_PHOTOS } from '../data/carPhotos';
import { carOfTheDay, storyFor } from '../data/todaysCar';
import { CarPhoto } from '../components/CarPhoto';
import { Icon } from '../components/Icon';
import { showToast, useNow } from '../hooks/hooks';
import { dayKey, formatShortDate } from '../lib/time';
import { useStore } from '../store/store';

/** The full story for a car: photo, a short tale, three facts, a line of motivation, and a way straight into building it. */
export default function CarOfDay() {
  const { id } = useParams();
  const { data } = useStore();
  const navigate = useNavigate();
  const now = useNow(true, 60_000);
  const today = dayKey(now);
  const entry = id ? storyFor(id) : carOfTheDay(today);
  if (!entry) return <Navigate to="/" replace />;
  const { car, story } = entry;
  const isToday = !id;
  const owned = data.garage.some((g) => g.carId === car.id);
  const progress = Math.min(1, (data.builds[car.id] ?? 0) / buildMs(car));
  const photo = CAR_PHOTOS[car.id];

  async function share() {
    const text = `Car of the day on Hexagon: ${car.name}. ${story.tag}.`;
    const url = `${window.location.origin}${window.location.pathname}#/car/${car.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: car.name, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      showToast('Copied. Paste it anywhere.', 'success');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      showToast('Couldn’t share from this browser.', 'error');
    }
  }

  return (
    <div className="page cod-page">
      <header className="page-head gr-head">
        <Link to="/" className="icon-btn" aria-label="Back to Home">
          <Icon name="chevron" className="flip-x" />
        </Link>
        <div>
          <p className="eyebrow">{isToday ? `Car of the day · ${formatShortDate(today)}` : 'Car story'}</p>
          <h1 className="page-title">{car.name}</h1>
        </div>
      </header>

      <CarPhoto car={car} className="cod-hero" />
      {photo && (
        <p className="muted small cod-credit">
          Photo:{' '}
          <a href={photo.page} target="_blank" rel="noreferrer noopener">
            {photo.author}
          </a>
          ,{' '}
          {photo.licenseUrl ? (
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer noopener">
              {photo.license}
            </a>
          ) : (
            photo.license
          )}
        </p>
      )}

      <p className="cod-tagline">{story.tag}</p>
      <div className="cod-chips">
        <span className="tag tag-honey">Tier {car.tier}</span>
        <span className="tag tag-green">{buildTimeLabel(car)} to build</span>
        {owned && <span className="tag tag-green">In your garage</span>}
      </div>

      <section className="card" aria-labelledby="cod-story-h">
        <h2 id="cod-story-h" className="card-title">
          The story
        </h2>
        <p className="cod-story">{story.story}</p>
      </section>

      <section className="card" aria-labelledby="cod-facts-h">
        <h2 id="cod-facts-h" className="card-title">
          Did you know
        </h2>
        <ul className="cod-facts">
          {story.facts.map((f) => (
            <li key={f}>
              <span className="cod-hex" aria-hidden="true" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card cod-pill" aria-labelledby="cod-pill-h">
        <h2 id="cod-pill-h" className="eyebrow">
          Motivation pill
        </h2>
        <p className="cod-pill-text">{story.pill}</p>
      </section>

      <div className="cod-actions">
        {owned ? (
          <>
            <Link to="/race" className="btn btn-primary">
              <Icon name="flag" size={18} /> Race it
            </Link>
            <Link to="/garage" className="btn btn-secondary">
              See your garage
            </Link>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => navigate(`/study?car=${encodeURIComponent(car.id)}`)}>
            <Icon name="play" size={18} /> Build this car{progress > 0 ? ` · ${Math.floor(progress * 100)}% done` : ''}
          </button>
        )}
        <button type="button" className="link-btn cod-share" onClick={() => void share()}>
          <Icon name="share" size={16} /> Share with a friend
        </button>
      </div>
    </div>
  );
}
