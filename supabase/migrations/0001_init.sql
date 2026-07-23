-- ============================================================================
-- TraderForge — initial schema
--
-- Apply with:  supabase db push       (or paste into the SQL editor)
--
-- Every table is owned by a user and protected by Row Level Security. The
-- policies are deliberately written as four separate statements per table
-- rather than one FOR ALL: the WITH CHECK clause on INSERT/UPDATE is what
-- stops a user from writing a row that belongs to somebody else, and folding
-- them together makes that easy to get wrong later.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type trade_side as enum ('long', 'short');
create type alert_severity as enum ('critical', 'warning', 'info');

-- Rule kinds the alert engine knows how to evaluate. Adding one here means
-- adding a matching branch in src/lib/alerts/engine.ts.
create type alert_kind as enum (
  'price_cross',   -- price crosses a level
  'rsi',           -- RSI crosses a threshold
  'ema_cross',     -- fast EMA crosses slow EMA
  'fvg',           -- a new fair value gap forms
  'order_block',   -- price mitigates (returns into) an order block
  'volume_spike'   -- volume exceeds N x its recent average
);

-- ---------------------------------------------------------------------------
-- profiles — mirrors auth.users, holds app-level settings
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users on delete cascade,
  email             text,
  full_name         text,
  avatar_url        text,
  -- Telegram numeric chat id. The user gets this by messaging our bot; see
  -- src/lib/notifications/telegram.ts for the pairing flow.
  telegram_chat_id  text,
  timezone          text not null default 'UTC',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);

-- Create the profile row automatically on signup, so the app never has to
-- handle a signed-in user with no profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- alert_rules — user-defined conditions the engine evaluates
-- ---------------------------------------------------------------------------
create table public.alert_rules (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users on delete cascade,
  name              text not null,
  symbol            text not null,
  timeframe         text not null default '1h',
  kind              alert_kind not null,
  -- Kind-specific configuration. Shape is validated in TypeScript
  -- (src/lib/alerts/rules.ts) rather than in the database, so adding a
  -- parameter to a rule kind doesn't require a migration.
  params            jsonb not null default '{}'::jsonb,
  severity          alert_severity not null default 'info',
  notify_telegram   boolean not null default false,
  enabled           boolean not null default true,
  -- Suppression window: a rule that just fired won't fire again until this
  -- many minutes have passed. Without it, a rule on a 1m timeframe would
  -- spam every candle for as long as its condition held.
  cooldown_minutes  integer not null default 60 check (cooldown_minutes >= 0),
  last_triggered_at timestamptz,
  created_at        timestamptz not null default now()
);

create index alert_rules_user_enabled_idx
  on public.alert_rules (user_id, enabled);
-- The cron job scans by symbol+timeframe so it can fetch each candle series once.
create index alert_rules_scan_idx
  on public.alert_rules (enabled, symbol, timeframe);

alter table public.alert_rules enable row level security;

create policy "alert_rules: read own" on public.alert_rules
  for select using (auth.uid() = user_id);
create policy "alert_rules: insert own" on public.alert_rules
  for insert with check (auth.uid() = user_id);
create policy "alert_rules: update own" on public.alert_rules
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alert_rules: delete own" on public.alert_rules
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- alert_events — one row per firing
-- ---------------------------------------------------------------------------
create table public.alert_events (
  id            uuid primary key default gen_random_uuid(),
  rule_id       uuid references public.alert_rules on delete set null,
  user_id       uuid not null references auth.users on delete cascade,
  symbol        text not null,
  severity      alert_severity not null default 'info',
  title         text not null,
  detail        text not null,
  price         numeric,
  -- Snapshot of the values that made the rule fire, for the "why did this
  -- trigger?" view. Keeps events readable after the rule is edited or deleted.
  context       jsonb not null default '{}'::jsonb,
  -- The candle timestamp that produced the trigger. Unique per rule so a
  -- re-run of the evaluator can't double-record the same bar.
  candle_time   timestamptz not null,
  delivered_to  text[] not null default '{}',
  read          boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (rule_id, candle_time)
);

create index alert_events_user_created_idx
  on public.alert_events (user_id, created_at desc);

alter table public.alert_events enable row level security;

create policy "alert_events: read own" on public.alert_events
  for select using (auth.uid() = user_id);
create policy "alert_events: update own" on public.alert_events
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alert_events: delete own" on public.alert_events
  for delete using (auth.uid() = user_id);
-- No INSERT policy on purpose: only the evaluator (service role, which
-- bypasses RLS) writes events. Clients must not be able to fabricate them.

-- ---------------------------------------------------------------------------
-- journal_trades
-- ---------------------------------------------------------------------------
create table public.journal_trades (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  symbol        text not null,
  side          trade_side not null,
  quantity      numeric not null check (quantity > 0),
  entry_price   numeric not null check (entry_price > 0),
  -- Null while the position is still open.
  exit_price    numeric check (exit_price > 0),
  stop_loss     numeric,
  take_profit   numeric,
  fees          numeric not null default 0,
  entry_at      timestamptz not null,
  exit_at       timestamptz,
  -- Free-text strategy label ("breakout", "FVG retest") — grouped by the
  -- insight engine to find which setups actually make money.
  setup         text,
  -- Self-reported state at entry. The single most useful column in the table:
  -- it is what turns a P&L log into a behavioral one.
  emotion       text,
  notes         text,
  tags          text[] not null default '{}',
  created_at    timestamptz not null default now(),
  constraint exit_fields_together check (
    (exit_price is null and exit_at is null)
    or (exit_price is not null and exit_at is not null)
  )
);

create index journal_trades_user_entry_idx
  on public.journal_trades (user_id, entry_at desc);

alter table public.journal_trades enable row level security;

create policy "journal_trades: read own" on public.journal_trades
  for select using (auth.uid() = user_id);
create policy "journal_trades: insert own" on public.journal_trades
  for insert with check (auth.uid() = user_id);
create policy "journal_trades: update own" on public.journal_trades
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "journal_trades: delete own" on public.journal_trades
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- journal_insights — cached output of the performance analyzer
-- ---------------------------------------------------------------------------
create table public.journal_insights (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  -- 'rules' = deterministic analyzer, 'claude' = LLM narrative on top of it.
  source        text not null default 'rules',
  headline      text not null,
  findings      jsonb not null default '[]'::jsonb,
  stats         jsonb not null default '{}'::jsonb,
  trade_count   integer not null default 0,
  generated_at  timestamptz not null default now()
);

create index journal_insights_user_generated_idx
  on public.journal_insights (user_id, generated_at desc);

alter table public.journal_insights enable row level security;

create policy "journal_insights: read own" on public.journal_insights
  for select using (auth.uid() = user_id);
create policy "journal_insights: insert own" on public.journal_insights
  for insert with check (auth.uid() = user_id);
create policy "journal_insights: delete own" on public.journal_insights
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- watchlist
-- ---------------------------------------------------------------------------
create table public.watchlist_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  symbol      text not null,
  name        text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, symbol)
);

alter table public.watchlist_items enable row level security;

create policy "watchlist: read own" on public.watchlist_items
  for select using (auth.uid() = user_id);
create policy "watchlist: insert own" on public.watchlist_items
  for insert with check (auth.uid() = user_id);
create policy "watchlist: update own" on public.watchlist_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "watchlist: delete own" on public.watchlist_items
  for delete using (auth.uid() = user_id);
