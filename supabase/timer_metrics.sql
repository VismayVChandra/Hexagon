-- Study timer metrics. READ ONLY: this is one SELECT, it changes nothing. Paste it into the Supabase SQL editor to answer the questions
-- below from the timer events (public.timer_events, added by schema.sql). Days are India time. Only ids and counts are read.
--
-- Each metric means one thing, and the words are not mixed:
--   started   = a session began                       (study_session_started)
--   saved     = a session was saved and credited      (study_session_saved)
--   completed = a countdown reached zero              (study_session_countdown_completed)
--   recovered = Hexagon asked about it after it was left behind (recovery_flag on the saved event)
--   abandoned = it was thrown away on purpose         (study_session_abandoned). A session that just stops, with no saved and no abandoned
--               event, is "unresolved": it is only called that once it is older than 7 days.
-- Events marked duplicate_blocked are a second attempt to save a session that was already saved. They are counted on their own and left out of
-- every other number.
with
e as (select * from public.timer_events where coalesce(duplicate_blocked, false) = false),
s as (
  select session_id,
         (array_agg(device_id))[1] as device_id,
         bool_or(name = 'study_session_started') as started,
         bool_or(name = 'study_session_saved') as saved,
         bool_or(name = 'study_session_countdown_completed') as cd_done,
         bool_or(name = 'study_session_abandoned') as abandoned,
         max(timer_mode) as mode,
         max(entry_point) filter (where name = 'study_session_started') as entry,
         min(synced_at) filter (where name = 'study_session_started') as started_synced,
         max(actual_focused_duration) filter (where name = 'study_session_saved') as focused_ms,
         max(end_reason) filter (where name = 'study_session_saved') as end_reason,
         bool_or(recovery_flag) filter (where name = 'study_session_saved') as recovered,
         max(started_at) as started_at,
         max(ended_at) filter (where name = 'study_session_saved') as ended_at,
         max(away_ms) filter (where name = 'study_session_recovery_shown') as max_away_ms,
         bool_or(name = 'study_session_recovery_shown') as recovery_shown,
         bool_or(name = 'study_session_sync_succeeded') as sync_ok,
         bool_or(name = 'study_session_sync_failed') as sync_failed
    from e group by session_id),
first_session as (
  select distinct on (device_id) device_id, session_id, saved from s where started order by device_id, started_at nulls last, session_id),
study_days as (select device_id, count(distinct (ended_at at time zone 'Asia/Kolkata')::date) as days from s where saved and ended_at is not null group by device_id)
select ord, metric, value from (
  select 1 as ord, '1. Phones that started a study session' as metric, (select count(distinct device_id) from s where started)::text as value
  union all select 2, '2. Phones whose very first session was saved', (select count(*) from first_session where saved) || ' of ' || (select count(*) from first_session)
  union all select 3, '2b. Phones that saved at least one session', (select count(distinct device_id) from s where saved)::text
  union all select 4, '3. Sessions that ended naturally (countdown reached zero and saved)', (select count(*) from s where saved and end_reason = 'countdown_complete') || ' of ' || (select count(*) from s where saved)
  union all select 5, '4. Sessions finished by hand', (select count(*) from s where saved and end_reason = 'manual_finish') || ' of ' || (select count(*) from s where saved)
  union all select 6, '5. Sessions saved after being recovered', (select count(*) from s where saved and coalesce(recovered, false)) || ' of ' || (select count(*) from s where saved)
  union all select 7, '6. Stopwatch or Pomodoro sessions left behind for 2 hours or more (asked about on return)', (select count(*) from s where recovery_shown and mode in ('stopwatch', 'pomodoro') and max_away_ms >= 7200000) || ' sessions from ' || (select count(distinct device_id) from s where recovery_shown and mode in ('stopwatch', 'pomodoro') and max_away_ms >= 7200000) || ' phones'
  union all select 8, '6b. Saved sessions that ran over 6 hours from start to end', (select count(*) from s where saved and ended_at - started_at > interval '6 hours')::text
  union all select 9, '7. Credited focus per saved session: average / median / total (minutes)', (select coalesce(round(avg(focused_ms) / 60000.0, 1)::text, '-') || ' / ' || coalesce(round((percentile_cont(0.5) within group (order by focused_ms) / 60000.0)::numeric, 1)::text, '-') || ' / ' || coalesce(round(sum(focused_ms) / 60000.0)::text, '0') from s where saved)
  union all select 10, '8. Countdowns that reached zero', (select count(*) from s where cd_done) || ' of ' || (select count(*) from s where mode = 'countdown' and started) || ' started'
  union all select 11, '9. Phones that saved a countdown they finished', (select count(distinct device_id) from s where saved and end_reason = 'countdown_complete')::text
  union all select 12, '10. Phones that saved sessions on 2 or more different days', (select count(*) from study_days where days >= 2) || ' of ' || (select count(*) from study_days)
  union all select 13, '11. Where sessions were started from', coalesce((select string_agg(coalesce(entry, 'not recorded') || ': ' || c, ', ' order by c desc) from (select entry, count(*) as c from s where started group by entry) t), 'none yet')
  union all select 14, '12. Sessions whose sync to the account worked / failed / failed and never worked', (select count(*) from s where sync_ok) || ' / ' || (select count(*) from s where sync_failed) || ' / ' || (select count(*) from s where sync_failed and not sync_ok)
  union all select 15, '13. Sessions abandoned on purpose', (select count(*) from s where abandoned)::text
  union all select 16, '13b. Sessions still unresolved after 7 days (never saved, never abandoned)', (select count(*) from s where started and not saved and not abandoned and started_synced < now() - interval '7 days')::text
  union all select 17, '14. Second attempts to save a session that was already saved (blocked, no second reward)', (select count(*) from public.timer_events where duplicate_blocked is true)::text
  union all select 18, '14b. Sessions with more than one saved record (should be 0)', (select count(*) from (select session_id from e where name = 'study_session_saved' group by session_id having count(*) > 1) x)::text
) t order by ord;
