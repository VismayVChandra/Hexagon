-- Hexagon: accounts (friends, presence), whole-app sync of study data, and (optional) anonymous usage counts + owner dashboard backend for Supabase.
-- Run this in the Supabase dashboard: SQL Editor -> New query -> paste everything -> Run.
-- Safe to re-run, and it upgrades an earlier version of this script (8-character codes + friend requests)
-- to the current design (6-digit code, instant friendship when a friend types it in).
--
-- How people sign in: email + password through Supabase Auth, so a student keeps their code, friends and study history on any phone or laptop.
--
-- Study data sync: while signed in, the app keeps one copy of the student's study data (sessions, subjects, exams, cars, goals)
-- in public.user_data, so every device they sign in on shows the same history. It is one private row per account, readable and
-- writable only through sync_get / sync_put / sync_delete by that account. The owner of the project can see it in the dashboard
-- like any database content, so don't promise people more than that. Students can switch syncing off and delete their copy in Settings.
--
-- Security model
--   * Every table has Row Level Security ON and NO policies, so the public API cannot read or write tables directly.
--   * The app talks only to the functions below. Each runs as the table owner but checks auth.uid() itself, and is
--     executable by signed-in users only.
--   * Whoever knows your 6-digit code can add you, so wrong guesses are rate-limited (8 per hour per account) and
--     you can replace your code at any time.
--   * A friend sees your status only if you turned on "share my status". The subject is only included if you also
--     turned on "share my subject".
--   * Usage counts (events): the app may record anonymous events such as "opened the app" or "finished a session", tagged
--     with a random per-device id (and the account id if the person is signed in). Never names, subjects, topics, notes or
--     study content. People can switch this off in Settings, which also deletes their device's events.
--   * The owner dashboard: only accounts listed in public.admins can call admin_stats() (totals) and admin_details() (accounts, activity, popular cars; never the private study copy).
--     To make yourself the owner, run the one-line snippet at the very bottom of this file with your own email.

-- ---------------------------------------------------------------- tables

create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  display_name   text not null check (char_length(display_name) between 1 and 30),
  friend_code    text not null unique,
  share_presence boolean not null default false,
  share_subject  boolean not null default false,
  created_at     timestamptz not null default now()
);

create table if not exists public.friendships (
  id         uuid primary key default gen_random_uuid(),
  requester  uuid not null references public.profiles (id) on delete cascade,
  addressee  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);

-- One friendship row per pair, whichever side typed the code.
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

create table if not exists public.presence (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  state      text not null check (state in ('online', 'studying', 'finished')),
  subject    text check (subject is null or char_length(subject) <= 40),
  session_ms bigint not null default 0 check (session_ms >= 0),
  room_id    text check (room_id is null or char_length(room_id) <= 40),
  updated_at timestamptz not null default now()
);

-- Wrong-code attempts, used to slow down guessing.
create table if not exists public.code_attempts (
  id      bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists code_attempts_user_idx on public.code_attempts (user_id, at);

-- Anonymous usage events. No policies: only log_event() writes and only admin_stats() reads.
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  device_id  uuid not null,
  user_id    uuid references auth.users (id) on delete set null,
  name       text not null check (name in ('app_open', 'session_start', 'session_finish', 'car_built', 'app_installed', 'welcome_done', 'welcome_shown', 'app_interact', 'app_error')),
  created_at timestamptz not null default now()
);
create index if not exists events_created_idx on public.events (created_at);
create index if not exists events_device_idx  on public.events (device_id, created_at);
create index if not exists events_name_idx    on public.events (name, created_at);

-- Newer versions record more events (welcome_done, welcome_shown, app_interact): widen the allowed names on a table that already exists.
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check check (name in ('app_open', 'session_start', 'session_finish', 'car_built', 'app_installed', 'welcome_done', 'welcome_shown', 'app_interact', 'app_error'));

-- The first name a visitor typed in the welcome, kept against their anonymous device id so the owner can tell visitors apart.
-- Only set_visitor_name() writes it and only admin_details() reads it. It is deleted with the device's events.
create table if not exists public.visitor_names (
  device_id  uuid primary key,
  name       text not null check (char_length(name) between 1 and 30),
  updated_at timestamptz not null default now()
);
alter table public.visitor_names enable row level security;

-- Accounts allowed to open the owner dashboard.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- One private copy of each signed-in student's study data. `rev` goes up by one on every save, so two devices saving at the same
-- moment can't overwrite each other: the second one is told to merge first.
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  doc        jsonb not null,
  rev        bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.admins enable row level security;
alter table public.user_data enable row level security;

alter table public.profiles      enable row level security;
alter table public.friendships   enable row level security;
alter table public.presence      enable row level security;
alter table public.code_attempts enable row level security;

-- A signed-in user may read their own profile row (name, code, sharing flags). Nothing else is exposed.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());

-- ---------------------------------------------------------------- upgrade from the earlier version

-- Old requests are gone: anything still pending is dropped.
delete from public.friendships where status = 'pending';

-- Old 8-character codes become 6-digit codes.
alter table public.profiles drop constraint if exists profiles_friend_code_check;
do $$
declare
  r record;
  c text;
begin
  for r in select id from public.profiles where friend_code !~ '^[0-9]{6}$' loop
    loop
      c := lpad(floor(random() * 1000000)::int::text, 6, '0');
      exit when not exists (select 1 from public.profiles where friend_code = c);
    end loop;
    update public.profiles set friend_code = c where id = r.id;
  end loop;
end $$;
alter table public.profiles add constraint profiles_friend_code_check check (friend_code ~ '^[0-9]{6}$');

drop function if exists public.send_friend_request(text);
drop function if exists public.respond_friend_request(uuid, boolean);
drop function if exists public.list_friend_requests();

-- ---------------------------------------------------------------- functions

-- A fresh 6-digit code nobody else is using.
create or replace function public.new_friend_code()
returns text
language plpgsql set search_path = public as $$
declare c text;
begin
  loop
    c := lpad(floor(random() * 1000000)::int::text, 6, '0');
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end $$;

-- Create or rename my profile. Generates my friend code on first call.
create or replace function public.ensure_profile(p_name text)
returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  uid  uuid := auth.uid();
  name text := btrim(coalesce(p_name, ''));
  prof public.profiles;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if char_length(name) < 1 or char_length(name) > 30 then
    raise exception 'Name must be 1 to 30 characters';
  end if;

  select * into prof from public.profiles where id = uid;
  if found then
    update public.profiles set display_name = name where id = uid returning * into prof;
    return prof;
  end if;

  loop
    begin
      insert into public.profiles (id, display_name, friend_code)
      values (uid, name, public.new_friend_code())
      returning * into prof;
      return prof;
    exception when unique_violation then
      select * into prof from public.profiles where id = uid;
      if found then return prof; end if; -- raced with myself; otherwise a code clash, so try again
    end;
  end loop;
end $$;

-- Replace my friend code (e.g. if it was shared with someone I'd rather not have). Existing friends stay.
create or replace function public.regenerate_friend_code()
returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   text;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  c := public.new_friend_code();
  update public.profiles set friend_code = c where id = uid;
  if not found then raise exception 'Create your profile first'; end if;
  return c;
end $$;

-- Turn sharing on or off. Turning it off removes my presence immediately.
create or replace function public.set_sharing(p_presence boolean, p_subject boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.profiles
     set share_presence = p_presence,
         share_subject  = p_presence and p_subject
   where id = uid;
  if not found then raise exception 'Create your profile first'; end if;
  if not p_presence then
    delete from public.presence where user_id = uid;
  elsif not p_subject then
    update public.presence set subject = null where user_id = uid;
  end if;
end $$;

-- Publish my status. Ignored unless I switched sharing on; the subject is dropped unless I share it.
create or replace function public.set_presence(p_state text, p_subject text, p_session_ms bigint, p_room text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  uid  uuid := auth.uid();
  prof public.profiles;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into prof from public.profiles where id = uid;
  if not found or not prof.share_presence then return; end if;
  if p_state not in ('online', 'studying', 'finished') then raise exception 'Bad state'; end if;

  insert into public.presence (user_id, state, subject, session_ms, room_id, updated_at)
  values (
    uid,
    p_state,
    case when prof.share_subject then left(nullif(btrim(p_subject), ''), 40) else null end,
    greatest(coalesce(p_session_ms, 0), 0),
    left(nullif(btrim(p_room), ''), 40),
    now()
  )
  on conflict (user_id) do update
    set state = excluded.state,
        subject = excluded.subject,
        session_ms = excluded.session_ms,
        room_id = excluded.room_id,
        updated_at = now();
end $$;

create or replace function public.clear_presence()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.presence where user_id = auth.uid();
end $$;

-- Add a friend by typing their code. Friendship is immediate and mutual.
-- Returns {"status": "added" | "already" | "not_found" | "self" | "limited", "name": "..."}.
-- (Wrong guesses return a status instead of raising, so the attempt is still recorded.)
create or replace function public.add_friend_by_code(p_code text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid    uuid := auth.uid();
  code   text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
  target public.profiles;
  recent int;
  f      public.friendships;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'Create your profile first';
  end if;

  delete from public.code_attempts where at < now() - interval '1 day';
  select count(*) into recent from public.code_attempts where user_id = uid and at > now() - interval '1 hour';
  if recent >= 8 then return jsonb_build_object('status', 'limited'); end if;

  select * into target from public.profiles where friend_code = code;
  if not found then
    insert into public.code_attempts (user_id) values (uid);
    return jsonb_build_object('status', 'not_found');
  end if;
  if target.id = uid then return jsonb_build_object('status', 'self'); end if;

  select * into f from public.friendships
   where (requester = uid and addressee = target.id) or (requester = target.id and addressee = uid);
  if found then
    if f.status <> 'accepted' then
      update public.friendships set status = 'accepted' where id = f.id;
      return jsonb_build_object('status', 'added', 'name', target.display_name);
    end if;
    return jsonb_build_object('status', 'already', 'name', target.display_name);
  end if;

  insert into public.friendships (requester, addressee, status) values (uid, target.id, 'accepted');
  return jsonb_build_object('status', 'added', 'name', target.display_name);
end $$;

-- Remove a friend (either side can).
create or replace function public.remove_friendship(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.friendships where id = p_id and (requester = uid or addressee = uid);
end $$;

-- My friends with their presence (only when they chose to share it).
create or replace function public.list_friends()
returns table (
  friendship_id uuid,
  friend_id     uuid,
  display_name  text,
  state         text,
  subject       text,
  session_ms    bigint,
  room_id       text,
  updated_at    timestamptz
)
language plpgsql security definer stable set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  return query
    select f.id, p.id, p.display_name, pr.state, pr.subject, pr.session_ms, pr.room_id, pr.updated_at
      from public.friendships f
      join public.profiles p on p.id = case when f.requester = uid then f.addressee else f.requester end
      left join public.presence pr on pr.user_id = p.id and p.share_presence
     where f.status = 'accepted' and (f.requester = uid or f.addressee = uid)
     order by p.display_name;
end $$;

-- Delete everything I have stored in the cloud (profile, friendships, presence, usage events tied to my account).
create or replace function public.delete_my_data()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.profiles where id = auth.uid();
  delete from public.events where user_id = auth.uid();
  delete from public.push_subscriptions where user_id = auth.uid();
end $$;

-- Delete my whole account: the sign-in itself, and with it everything that hangs off it. The profile, friendships, presence, likes, cheers,
-- league entries, private study copy, push subscriptions and any owner entry all go through their "on delete cascade" links. Two tables only
-- point at the account loosely ("on delete set null"), so their rows are removed here first. Usage counts that were never tied to an account
-- carry only a random device id and are not touched (the app asks the server to forget this device separately).
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.events where user_id = uid;
  delete from public.timer_events where user_id = uid;
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------- usage counts and owner dashboard

-- Record one anonymous event. Anyone with the public key may call it, so it is strict: a fixed list of event names,
-- a daily cap per device, and repeats of "opened the app" within 30 minutes are ignored.
create or replace function public.log_event(p_device uuid, p_name text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_device is null or p_name is null
     or p_name not in ('app_open', 'session_start', 'session_finish', 'car_built', 'app_installed', 'welcome_done', 'welcome_shown', 'app_interact', 'app_error') then
    return;
  end if;
  if (select count(*) from public.events where device_id = p_device and created_at > now() - interval '1 day') >= 150 then
    return;
  end if;
  if p_name = 'app_open' and exists (
       select 1 from public.events where device_id = p_device and name = 'app_open' and created_at > now() - interval '30 minutes') then
    return;
  end if;
  if p_name = 'app_installed' and exists (select 1 from public.events where device_id = p_device and name = 'app_installed') then
    return;
  end if;
  -- A crash screen is worth knowing about, but one note an hour per device is plenty.
  if p_name = 'app_error' and exists (
       select 1 from public.events where device_id = p_device and name = 'app_error' and created_at > now() - interval '1 hour') then
    return;
  end if;
  -- "Touched the app" and "opened the welcome" only need saying once in a while, not on every visit.
  if p_name in ('app_interact', 'welcome_shown') and exists (
       select 1 from public.events where device_id = p_device and name = p_name and created_at > now() - interval '12 hours') then
    return;
  end if;
  insert into public.events (device_id, user_id, name) values (p_device, auth.uid(), p_name);
  -- Keep the table small: forget events older than about 13 months (done now and then, not on every call).
  if random() < 0.01 then
    delete from public.events where created_at < now() - interval '400 days';
  end if;
end $$;

-- Delete every event recorded for one device (used when someone switches usage counts off).
create or replace function public.forget_device(p_device uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_device is null then return; end if;
  delete from public.events where device_id = p_device;
  delete from public.visitor_names where device_id = p_device;
  delete from public.timer_events where device_id = p_device;
end $$;

-- Record the first name a visitor typed in the welcome. Anyone with the public key may call it, so it is strict: the device must already
-- have sent events, the name is trimmed to 30 characters, and a name can change at most once a minute.
create or replace function public.set_visitor_name(p_device uuid, p_name text)
returns void
language plpgsql security definer set search_path = public as $$
declare n text := left(btrim(coalesce(p_name, '')), 30);
begin
  if p_device is null or n = '' then return; end if;
  if not exists (select 1 from public.events where device_id = p_device) then return; end if;
  insert into public.visitor_names (device_id, name) values (p_device, n)
  on conflict (device_id) do update set name = excluded.name, updated_at = now()
   where public.visitor_names.updated_at < now() - interval '1 minute';
  if random() < 0.01 then
    delete from public.visitor_names where updated_at < now() - interval '400 days';
  end if;
end $$;

-- Is the signed-in account the owner?
create or replace function public.is_admin()
returns boolean
language sql security definer stable set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Totals for the owner dashboard, as one JSON document. Owner only. Days are counted in the owner's time zone.
create or replace function public.admin_stats(p_tz text default 'UTC')
returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare
  tz     text := coalesce(nullif(btrim(p_tz), ''), 'UTC');
  today  date;
  result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  begin
    perform now() at time zone tz;
  exception when others then
    tz := 'UTC';
  end;
  today := (now() at time zone tz)::date;

  select jsonb_build_object(
    'generated_at', now(),
    'tz', tz,
    'tracking_since', (select min(created_at) from public.events),
    'overview', jsonb_build_object(
      'visitors_total',     (select count(distinct device_id) from public.events where name = 'app_open'),
      'visitors_today',     (select count(distinct device_id) from public.events where name = 'app_open' and (created_at at time zone tz)::date = today),
      'visitors_7d',        (select count(distinct device_id) from public.events where name = 'app_open' and created_at > now() - interval '7 days'),
      'visitors_30d',       (select count(distinct device_id) from public.events where name = 'app_open' and created_at > now() - interval '30 days'),
      'returning_visitors', (select count(*) from (
                               select device_id from public.events where name = 'app_open'
                               group by device_id having count(distinct (created_at at time zone tz)::date) >= 2) r),
      'installed',          (select count(distinct device_id) from public.events where name = 'app_installed'),
      'started_studying',   (select count(distinct device_id) from public.events where name = 'session_start'),
      'finished_session',   (select count(distinct device_id) from public.events where name = 'session_finish'),
      'welcomed',           (select count(distinct device_id) from public.events where name = 'welcome_done'),
      'interacted',         (select count(distinct device_id) from public.events where name = 'app_interact'),
      'welcome_shown',      (select count(distinct device_id) from public.events where name = 'welcome_shown'),
      'crashes_7d',         (select count(*) from public.events where name = 'app_error' and created_at > now() - interval '7 days'),
      'sessions_started',   (select count(*) from public.events where name = 'session_start'),
      'sessions_finished',  (select count(*) from public.events where name = 'session_finish'),
      'cars_built',         (select count(*) from public.events where name = 'car_built'),
      'signed_in_devices',  (select count(distinct device_id) from public.events where user_id is not null),
      'friend_devices',     (select count(distinct e.device_id) from public.events e
                              where e.user_id is not null and exists (
                                select 1 from public.friendships f
                                 where f.status = 'accepted' and (f.requester = e.user_id or f.addressee = e.user_id)))
    ),
    'accounts', jsonb_build_object(
      'total',          (select count(*) from auth.users),
      'confirmed',      (select count(*) from auth.users where email_confirmed_at is not null),
      'named',          (select count(*) from public.profiles),
      'with_friends',   (select count(*) from public.profiles p
                          where exists (select 1 from public.friendships f
                                         where f.status = 'accepted' and (f.requester = p.id or f.addressee = p.id))),
      'friendships',    (select count(*) from public.friendships where status = 'accepted'),
      'sharing_status', (select count(*) from public.profiles where share_presence),
      'sharing_subject',(select count(*) from public.profiles where share_subject),
      'sharing_showcase',(select count(*) from public.profiles where share_garage),
      'showcase_published',(select count(*) from public.showcase),
      'league_members', (select count(*) from public.league_members),
      'league_active',  (select count(distinct user_id) from public.league_entries where week_start >= to_char(date_trunc('week', now() at time zone 'utc'), 'YYYY-MM-DD') and cells > 0),
      'car_likes',      (select count(*) from public.car_likes),
      'cars_liked',     (select count(*) from (select distinct owner_id, car_id from public.car_likes) x),
      'cheers',         (select count(*) from public.cheers),
      'signups_7d',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
      'recent', (select coalesce(jsonb_agg(jsonb_build_object(
                    'at', u.created_at,
                    'email', left(split_part(u.email, '@', 1), 2) || '***@' || split_part(u.email, '@', 2),
                    'confirmed', u.email_confirmed_at is not null,
                    'named', exists (select 1 from public.profiles p where p.id = u.id),
                    'friends', (select count(*) from public.friendships f
                                 where f.status = 'accepted' and (f.requester = u.id or f.addressee = u.id))
                  ) order by u.created_at desc), '[]'::jsonb)
                 from (select * from auth.users order by created_at desc limit 8) u)
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'day', d.day::text,
               'visitors', coalesce(v.visitors, 0),
               'new_visitors', coalesce(nv.n, 0),
               'started', coalesce(v.started, 0),
               'finished', coalesce(v.finished, 0),
               'signups', coalesce(s.n, 0)
             ) order by d.day), '[]'::jsonb)
        from (select (today - g)::date as day from generate_series(0, 29) g) d
        left join (
          select (created_at at time zone tz)::date as day,
                 count(distinct device_id) filter (where name = 'app_open')      as visitors,
                 count(distinct device_id) filter (where name = 'session_start') as started,
                 count(*)                  filter (where name = 'session_finish') as finished
            from public.events
           where created_at > now() - interval '32 days'
           group by 1) v on v.day = d.day
        left join (
          select first_day as day, count(*) as n
            from (select device_id, min((created_at at time zone tz)::date) as first_day
                    from public.events where name = 'app_open' group by device_id) f
           group by first_day) nv on nv.day = d.day
        left join (
          select (created_at at time zone tz)::date as day, count(*) as n
            from auth.users where created_at > now() - interval '32 days' group by 1) s on s.day = d.day
    )
  ) into result;

  return result;
end $$;

-- The owner's detailed view: every account (full email, name, friend code, sign-up and last sign-in, what it shares, how much it has done),
-- the latest activity, when people use the app, popular cars, friend counts and the weekly league. Owner only, read only.
-- It reads usage events, profiles, friendships and the shared showcase. It does NOT read user_data (the private copy of study
-- sessions, subjects and notes), so nothing a student typed, and no study time that was not already shared with friends, is shown.
create or replace function public.admin_details(p_tz text default 'UTC')
returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare
  tz     text := coalesce(nullif(btrim(p_tz), ''), 'UTC');
  today  date;
  wk     text;
  result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  begin
    perform now() at time zone tz;
  exception when others then
    tz := 'UTC';
  end;
  today := (now() at time zone tz)::date;
  wk := date_trunc('week', now() at time zone tz)::date::text;

  select jsonb_build_object(
    'generated_at', now(),
    'tz', tz,
    'this_week', wk,
    'events_total', (select count(*) from public.events),
    'events_24h',   (select count(*) from public.events where created_at > now() - interval '1 day'),
    'devices_total',(select count(distinct device_id) from public.events),
    'events_by_name', (select coalesce(jsonb_object_agg(name, n), '{}'::jsonb) from (select name, count(*) n from public.events group by name) e),

    'people', (
      select coalesce(jsonb_agg(x.p order by x.created desc), '[]'::jsonb) from (
        select u.created_at as created, jsonb_build_object(
          'id', u.id,
          'email', u.email,
          'created_at', u.created_at,
          'last_sign_in_at', u.last_sign_in_at,
          'confirmed', u.email_confirmed_at is not null,
          'name', pr.display_name,
          'friend_code', pr.friend_code,
          'share_status', coalesce(pr.share_presence, false),
          'share_subject', coalesce(pr.share_subject, false),
          'share_hive', coalesce(pr.share_garage, false),
          'friends', (select count(*) from public.friendships f
                       where f.status = 'accepted' and (f.requester = u.id or f.addressee = u.id)),
          'pending', (select count(*) from public.friendships f
                       where f.status = 'pending' and (f.requester = u.id or f.addressee = u.id)),
          'devices', (select count(distinct e.device_id) from public.events e where e.user_id = u.id),
          'last_active', (select max(e.created_at) from public.events e where e.user_id = u.id),
          'opens', (select count(*) from public.events e where e.user_id = u.id and e.name = 'app_open'),
          'sessions_started', (select count(*) from public.events e where e.user_id = u.id and e.name = 'session_start'),
          'sessions_finished', (select count(*) from public.events e where e.user_id = u.id and e.name = 'session_finish'),
          'cars_built_events', (select count(*) from public.events e where e.user_id = u.id and e.name = 'car_built'),
          'active_days', (select count(distinct (e.created_at at time zone tz)::date) from public.events e where e.user_id = u.id),
          'cells', sc.cells,
          'week_cells', case when sc.week_start is null then null when sc.week_start = wk then sc.week_cells else 0 end,
          'cars', case when sc.user_id is null then null else jsonb_array_length(sc.cars) end,
          'showcase_at', sc.updated_at,
          'likes_received', (select count(*) from public.car_likes l where l.owner_id = u.id),
          'cheers_received', (select count(*) from public.cheers c where c.to_user = u.id),
          'synced', exists (select 1 from public.user_data d where d.user_id = u.id)
        ) as p
        from auth.users u
        left join public.profiles pr on pr.id = u.id
        left join public.showcase sc on sc.user_id = u.id
        order by u.created_at desc
        limit 1000
      ) x
    ),

    'activity', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'at', e.created_at,
               'name', e.name,
               'email', u.email,
               'person', pr.display_name,
               'device', left(e.device_id::text, 8)
             ) order by e.created_at desc), '[]'::jsonb)
        from (select * from public.events order by created_at desc limit 80) e
        left join auth.users u on u.id = e.user_id
        left join public.profiles pr on pr.id = e.user_id
    ),

    'by_hour', (
      select coalesce(jsonb_agg(coalesce(h.n, 0) order by g.hr), '[]'::jsonb)
        from generate_series(0, 23) g(hr)
        left join (select extract(hour from created_at at time zone tz)::int hr, count(*) n
                     from public.events where name = 'session_start' and created_at > now() - interval '60 days' group by 1) h on h.hr = g.hr
    ),
    'by_weekday', (
      select coalesce(jsonb_agg(coalesce(w.n, 0) order by g.d), '[]'::jsonb)
        from generate_series(1, 7) g(d)
        left join (select extract(isodow from created_at at time zone tz)::int d, count(*) n
                     from public.events where name = 'session_start' and created_at > now() - interval '60 days' group by 1) w on w.d = g.d
    ),

    'retention', (
      with first as (select device_id, min((created_at at time zone tz)::date) d0 from public.events where name = 'app_open' group by device_id),
           days as (select distinct device_id, (created_at at time zone tz)::date d from public.events where name = 'app_open')
      select jsonb_build_object(
        'day1_eligible', (select count(*) from first where d0 <= today - 1),
        'day1_back',     (select count(*) from first f where f.d0 <= today - 1
                           and exists (select 1 from days x where x.device_id = f.device_id and x.d = f.d0 + 1)),
        'week_eligible', (select count(*) from first where d0 <= today - 7),
        'week_back',     (select count(*) from first f where f.d0 <= today - 7
                           and exists (select 1 from days x where x.device_id = f.device_id and x.d > f.d0 and x.d <= f.d0 + 7)),
        'active_today',  (select count(distinct device_id) from days where d = today),
        'active_7d',     (select count(distinct device_id) from days where d > today - 7),
        'active_30d',    (select count(distinct device_id) from days where d > today - 30),
        'users_7d',      (select count(distinct user_id) from public.events where user_id is not null and created_at > now() - interval '7 days'),
        'users_30d',     (select count(distinct user_id) from public.events where user_id is not null and created_at > now() - interval '30 days')
      )
    ),

    'cars', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'owners', c.owners, 'likes', coalesce(l.n, 0)) order by c.owners desc, coalesce(l.n, 0) desc), '[]'::jsonb)
        from (select car->>'id' as id, count(*) as owners from public.showcase s, jsonb_array_elements(s.cars) car group by 1) c
        left join (select car_id, count(*) as n from public.car_likes group by 1) l on l.car_id = c.id
    ),

    'friend_counts', (
      select coalesce(jsonb_object_agg(z.k, z.n), '{}'::jsonb) from (
        select case when f.n >= 5 then '5+' else f.n::text end as k, count(*) as n from (
          select p.id, (select count(*) from public.friendships fr
                         where fr.status = 'accepted' and (fr.requester = p.id or fr.addressee = p.id)) as n
            from public.profiles p) f group by 1) z
    ),
    'pending_requests', (select count(*) from public.friendships where status = 'pending'),

    'visitors', (
      select coalesce(jsonb_agg(x.v order by x.last_seen desc), '[]'::jsonb) from (
        select d.last_seen, jsonb_build_object(
          'device', left(d.device_id::text, 8),
          'name', vn.name,
          'email', (select u.email from auth.users u where u.id = d.user_id),
          'first_seen', d.first_seen,
          'last_seen', d.last_seen,
          'opens', d.opens,
          'sessions_started', d.started,
          'sessions_finished', d.finished,
          'cars_built', d.cars,
          'installed', d.installed,
          'welcomed', d.welcomed,
          'active_days', d.active_days
        ) as v
        from (
          select e.device_id,
                 (array_agg(e.user_id order by e.created_at desc) filter (where e.user_id is not null))[1] as user_id,
                 min(e.created_at) as first_seen,
                 max(e.created_at) as last_seen,
                 count(*) filter (where e.name = 'app_open') as opens,
                 count(*) filter (where e.name = 'session_start') as started,
                 count(*) filter (where e.name = 'session_finish') as finished,
                 count(*) filter (where e.name = 'car_built') as cars,
                 bool_or(e.name = 'app_installed') as installed,
                 bool_or(e.name = 'welcome_done') as welcomed,
                 count(distinct (e.created_at at time zone tz)::date) as active_days
            from public.events e
           group by e.device_id
           order by max(e.created_at) desc
           limit 500
        ) d
        left join public.visitor_names vn on vn.device_id = d.device_id
      ) x
    ),
    'visitors_named', (select count(*) from public.visitor_names),
    'push_subscribers', (select count(*) from public.push_subscriptions)
  ) into result;

  return result;
end $$;

-- ---------------------------------------------------------------- push reminders
--
-- A student who turns on study reminders gives the browser's push address to this table, together with the hour they asked for, their
-- first name, their streak and the last day they studied. A scheduled job (the send-reminders Edge Function, see docs/FRIENDS_SETUP.md)
-- sends one short notification a day at that hour if they haven't studied yet. Nothing about what they study is kept.
-- Only these functions and the service-role job can touch the table.
create table if not exists public.push_subscriptions (
  endpoint       text primary key check (char_length(endpoint) between 20 and 700 and endpoint like 'https://%'),
  p256dh         text not null check (char_length(p256dh) between 20 and 200),
  auth           text not null check (char_length(auth) between 8 and 100),
  user_id        uuid references auth.users (id) on delete cascade,
  tz_offset_min  integer not null default 0 check (tz_offset_min between -840 and 840),
  remind_hour    integer not null default 18 check (remind_hour between 0 and 23),
  name           text not null default '' check (char_length(name) <= 30),
  streak         integer not null default 0 check (streak between 0 and 10000),
  freezes        integer not null default 0 check (freezes between 0 and 10),
  last_study_day text not null default '' check (last_study_day = '' or last_study_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  last_sent_day  text not null default '' check (last_sent_day = '' or last_sent_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
-- The send-reminders job runs as the service role and reads and tidies this table, so it needs rights on it. The app (anon and signed-in users) gets none:
-- it only ever goes through save_push_state() and remove_push_subscription().
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;

-- Register this device for reminders, or refresh what the reminder needs. Open to anyone with the public key (students need no account),
-- so every value is checked by the table, and the endpoint is the key: a device only ever updates its own row.
create or replace function public.save_push_state(
  p_endpoint text, p_p256dh text, p_auth text, p_tz_offset integer, p_hour integer,
  p_name text, p_streak integer, p_freezes integer, p_last_study text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint is null or p_p256dh is null or p_auth is null then return; end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth, user_id, tz_offset_min, remind_hour, name, streak, freezes, last_study_day)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(),
          least(greatest(coalesce(p_tz_offset, 0), -840), 840),
          least(greatest(coalesce(p_hour, 18), 0), 23),
          left(btrim(coalesce(p_name, '')), 30),
          least(greatest(coalesce(p_streak, 0), 0), 10000),
          least(greatest(coalesce(p_freezes, 0), 0), 10),
          case when coalesce(p_last_study, '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then p_last_study else '' end)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth,
        user_id = coalesce(excluded.user_id, public.push_subscriptions.user_id),
        tz_offset_min = excluded.tz_offset_min, remind_hour = excluded.remind_hour, name = excluded.name,
        streak = excluded.streak, freezes = excluded.freezes, last_study_day = excluded.last_study_day, updated_at = now();
end $$;

-- Stop reminders for a device.
create or replace function public.remove_push_subscription(p_endpoint text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint is null then return; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

-- ---------------------------------------------------------------- invite rewards
--
-- When someone new joins through a friend's invite, both get spare honey. A friendship counts as an invite when the person who typed the
-- code had made their account in the 14 days before. This lists those friendships for the signed-in student (the oldest five, which is
-- all that pays), so the app can offer each reward once. The reward itself is collected on the student's own device.
create or replace function public.my_referrals()
returns table (friendship_id uuid, friend_name text, joined_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  return query
    select f.id, p.display_name, f.created_at
      from public.friendships f
      join public.profiles rq on rq.id = f.requester
      join public.profiles p on p.id = case when f.requester = uid then f.addressee else f.requester end
     where f.status = 'accepted'
       and (f.requester = uid or f.addressee = uid)
       and f.created_at - rq.created_at <= interval '14 days'
     order by f.created_at
     limit 5;
end $$;

-- ---------------------------------------------------------------- study data sync

-- My saved study data. If I pass the revision I already hold and nothing changed, the (large) document is left out.
create or replace function public.sync_get(p_since bigint default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.user_data;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into r from public.user_data where user_id = auth.uid();
  if not found then return jsonb_build_object('rev', 0, 'doc', null); end if;
  if p_since is not null and p_since = r.rev then return jsonb_build_object('rev', r.rev, 'unchanged', true); end if;
  return jsonb_build_object('rev', r.rev, 'doc', r.doc);
end $$;

-- Save my study data. Works only if nobody saved since revision p_base_rev (0 = nothing saved yet); otherwise says 'conflict'
-- so the app merges and tries again.
create or replace function public.sync_put(p_doc jsonb, p_base_rev bigint)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cur public.user_data;
  new_rev bigint;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_doc is null or jsonb_typeof(p_doc) <> 'object' then raise exception 'Nothing to save'; end if;
  if octet_length(p_doc::text) > 6000000 then raise exception 'Your study history is too large to sync.'; end if;

  select * into cur from public.user_data where user_id = auth.uid() for update;
  if not found then
    if coalesce(p_base_rev, 0) <> 0 then return jsonb_build_object('status', 'conflict', 'rev', 0); end if;
    insert into public.user_data (user_id, doc) values (auth.uid(), p_doc)
      on conflict (user_id) do nothing
      returning rev into new_rev;
    if new_rev is null then
      select rev into new_rev from public.user_data where user_id = auth.uid();
      return jsonb_build_object('status', 'conflict', 'rev', coalesce(new_rev, 0));
    end if;
    return jsonb_build_object('status', 'ok', 'rev', new_rev);
  end if;

  if cur.rev <> coalesce(p_base_rev, -1) then return jsonb_build_object('status', 'conflict', 'rev', cur.rev); end if;
  update public.user_data set doc = p_doc, rev = cur.rev + 1, updated_at = now()
    where user_id = auth.uid()
    returning rev into new_rev;
  return jsonb_build_object('status', 'ok', 'rev', new_rev);
end $$;

-- Remove my saved study data.
create or replace function public.sync_delete()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.user_data where user_id = auth.uid();
end $$;

-- ---------------------------------------------------------------- friend profiles: hive, cars, likes and cheers
--
-- A friend can open your profile and see your honey count, your bee rank and the cars you have built, and can like a car
-- or send you a one-tap "cheer". Everything is limited to accepted friends:
--   * Sharing is on by default and has one switch (profiles.share_garage). Switching it off deletes the shared copy.
--   * The shared copy (public.showcase) holds only the honey cell count (in all and this week) and the list of built car ids. Never sessions,
--     subjects, topics or notes.
--   * Likes are one row per (car owner, car, friend). Cheers are preset (no free text) and only the latest one from each
--     friend is kept, so there is nothing to moderate and almost no storage.

alter table public.profiles add column if not exists share_garage boolean not null default true;

create table if not exists public.showcase (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  cells      integer not null default 0 check (cells >= 0),
  cars       jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- The weekly league: this week's honey cells, and which week (its Monday) that is. Nothing else is added.
alter table public.showcase add column if not exists week_start text check (week_start is null or week_start ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
alter table public.showcase add column if not exists week_cells integer not null default 0 check (week_cells >= 0);

create table if not exists public.car_likes (
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  car_id     text not null check (char_length(car_id) between 1 and 40),
  liker_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, car_id, liker_id)
);
create index if not exists car_likes_liker_idx on public.car_likes (liker_id);

create table if not exists public.cheers (
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('nice', 'keep_going', 'fire')),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user)
);
create index if not exists cheers_to_idx on public.cheers (to_user, created_at);

alter table public.showcase  enable row level security;
alter table public.car_likes enable row level security;
alter table public.cheers    enable row level security;

-- Internal: are these two accounts friends? Not callable from the app.
create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships
     where status = 'accepted' and ((requester = a and addressee = b) or (requester = b and addressee = a))
  )
$$;

-- Turn sharing of my hive and cars on or off. Off removes the shared copy straight away.
create or replace function public.set_showcase_sharing(p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.profiles set share_garage = coalesce(p_on, false) where id = uid;
  if not found then raise exception 'Create your profile first'; end if;
  if not coalesce(p_on, false) then delete from public.showcase where user_id = uid; end if;
end $$;

-- Publish my honey count, this week's honey (for the league) and built cars. Ignored unless sharing is on.
-- Only ids and dates are kept, and the list is capped. The old two-argument version is replaced.
drop function if exists public.set_showcase(integer, jsonb);
create or replace function public.set_showcase(p_cells integer, p_cars jsonb, p_week text default null, p_week_cells integer default 0)
returns void
language plpgsql security definer set search_path = public as $$
declare
  uid   uuid := auth.uid();
  prof  public.profiles;
  clean jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into prof from public.profiles where id = uid;
  if not found or not prof.share_garage then return; end if;
  if p_cars is null or jsonb_typeof(p_cars) <> 'array' then raise exception 'Bad car list'; end if;
  if jsonb_array_length(p_cars) > 300 then raise exception 'Too many cars'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', left(e->>'id', 40),
           'at', case when (e->>'at') ~ '^[0-9]{1,15}$' then (e->>'at')::bigint else 0 end)), '[]'::jsonb)
    into clean
    from jsonb_array_elements(p_cars) e
   where jsonb_typeof(e) = 'object' and char_length(coalesce(e->>'id', '')) between 1 and 40;

  insert into public.showcase (user_id, cells, cars, week_start, week_cells, updated_at)
  values (uid, least(greatest(coalesce(p_cells, 0), 0), 10000000), clean,
          case when p_week ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then p_week else null end,
          least(greatest(coalesce(p_week_cells, 0), 0), case when p_week ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then public.league_week_cap(p_week) else 2016 end), now())
  on conflict (user_id) do update
    set cells = excluded.cells, cars = excluded.cars, week_start = excluded.week_start,
        week_cells = excluded.week_cells, updated_at = now();
end $$;

-- The weekly league table: my friends who share their hive, and the honey they have filled in week p_week (its Monday).
-- A friend whose last update was for another week has filled nothing this week as far as the app knows, so they show 0.
-- A friend who has never published this week's honey (they have not opened the latest app yet) shows null, so it is not mistaken for 0.
create or replace function public.get_league(p_week text)
returns table (friend_id uuid, name text, cells integer)
language plpgsql security definer stable set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  return query
    select p.id, p.display_name,
           case when s.week_start is null then null when s.week_start = p_week then s.week_cells else 0 end
      from public.friendships f
      join public.profiles p on p.id = case when f.requester = uid then f.addressee else f.requester end
      join public.showcase s on s.user_id = p.id
     where f.status = 'accepted' and (f.requester = uid or f.addressee = uid) and p.share_garage;
end $$;

-- ---------------------------------------------------------------- study timer events (what happened to each study session)
--
-- One row per thing that happened to a study session: it started, paused, resumed, was seen alive (a heartbeat every few minutes), a countdown
-- ran out, it was finished by hand, Hexagon asked about it after it was left behind, the student chose, it was saved, thrown away, or its
-- sync to the account worked or failed. Each row carries the session's id, so one session's story can be put back together.
--   * It is ADDITIVE. Nothing existing is changed: public.events and log_event keep working exactly as before. The only edit to an old
--     function is that forget_device now also deletes these rows, so switching usage counts off removes them too.
--   * Only ids, times, lengths and fixed words are stored. No subject, topic, notes or name. user_id is filled in by the server from the
--     sign-in (null for someone who never signed in), so anonymous and signed-in use are recorded the same way.
--   * Idempotent: the app gives every event an id (the same id for a thing that can only happen once per session), and a repeat is ignored.
--   * Sent from the app's queue, so it works offline and arrives later. created_at is when it happened on the phone; synced_at is when it arrived.
--   * Phones can send at most 800 a day each. Rows older than about 13 months are removed now and then.

create table if not exists public.timer_events (
  id                bigint generated always as identity primary key,
  event_id          uuid not null unique,
  name              text not null check (name in (
                      'study_session_started', 'study_session_paused', 'study_session_resumed', 'study_session_heartbeat',
                      'study_session_countdown_completed', 'study_session_manual_finished', 'study_session_recovery_shown',
                      'study_session_recovery_selected', 'study_session_saved', 'study_session_abandoned',
                      'study_session_sync_failed', 'study_session_sync_succeeded')),
  session_id        text not null check (char_length(session_id) between 1 and 64),
  device_id         uuid not null,
  user_id           uuid references auth.users (id) on delete set null,
  created_at        timestamptz,
  synced_at         timestamptz not null default now(),
  started_at        timestamptz,
  ended_at          timestamptz,
  timer_mode        text check (timer_mode is null or timer_mode in ('stopwatch', 'countdown', 'pomodoro')),
  planned_duration  integer check (planned_duration is null or planned_duration >= 0),
  actual_focused_duration integer check (actual_focused_duration is null or actual_focused_duration >= 0),
  end_reason        text check (end_reason is null or end_reason in ('manual_finish', 'countdown_complete', 'recovery_save', 'discarded')),
  recovery_flag     boolean,
  recovery_choice   text check (recovery_choice is null or recovery_choice in ('save', 'save_counting_away', 'continue', 'continue_counting_away', 'discard')),
  entry_point       text check (entry_point is null or entry_point in ('welcome_quick_start', 'welcome_back', 'home_subject', 'exams_subject', 'study_tab', 'another_round', 'other')),
  session_status    text check (session_status is null or session_status in ('running', 'paused', 'awaiting_completion', 'completed', 'recovered', 'abandoned')),
  last_heartbeat_at timestamptz,
  away_ms           integer check (away_ms is null or away_ms >= 0),
  duplicate_blocked boolean
);
create index if not exists timer_events_session_idx on public.timer_events (session_id);
create index if not exists timer_events_device_idx  on public.timer_events (device_id, synced_at);
create index if not exists timer_events_name_idx    on public.timer_events (name, synced_at);
alter table public.timer_events enable row level security;

-- Internal: a time sent as milliseconds since 1970, or null if it is missing or not believable (older than 60 days or more than a day ahead).
create or replace function public.timer_ms_to_ts(p text)
returns timestamptz
language sql stable set search_path = public as $$
  select case
    when p ~ '^[0-9]{10,14}$' and to_timestamp(p::bigint / 1000.0) between now() - interval '60 days' and now() + interval '1 day'
      then to_timestamp(p::bigint / 1000.0)
  end
$$;

-- Internal: a length in milliseconds, or null if it is missing or not a plain number. Capped at a week.
create or replace function public.timer_ms_to_int(p text)
returns integer
language sql immutable set search_path = public as $$
  select case when p ~ '^[0-9]{1,12}$' then least(p::bigint, 604800000)::integer end
$$;

-- Record one timer event. Unknown names, missing ids and over-the-limit calls are ignored quietly: this must never get in the way of studying.
create or replace function public.log_timer_event(p_device uuid, p_event jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_name    text;
  v_id      uuid;
  v_session text;
begin
  if p_device is null or p_event is null or jsonb_typeof(p_event) <> 'object' then return; end if;
  v_name := p_event->>'name';
  if v_name is null or v_name not in (
       'study_session_started', 'study_session_paused', 'study_session_resumed', 'study_session_heartbeat',
       'study_session_countdown_completed', 'study_session_manual_finished', 'study_session_recovery_shown',
       'study_session_recovery_selected', 'study_session_saved', 'study_session_abandoned',
       'study_session_sync_failed', 'study_session_sync_succeeded') then
    return;
  end if;
  begin
    v_id := (p_event->>'event_id')::uuid;
  exception when others then
    return;
  end;
  v_session := left(coalesce(p_event->>'session_id', ''), 64);
  if v_id is null or v_session = '' then return; end if;
  if (select count(*) from public.timer_events where device_id = p_device and synced_at > now() - interval '1 day') >= 800 then return; end if;

  insert into public.timer_events (
    event_id, name, session_id, device_id, user_id, created_at, started_at, ended_at, timer_mode, planned_duration, actual_focused_duration,
    end_reason, recovery_flag, recovery_choice, entry_point, session_status, last_heartbeat_at, away_ms, duplicate_blocked)
  values (
    v_id, v_name, v_session, p_device, auth.uid(),
    public.timer_ms_to_ts(p_event->>'created_at'),
    public.timer_ms_to_ts(p_event->>'started_at'),
    public.timer_ms_to_ts(p_event->>'ended_at'),
    case when p_event->>'timer_mode' in ('stopwatch', 'countdown', 'pomodoro') then p_event->>'timer_mode' end,
    public.timer_ms_to_int(p_event->>'planned_duration'),
    public.timer_ms_to_int(p_event->>'actual_focused_duration'),
    case when p_event->>'end_reason' in ('manual_finish', 'countdown_complete', 'recovery_save', 'discarded') then p_event->>'end_reason' end,
    case when p_event->>'recovery_flag' in ('true', 'false') then (p_event->>'recovery_flag')::boolean end,
    case when p_event->>'recovery_choice' in ('save', 'save_counting_away', 'continue', 'continue_counting_away', 'discard') then p_event->>'recovery_choice' end,
    case when p_event->>'entry_point' in ('welcome_quick_start', 'welcome_back', 'home_subject', 'exams_subject', 'study_tab', 'another_round', 'other') then p_event->>'entry_point' end,
    case when p_event->>'session_status' in ('running', 'paused', 'awaiting_completion', 'completed', 'recovered', 'abandoned') then p_event->>'session_status' end,
    public.timer_ms_to_ts(p_event->>'last_heartbeat_at'),
    public.timer_ms_to_int(p_event->>'away_ms'),
    case when p_event->>'duplicate_blocked' in ('true', 'false') then (p_event->>'duplicate_blocked')::boolean end)
  on conflict (event_id) do nothing;

  -- Keep the table small: forget rows older than about 13 months (done now and then, not on every call).
  if random() < 0.01 then
    delete from public.timer_events where synced_at < now() - interval '400 days';
  end if;
end $$;

-- ---------------------------------------------------------------- the class league (divisions, promotion and demotion)
--
-- People who join are put in groups of up to 20 in the same division. For a week (Monday to Sunday) they race on honey cells.
-- When the week closes, the top quarter of each group move up a division and the bottom quarter move down.
--   * It is opt-in: nothing exists for you until you press Join, and Leave deletes everything.
--   * What others in your group see: your name and your honey cells this week. Nothing about what you studied.
--   * Honey cells come from the app on your phone (the same as the friends table), so this is a friendly class race, not a secure contest.
--   * A week is settled lazily, the first time anyone opens the league after it has been over for six hours (UTC): no scheduled job needed.
--   * Rules (keep in step with src/lib/division.ts): movers = 0 for a group under 3, else max(1, floor(size / 4)); the top movers go up
--     only with at least 6 cells; the bottom movers go down; the first division can't go lower and the last can't go higher.
--   * Someone who doesn't open the app in a week isn't in any group that week and keeps their division.

create table if not exists public.league_members (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  division  integer not null default 0 check (division between 0 and 4),
  joined_at timestamptz not null default now()
);

create table if not exists public.league_entries (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  week_start text not null check (week_start ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  division   integer not null check (division between 0 and 4),
  group_no   integer not null check (group_no >= 1),
  cells      integer not null default 0 check (cells >= 0),
  updated_at timestamptz not null default now(),
  rank       integer,
  size       integer,
  result     text check (result is null or result in ('up', 'stay', 'down')),
  primary key (user_id, week_start)
);
-- When the app last reported, so honey can only grow about as fast as time passes.
alter table public.league_entries add column if not exists seen_at timestamptz not null default now();
create index if not exists league_entries_group_idx on public.league_entries (week_start, division, group_no);

alter table public.league_members enable row level security;
alter table public.league_entries enable row level security;

-- The most honey cells anyone could plausibly have filled in a week by now: no more than 160 a day (13 hours of focus a day) and no more than
-- non-stop focus since the week began (allowing for time zones up to 14 hours ahead of UTC), and never more than a whole week of it (2016).
-- Honey comes from the phone, so this keeps the table believable even if someone fiddles with it. Not callable from the app.
create or replace function public.league_week_cap(p_week text)
returns integer
language sql stable set search_path = public as $$
  select least(
    2016,
    160 * (1 + floor(greatest(0, extract(epoch from ((now() at time zone 'utc') - (p_week::timestamp - interval '14 hours')))) / 86400))::integer,
    (floor(greatest(0, extract(epoch from ((now() at time zone 'utc') - (p_week::timestamp - interval '14 hours')))) / 300) + 6)::integer
  )
$$;

-- Internal: close every week that has been over for six hours. Safe to call again and again. Not callable from the app.
create or replace function public.league_settle()
returns void
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  perform pg_advisory_xact_lock(884213);
  for w in
    select distinct week_start from public.league_entries
     where result is null
       and ((week_start::date + 7)::timestamp + interval '6 hours') <= (now() at time zone 'utc')
     order by week_start
  loop
    with ranked as (
      select e.user_id, e.division, e.cells,
             row_number() over (partition by e.division, e.group_no order by e.cells desc, e.updated_at asc, e.user_id) as rk,
             count(*)     over (partition by e.division, e.group_no) as n
        from public.league_entries e
       where e.week_start = w.week_start and e.result is null
    ), outcome as (
      select r.user_id, r.rk, r.n,
             case
               when r.n >= 3 and r.rk <= greatest(1, r.n / 4) and r.cells >= 6 and r.division < 4 then 'up'
               when r.n >= 3 and r.rk > r.n - greatest(1, r.n / 4) and r.division > 0 then 'down'
               else 'stay'
             end as result
        from ranked r
    ), upd as (
      update public.league_entries e
         set result = o.result, rank = o.rk, size = o.n
        from outcome o
       where e.user_id = o.user_id and e.week_start = w.week_start
      returning e.user_id, o.result
    )
    update public.league_members m
       set division = least(4, greatest(0, m.division + case u.result when 'up' then 1 when 'down' then -1 else 0 end))
      from upd u
     where u.user_id = m.user_id;
  end loop;
  -- Keep the tables small: results older than about four months are no longer shown anywhere (done now and then, not on every call).
  if random() < 0.02 then
    delete from public.league_entries where result is not null and week_start < to_char((now() at time zone 'utc')::date - 120, 'YYYY-MM-DD');
  end if;
end $$;

-- Join the class league (first division). Needs a profile.
create or replace function public.join_league()
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'Create your profile first'; end if;
  insert into public.league_members (user_id) values (uid) on conflict do nothing;
end $$;

-- Leave the class league and delete everything it holds about me.
create or replace function public.leave_league()
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.league_entries where user_id = uid;
  delete from public.league_members where user_id = uid;
end $$;

-- My league: settles any finished week, sends this week's honey (and last week's final count), and returns my group.
-- p_week is this week's Monday (YYYY-MM-DD) and p_prev_week is the one before. Returns {"joined": false} if I haven't joined.
-- "pending" is true while last week is still waiting to be settled: a new group is made as soon as it has been.
create or replace function public.league_state(p_week text, p_cells integer, p_prev_week text default null, p_prev_cells integer default 0)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid     uuid := auth.uid();
  mem     public.league_members;
  mine    public.league_entries;
  today   date := (now() at time zone 'utc')::date;
  c       integer := least(greatest(coalesce(p_cells, 0), 0), 100000);
  pc      integer := least(greatest(coalesce(p_prev_cells, 0), 0), 100000);
  grp     integer;
  pending boolean;
  prev    public.league_entries;
  cutoff  timestamp;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into mem from public.league_members where user_id = uid;
  if not found then
    return jsonb_build_object('joined', false, 'members', (select count(*) from public.league_members));
  end if;
  if p_week is null or p_week !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Bad week'; end if;
  if p_week::date < today - 8 or p_week::date > today + 1 or extract(isodow from p_week::date) <> 1 then raise exception 'Bad week'; end if;

  perform public.league_settle();
  select * into mem from public.league_members where user_id = uid; -- the division may have just changed

  -- Honey has to be believable: not more than could be filled by now, and not growing faster than time passes.
  c := least(c, public.league_week_cap(p_week));

  -- Last week's final count, until that week is settled. It can only have grown since the app last reported, at the pace of time up to the end of that week.
  if p_prev_week ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    select * into prev from public.league_entries where user_id = uid and week_start = p_prev_week and result is null;
    if found then
      cutoff := least(now() at time zone 'utc', (p_prev_week::date + 7)::timestamp + interval '14 hours');
      pc := least(pc, public.league_week_cap(p_prev_week), prev.cells + floor(greatest(0, extract(epoch from (cutoff - (prev.seen_at at time zone 'utc')))) / 300)::integer + 12);
      update public.league_entries
         set cells = case when pc <> prev.cells then pc else cells end,
             updated_at = case when pc <> prev.cells then now() else updated_at end,
             seen_at = now()
       where user_id = uid and week_start = p_prev_week and result is null;
    end if;
  end if;

  select exists (select 1 from public.league_entries where user_id = uid and week_start < p_week and result is null) into pending;
  select * into mine from public.league_entries where user_id = uid and week_start = p_week;

  if not found then
    if not pending then
      perform pg_advisory_xact_lock(884214);
      select g.group_no into grp
        from (select group_no, count(*) as n from public.league_entries
               where week_start = p_week and division = mem.division group by group_no) g
       where g.n < 20
       order by g.n asc, g.group_no asc
       limit 1;
      if grp is null then
        select coalesce(max(group_no), 0) + 1 into grp from public.league_entries where week_start = p_week and division = mem.division;
      end if;
      insert into public.league_entries (user_id, week_start, division, group_no, cells)
      values (uid, p_week, mem.division, grp, c)
      on conflict (user_id, week_start) do nothing;
      select * into mine from public.league_entries where user_id = uid and week_start = p_week;
    end if;
  elsif mine.result is null then
    -- Growth is limited to the pace of time since the app last reported (a little over 12 cells an hour, plus an hour's slack).
    c := least(c, mine.cells + floor(greatest(0, extract(epoch from (now() - mine.seen_at))) / 300)::integer + 12);
    update public.league_entries
       set cells = c,
           updated_at = case when c <> cells then now() else updated_at end,
           seen_at = now()
     where user_id = uid and week_start = p_week;
  end if;

  return jsonb_build_object(
    'joined', true,
    'division', coalesce(mine.division, mem.division),
    'week', p_week,
    'pending', coalesce(pending, false) and mine.user_id is null,
    'group', case when mine.user_id is null then null else (
        select coalesce(jsonb_agg(jsonb_build_object('id', e.user_id, 'name', p.display_name, 'cells', e.cells, 'me', e.user_id = uid)
                                  order by e.cells desc, e.updated_at asc, e.user_id), '[]'::jsonb)
          from public.league_entries e
          join public.profiles p on p.id = e.user_id
         where e.week_start = p_week and e.division = mine.division and e.group_no = mine.group_no) end,
    'last', (select jsonb_build_object('week', e.week_start, 'division', e.division, 'rank', e.rank, 'size', e.size, 'result', e.result, 'cells', e.cells)
               from public.league_entries e
              where e.user_id = uid and e.result is not null
              order by e.week_start desc
              limit 1));
end $$;

-- A friend's profile: name, honey count and built cars with like counts. {"shared": false} if they keep it private.
create or replace function public.get_friend_showcase(p_friend uuid)
returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare
  uid  uuid := auth.uid();
  prof public.profiles;
  sc   public.showcase;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if not public.are_friends(uid, p_friend) then raise exception 'You are not friends with this person'; end if;
  select * into prof from public.profiles where id = p_friend;
  if not found then raise exception 'That friend was not found'; end if;
  if not prof.share_garage then
    return jsonb_build_object('name', prof.display_name, 'shared', false, 'cells', 0, 'cars', '[]'::jsonb);
  end if;
  select * into sc from public.showcase where user_id = p_friend;
  if not found then
    return jsonb_build_object('name', prof.display_name, 'shared', true, 'cells', 0, 'cars', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'name', prof.display_name,
    'shared', true,
    'cells', sc.cells,
    'cars', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c->>'id',
               'at', c->'at',
               'likes', (select count(*) from public.car_likes l where l.owner_id = p_friend and l.car_id = c->>'id'),
               'liked', exists (select 1 from public.car_likes l where l.owner_id = p_friend and l.car_id = c->>'id' and l.liker_id = uid))
             order by (c->>'at')::bigint desc)
        from jsonb_array_elements(sc.cars) c), '[]'::jsonb));
end $$;

-- Like (or unlike) a friend's car. Returns the new number of likes.
create or replace function public.like_car(p_owner uuid, p_car text, p_like boolean)
returns integer
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_owner = uid then raise exception 'You can only like your friends'' cars'; end if;
  if not public.are_friends(uid, p_owner) then raise exception 'You are not friends with this person'; end if;
  if not exists (
       select 1 from public.showcase s, jsonb_array_elements(s.cars) c
        where s.user_id = p_owner and c->>'id' = p_car) then
    raise exception 'That car is not in their garage';
  end if;
  if coalesce(p_like, true) then
    insert into public.car_likes (owner_id, car_id, liker_id) values (p_owner, p_car, uid) on conflict do nothing;
  else
    delete from public.car_likes where owner_id = p_owner and car_id = p_car and liker_id = uid;
  end if;
  return (select count(*) from public.car_likes where owner_id = p_owner and car_id = p_car)::integer;
end $$;

-- How many friends liked each of my cars.
create or replace function public.my_car_likes()
returns table (car_id text, likes bigint)
language plpgsql security definer stable set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  return query
    select l.car_id, count(*)::bigint from public.car_likes l where l.owner_id = auth.uid() group by l.car_id;
end $$;

-- Send a friend a preset cheer. Returns 'sent', or 'wait' if I just sent one (a minute apart, 30 an hour at most).
create or replace function public.send_cheer(p_to uuid, p_kind text)
returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_to = uid then raise exception 'Cheer a friend instead'; end if;
  if p_kind not in ('nice', 'keep_going', 'fire') then raise exception 'Unknown cheer'; end if;
  if not public.are_friends(uid, p_to) then raise exception 'You are not friends with this person'; end if;
  if exists (select 1 from public.cheers where from_user = uid and to_user = p_to and created_at > now() - interval '1 minute') then
    return 'wait';
  end if;
  if (select count(*) from public.cheers where from_user = uid and created_at > now() - interval '1 hour') >= 30 then
    return 'wait';
  end if;
  insert into public.cheers (from_user, to_user, kind, created_at) values (uid, p_to, p_kind, now())
  on conflict (from_user, to_user) do update set kind = excluded.kind, created_at = now();
  if random() < 0.02 then delete from public.cheers where created_at < now() - interval '3 days'; end if;
  return 'sent';
end $$;

-- Cheers sent to me in the last day, newest first.
create or replace function public.get_cheers()
returns table (from_name text, kind text, at timestamptz)
language plpgsql security definer stable set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  return query
    select p.display_name, c.kind, c.created_at
      from public.cheers c
      join public.profiles p on p.id = c.from_user
     where c.to_user = uid and c.created_at > now() - interval '1 day' and public.are_friends(uid, c.from_user)
     order by c.created_at desc
     limit 20;
end $$;

-- ---------------------------------------------------------------- permissions

revoke all on public.profiles, public.friendships, public.presence, public.code_attempts, public.events, public.admins, public.user_data from anon, authenticated;
grant select on public.profiles to authenticated; -- still limited to my own row by the policy above

revoke execute on function public.new_friend_code()                               from public, anon, authenticated;
revoke execute on function public.ensure_profile(text)                            from public, anon;
revoke execute on function public.regenerate_friend_code()                        from public, anon;
revoke execute on function public.set_sharing(boolean, boolean)                   from public, anon;
revoke execute on function public.set_presence(text, text, bigint, text)          from public, anon;
revoke execute on function public.clear_presence()                                from public, anon;
revoke execute on function public.add_friend_by_code(text)                        from public, anon;
revoke execute on function public.remove_friendship(uuid)                         from public, anon;
revoke execute on function public.list_friends()                                  from public, anon;
revoke execute on function public.delete_my_data()                                from public, anon;
revoke execute on function public.log_event(uuid, text)                           from public;
revoke all on public.timer_events from anon, authenticated;
revoke execute on function public.timer_ms_to_ts(text)                             from public, anon, authenticated;
revoke execute on function public.timer_ms_to_int(text)                            from public, anon, authenticated;
revoke execute on function public.log_timer_event(uuid, jsonb)                     from public;
revoke execute on function public.forget_device(uuid)                             from public;
revoke execute on function public.set_visitor_name(uuid, text)                     from public;
revoke execute on function public.save_push_state(text, text, text, integer, integer, text, integer, integer, text) from public;
revoke execute on function public.remove_push_subscription(text)                   from public;
revoke execute on function public.my_referrals()                                   from public, anon;
revoke execute on function public.is_admin()                                      from public, anon;
revoke execute on function public.admin_stats(text)                               from public, anon;
revoke execute on function public.admin_details(text)                             from public, anon;
revoke execute on function public.sync_get(bigint)                                from public, anon;
revoke execute on function public.sync_put(jsonb, bigint)                         from public, anon;
revoke execute on function public.sync_delete()                                   from public, anon;

grant execute on function public.ensure_profile(text)                             to authenticated;
grant execute on function public.regenerate_friend_code()                         to authenticated;
grant execute on function public.set_sharing(boolean, boolean)                    to authenticated;
grant execute on function public.set_presence(text, text, bigint, text)           to authenticated;
grant execute on function public.clear_presence()                                 to authenticated;
grant execute on function public.add_friend_by_code(text)                         to authenticated;
grant execute on function public.remove_friendship(uuid)                          to authenticated;
grant execute on function public.list_friends()                                   to authenticated;
grant execute on function public.delete_my_data()                                 to authenticated;
grant execute on function public.log_event(uuid, text)                            to anon, authenticated;
grant execute on function public.log_timer_event(uuid, jsonb)                      to anon, authenticated;
grant execute on function public.forget_device(uuid)                              to anon, authenticated;
grant execute on function public.set_visitor_name(uuid, text)                      to anon, authenticated;
grant execute on function public.save_push_state(text, text, text, integer, integer, text, integer, integer, text) to anon, authenticated;
grant execute on function public.remove_push_subscription(text)                    to anon, authenticated;
grant execute on function public.my_referrals()                                    to authenticated;
grant execute on function public.is_admin()                                       to authenticated;
grant execute on function public.admin_stats(text)                                to authenticated;
grant execute on function public.admin_details(text)                              to authenticated;
grant execute on function public.sync_get(bigint)                                 to authenticated;
grant execute on function public.sync_put(jsonb, bigint)                          to authenticated;
grant execute on function public.sync_delete()                                    to authenticated;
revoke all on public.showcase, public.car_likes, public.cheers from anon, authenticated;
revoke execute on function public.are_friends(uuid, uuid)                         from public, anon, authenticated;
revoke execute on function public.set_showcase_sharing(boolean)                   from public, anon;
revoke execute on function public.set_showcase(integer, jsonb, text, integer)       from public, anon;
revoke execute on function public.get_league(text)                                 from public, anon;
revoke execute on function public.get_friend_showcase(uuid)                       from public, anon;
revoke execute on function public.like_car(uuid, text, boolean)                   from public, anon;
revoke execute on function public.my_car_likes()                                  from public, anon;
revoke execute on function public.send_cheer(uuid, text)                          from public, anon;
revoke execute on function public.get_cheers()                                    from public, anon;
revoke all on public.league_members, public.league_entries from anon, authenticated;
revoke execute on function public.league_settle()                                 from public, anon, authenticated;
revoke execute on function public.league_week_cap(text)                           from public, anon, authenticated;
revoke execute on function public.join_league()                                   from public, anon;
revoke execute on function public.leave_league()                                  from public, anon;
revoke execute on function public.league_state(text, integer, text, integer)      from public, anon;
grant execute on function public.set_showcase_sharing(boolean)                    to authenticated;
grant execute on function public.set_showcase(integer, jsonb, text, integer)        to authenticated;
grant execute on function public.get_league(text)                                  to authenticated;
grant execute on function public.get_friend_showcase(uuid)                        to authenticated;
grant execute on function public.like_car(uuid, text, boolean)                    to authenticated;
grant execute on function public.my_car_likes()                                   to authenticated;
grant execute on function public.send_cheer(uuid, text)                           to authenticated;
grant execute on function public.get_cheers()                                     to authenticated;
grant execute on function public.join_league()                                    to authenticated;
grant execute on function public.leave_league()                                   to authenticated;
grant execute on function public.league_state(text, integer, text, integer)       to authenticated;

-- ---------------------------------------------------------------- make yourself the owner (run once, separately)
-- Replace the address with the email of the account you sign in with, then run just this statement.
-- (It is commented out here so the script never gives anyone access by accident.)
--
-- insert into public.admins (user_id)
-- select id from auth.users where lower(email) = lower('YOUR-EMAIL@example.com')
-- on conflict do nothing;
