import { Link } from 'react-router-dom';
import { dayKey } from '../lib/time';
import { carOfTheDay } from '../data/todaysCar';
import { useNow } from '../hooks/hooks';
import { CarPhoto } from './CarPhoto';
import { Icon } from './Icon';

/** The Home card for today's Car of the day. It opens the full story. */
export function CarOfDayCard() {
  const now = useNow(true, 60_000);
  const today = carOfTheDay(dayKey(now));
  if (!today) return null;
  const { car, story } = today;
  return (
    <Link to="/car" className="card cod-card" aria-label={`Car of the day: ${car.name}. ${story.tag}. Open the story.`}>
      <CarPhoto car={car} className="cod-thumb" />
      <span className="cod-text">
        <span className="eyebrow">Car of the day</span>
        <strong>{car.name}</strong>
        <span className="muted small">{story.tag}</span>
        <span className="cod-more">See the story</span>
      </span>
      <Icon name="chevron" size={20} />
    </Link>
  );
}
