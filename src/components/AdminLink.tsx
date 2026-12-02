import { Link } from 'react-router-dom';
import { cloudConfigured } from '../cloud/config';
import { useCloud } from '../cloud/cloud';
import { Icon } from './Icon';

/** Shown only to the app's owner: a way into the dashboard. */
export function AdminLink() {
  const cloud = useCloud();
  if (!cloudConfigured || !cloud.isAdmin) return null;
  return (
    <section className="card admin-card" aria-labelledby="admin-link-h">
      <div className="card-head">
        <h2 id="admin-link-h" className="card-title">
          Admin dashboard
        </h2>
        <span className="badge">Owner only</span>
      </div>
      <p className="muted">See how people really use Hexagon: visitors, sign-ups, who started studying and who made friends.</p>
      <Link to="/admin" className="btn btn-secondary">
        <Icon name="chart" size={18} /> Open dashboard
      </Link>
    </section>
  );
}
