import { useMemo, useState } from 'react';
import { carById } from '../data/cars';
import { Bar } from '../components/bits';
import { pct } from '../cloud/adminStats';
import { PERSON_SORTS, VISITOR_FILTERS, VISITOR_SORTS, ago, eventLabel, filterPeople, filterVisitors, leagueSpread, peopleCsv, personStatus, visitorStatus, type AdminDetails, type Person, type PersonSort, type Visitor, type VisitorFilter, type VisitorSort } from '../cloud/adminDetails';

const n = (v: number) => v.toLocaleString();
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

function Tile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="tile">
      <span className="eyebrow">{label}</span>
      <strong className="big-num">{typeof value === 'number' ? n(value) : value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}

/** A labelled list of bars: one row per label, scaled to the biggest value. */
function Rows({ rows, label, unit = ['', ''] }: { rows: { label: string; value: number; note?: string }[]; label: string; unit?: [one: string, many: string] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="pp-rows" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label}>
          <div className="pp-rows-top">
            <span>{r.label}</span>
            <span>
              <strong>{n(r.value)}</strong>
              {r.value === 1 ? unit[0] : unit[1]} {r.note && <span className="muted small">· {r.note}</span>}
            </span>
          </div>
          <Bar value={r.value / max} label={`${r.label}: ${r.value}`} color="var(--honey, var(--primary))" />
        </li>
      ))}
    </ul>
  );
}

function Field({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="pp-field">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function PersonCard({ p, now }: { p: Person; now: number }) {
  const st = personStatus(p, now);
  const shares = [p.shareStatus && 'when they study', p.shareSubject && 'subject', p.shareHive && 'hive and cars'].filter(Boolean).join(', ');
  return (
    <li className="card pp-card">
      <div className="pp-head">
        <div className="pp-who">
          <strong className="pp-email">{p.email}</strong>
          <span className="muted small">{p.name ? `${p.name}${p.friendCode ? ` · code ${p.friendCode}` : ''}` : 'No friends name chosen yet'}</span>
        </div>
        <span className={`badge${st.tone === 'warn' ? ' badge-warn' : ''}`}>{st.label}</span>
      </div>
      <dl className="pp-grid">
        <Field k="Signed up" v={`${when(p.createdAt)} (${ago(p.createdAt, now)})`} />
        <Field k="Last sign-in" v={p.lastSignInAt ? `${when(p.lastSignInAt)} (${ago(p.lastSignInAt, now)})` : 'Never'} />
        <Field k="Last active in the app" v={p.lastActive ? `${when(p.lastActive)} (${ago(p.lastActive, now)})` : 'Not seen yet'} />
        <Field k="Email confirmed" v={yesNo(p.confirmed)} />
        <Field k="Days active" v={n(p.activeDays)} />
        <Field k="Times opened" v={n(p.opens)} />
        <Field k="Sessions" v={`${n(p.sessionsStarted)} started, ${n(p.sessionsFinished)} finished`} />
        <Field k="Devices" v={n(p.devices)} />
        <Field k="Honey cells" v={p.cells == null ? 'Not shared yet' : `${n(p.cells)} in all${p.weekCells != null ? `, ${n(p.weekCells)} this week` : ''}`} />
        <Field k="Cars built" v={p.cars == null ? 'Not shared yet' : n(p.cars)} />
        <Field k="Friends" v={`${n(p.friends)}${p.pending ? `, ${n(p.pending)} request pending` : ''}`} />
        <Field k="Likes and cheers received" v={`${n(p.likesReceived)} likes, ${n(p.cheersReceived)} cheers`} />
        <Field k="Friends can see" v={shares || 'Nothing'} />
        <Field k="Study data backed up" v={yesNo(p.synced)} />
      </dl>
    </li>
  );
}

/** Every account, with the whole email, searchable and sortable, and what each person has done. */
export function PeopleTab({ d }: { d: AdminDetails }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<PersonSort>('newest');
  const now = new Date(d.generatedAt).getTime();
  const list = useMemo(() => filterPeople(d.people, query, sort), [d.people, query, sort]);
  const total = d.people.length;
  const active7 = d.people.filter((p) => p.lastActive && now - new Date(p.lastActive).getTime() < 7 * 86_400_000).length;

  function download() {
    const blob = new Blob([peopleCsv(d.people)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hexagon-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <p className="muted small">Every account with its whole email, from the database. Activity comes from the usage counts each signed-in device sends. Study sessions, subjects and notes are never read.</p>
      <section className="tiles" aria-label="Accounts at a glance">
        <Tile label="Accounts" value={total} hint={total > d.people.length ? undefined : 'Newest first'} />
        <Tile label="Active this week" value={active7} hint={`${pct(active7, total)}% of accounts`} />
        <Tile label="Not confirmed" value={d.people.filter((p) => !p.confirmed).length} hint="Haven’t tapped the email link" />
        <Tile label="No friends name" value={d.people.filter((p) => p.confirmed && !p.name).length} hint="Signed up but stopped there" />
      </section>

      <section className="card pp-tools" aria-label="Find and sort">
        <div className="field">
          <label htmlFor="pp-q">Search by email, name or friend code</label>
          <input id="pp-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. gmail, Ava or 482913" autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="pp-sort">Order</label>
          <select id="pp-sort" value={sort} onChange={(e) => setSort(e.target.value as PersonSort)}>
            {PERSON_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <span className="muted small" role="status">
            Showing {n(list.length)} of {n(total)}
          </span>
          <button type="button" className="btn btn-quiet" onClick={download} disabled={total === 0}>
            Download all as CSV
          </button>
        </div>
      </section>

      {list.length === 0 ? (
        <p className="muted">{total === 0 ? 'No accounts yet.' : 'No account matches that search.'}</p>
      ) : (
        <ul className="pp-list">
          {list.map((p) => (
            <PersonCard key={p.id} p={p} now={now} />
          ))}
        </ul>
      )}
    </>
  );
}

function VisitorCard({ v, now }: { v: Visitor; now: number }) {
  const st = visitorStatus(v, now);
  return (
    <li className="card pp-card">
      <div className="pp-head">
        <div className="pp-who">
          <strong className="pp-email">{v.name ?? 'No name given'}</strong>
          <span className="muted small">{v.email ? `Signed in as ${v.email}` : `Not signed in · device ${v.device}`}</span>
        </div>
        <span className={`badge${st.tone === 'warn' ? ' badge-warn' : ''}`}>{st.label}</span>
      </div>
      <dl className="pp-grid">
        <Field k="First seen" v={`${when(v.firstSeen)} (${ago(v.firstSeen, now)})`} />
        <Field k="Last seen" v={`${when(v.lastSeen)} (${ago(v.lastSeen, now)})`} />
        <Field k="Days active" v={n(v.activeDays)} />
        <Field k="Times opened" v={n(v.opens)} />
        <Field k="Sessions" v={`${n(v.sessionsStarted)} started, ${n(v.sessionsFinished)} finished`} />
        <Field k="Cars built" v={n(v.carsBuilt)} />
        <Field k="Finished the welcome" v={yesNo(v.welcomed)} />
        <Field k="Installed on home screen" v={yesNo(v.installed)} />
      </dl>
    </li>
  );
}

/** Every device that has opened the app, with the first name typed in the welcome where there is one. */
export function VisitorsListTab({ d }: { d: AdminDetails }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VisitorFilter>('all');
  const [sort, setSort] = useState<VisitorSort>('recent');
  const now = new Date(d.generatedAt).getTime();
  const list = useMemo(() => filterVisitors(d.visitors, query, filter, sort), [d.visitors, query, filter, sort]);
  const total = d.visitors.length;
  const named = d.visitors.filter((v) => v.name).length;
  const signedIn = d.visitors.filter((v) => v.email).length;
  const studied = d.visitors.filter((v) => v.sessionsFinished > 0).length;
  const week = d.visitors.filter((v) => now - new Date(v.lastSeen).getTime() < 7 * 86_400_000).length;
  const stuck = d.visitors.filter((v) => v.welcomed && v.sessionsStarted === 0).length;

  return (
    <>
      <p className="muted small">
        Every phone or browser that has opened Hexagon, signed in or not, newest activity first (the latest {n(d.visitors.length)}). A name is the first name typed in the welcome. Each device is listed separately, so someone using two phones shows twice, and clearing browser data makes a returning person look new.
      </p>
      <section className="tiles" aria-label="Devices at a glance">
        <Tile label="Devices" value={total} hint={`${n(week)} seen this week`} />
        <Tile label="Gave a name" value={named} hint={`${pct(named, total)}% of devices`} />
        <Tile label="Studied" value={studied} hint="Finished at least one session" />
        <Tile label="Set up, never started" value={stuck} hint={`${n(signedIn)} signed in`} />
      </section>

      <section className="card pp-tools" aria-label="Find and filter devices">
        <div className="field">
          <label htmlFor="vl-q">Search by name, email or device</label>
          <input id="vl-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Chandra" autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="vl-f">Show</label>
          <select id="vl-f" value={filter} onChange={(e) => setFilter(e.target.value as VisitorFilter)}>
            {VISITOR_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="vl-s">Order</label>
          <select id="vl-s" value={sort} onChange={(e) => setSort(e.target.value as VisitorSort)}>
            {VISITOR_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <span className="muted small" role="status">
          Showing {n(list.length)} of {n(total)}
        </span>
      </section>

      {list.length === 0 ? (
        <p className="muted">{total === 0 ? 'No devices recorded yet.' : 'No device matches that.'}</p>
      ) : (
        <ul className="pp-list">
          {list.map((v) => (
            <VisitorCard key={v.device} v={v} now={now} />
          ))}
        </ul>
      )}
    </>
  );
}

function HourChart({ data }: { data: number[] }) {
  const W = 300;
  const H = 84;
  const gap = 2;
  const max = Math.max(1, ...data);
  const bw = (W - gap * (data.length - 1)) / data.length;
  const peak = data.indexOf(Math.max(...data));
  const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? ' am' : ' pm'}`;
  return (
    <figure className="admin-chart">
      <figcaption>
        <strong>When people start studying</strong>
        <span className="muted small">{max > 1 || data[peak] > 0 ? `busiest around ${label(peak)}` : 'nothing yet'} · last 60 days</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Sessions started by hour of the day. Busiest around ${label(peak)}.`} preserveAspectRatio="none">
        {data.map((v, i) => {
          const h = v === 0 ? 1 : Math.max(3, (v / max) * (H - 4));
          return (
            <rect key={i} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx={1.5} className={v === 0 ? 'bar-zero' : 'bar-on'}>
              <title>{`${label(i)}: ${v}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="admin-axis muted small" aria-hidden="true">
        <span>12 am</span>
        <span>6 am</span>
        <span>12 pm</span>
        <span>6 pm</span>
        <span>11 pm</span>
      </div>
    </figure>
  );
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** What is happening in the app right now and when people use it. */
export function ActivityTab({ d }: { d: AdminDetails }) {
  const now = new Date(d.generatedAt).getTime();
  const r = d.retention;
  const kinds = Object.entries(d.eventsByName)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ label: eventLabel(name), value }));
  return (
    <>
      <p className="muted small">Counts come from anonymous usage events. When someone is signed in, an event also carries their account, which is how the lines below name them.</p>
      <section className="tiles" aria-label="Activity at a glance">
        <Tile label="Events, last 24 hours" value={d.events24h} />
        <Tile label="Devices active today" value={r.activeToday} hint={`${n(r.active7d)} in 7 days, ${n(r.active30d)} in 30`} />
        <Tile label="Accounts active, 7 days" value={r.users7d} hint={`${n(r.users30d)} in 30 days`} />
        <Tile label="Events in all" value={d.eventsTotal} hint={`from ${n(d.devicesTotal)} devices`} />
        <Tile label="Reminders on" value={d.pushSubscribers} hint="Devices that allowed study reminders" />
      </section>

      <section className="tiles" aria-label="Coming back">
        <Tile label="Came back next day" value={`${pct(r.day1Back, r.day1Eligible)}%`} hint={`${n(r.day1Back)} of ${n(r.day1Eligible)} devices that first visited at least a day ago`} />
        <Tile label="Came back within a week" value={`${pct(r.weekBack, r.weekEligible)}%`} hint={`${n(r.weekBack)} of ${n(r.weekEligible)} devices first seen over a week ago`} />
      </section>

      <section className="card" aria-labelledby="ac-when">
        <h2 id="ac-when" className="card-title">
          When people study
        </h2>
        <HourChart data={d.byHour} />
        <Rows label="Sessions started by weekday" rows={WEEKDAYS.map((w, i) => ({ label: w, value: d.byWeekday[i] ?? 0 }))} />
      </section>

      <section className="card" aria-labelledby="ac-kinds">
        <h2 id="ac-kinds" className="card-title">
          What people have done, in all
        </h2>
        {kinds.length === 0 ? <p className="muted">Nothing recorded yet.</p> : <Rows label="Events by kind" rows={kinds} />}
      </section>

      <section className="card" aria-labelledby="ac-feed">
        <h2 id="ac-feed" className="card-title">
          Latest {d.activity.length} things that happened
        </h2>
        {d.activity.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <ul className="pp-feed">
            {d.activity.map((a, i) => (
              <li key={`${a.at}-${i}`}>
                <div>
                  <strong>{eventLabel(a.name)}</strong>
                  <span className="muted small pp-feed-who">{a.email ? `${a.person ? `${a.person} · ` : ''}${a.email}` : `Not signed in · device ${a.device}`}</span>
                </div>
                <span className="muted small pp-feed-at" title={when(a.at)}>
                  {ago(a.at, now)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** Which cars people are building, how friends are connecting, and the weekly league. */
export function CarsFriendsTab({ d }: { d: AdminDetails }) {
  const withHive = d.people.filter((p) => p.cells != null);
  const totalHoney = withHive.reduce((s, p) => s + (p.cells ?? 0), 0);
  const weekHoney = d.people.reduce((s, p) => s + (p.weekCells ?? 0), 0);
  const cars = d.cars.slice(0, 15).map((c) => ({ label: carById(c.id)?.name ?? c.id, value: c.owners, note: c.likes ? `${c.likes} ${c.likes === 1 ? 'like' : 'likes'}` : undefined }));
  const friendRows = ['0', '1', '2', '3', '4', '5+'].map((k) => ({ label: k === '0' ? 'No friends' : k === '1' ? '1 friend' : `${k} friends`, value: d.friendCounts[k] ?? 0 }));
  const spread = leagueSpread(d.people);
  const inLeague = spread.reduce((s, x) => s + x.count, 0);
  const top = [...d.people].filter((p) => p.weekCells != null).sort((a, b) => (b.weekCells ?? 0) - (a.weekCells ?? 0)).slice(0, 5);
  return (
    <>
      <section className="tiles" aria-label="Honey and cars">
        <Tile label="Honey cells, all time" value={totalHoney} hint={`${n(withHive.length)} accounts have shared a hive`} />
        <Tile label="Honey this week" value={weekHoney} hint={`${n(inLeague)} accounts in the league`} />
        <Tile label="Car kinds built" value={d.cars.length} hint="Different cars in people’s garages" />
        <Tile label="Friend requests waiting" value={d.pendingRequests} />
      </section>

      <section className="card" aria-labelledby="cf-cars">
        <h2 id="cf-cars" className="card-title">
          Most built cars
        </h2>
        <p className="muted small">By how many people have it in their garage (only people who share their hive and cars).</p>
        {cars.length === 0 ? <p className="muted">No cars shared yet.</p> : <Rows label="Cars by owners" rows={cars} unit={[' person', ' people']} />}
      </section>

      <section className="card" aria-labelledby="cf-friends">
        <h2 id="cf-friends" className="card-title">
          How many friends people have
        </h2>
        <Rows label="Accounts by number of friends" rows={friendRows} unit={[' account', ' accounts']} />
      </section>

      <section className="card" aria-labelledby="cf-league">
        <h2 id="cf-league" className="card-title">
          This week’s league
        </h2>
        <p className="muted small">Week starting {d.thisWeek || '—'}. Only accounts whose app has shared this week’s honey.</p>
        <Rows label="Accounts by league" rows={spread.map((s) => ({ label: s.name, value: s.count }))} unit={[' account', ' accounts']} />
        {top.length > 0 && (
          <>
            <h3 className="pp-sub">Top this week</h3>
            <ol className="pp-top">
              {top.map((p) => (
                <li key={p.id}>
                  <span>{p.name ?? p.email}</span>
                  <strong>{n(p.weekCells ?? 0)} cells</strong>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </>
  );
}
