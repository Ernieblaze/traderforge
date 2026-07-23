-- ============================================================================
-- TraderForge — billing, risk settings, admin
--
-- Depends on 0001_init.sql.
--
-- The billing tables are shaped around one hard requirement: TraderForge sells
-- in USD but Paystack charges in NGN/GHS/ZAR. Every payment therefore records
-- what was actually charged (`amount_minor` + `currency`), the rate used, and
-- the resulting USD figure. Storing only a USD number makes the ledger
-- impossible to reconcile against a Paystack statement three months later.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type billing_interval as enum ('monthly', 'biannual', 'annual');

create type subscription_status as enum (
  'trialing',
  'active',
  'past_due',
  'canceled',
  'expired'
);

create type payment_provider as enum ('paystack', 'manual_usd');

create type payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');

create type manual_request_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- is_admin() — the authorization primitive for every admin policy below
--
-- Reads the role from the JWT's `app_metadata`, which users cannot edit
-- (unlike `user_metadata`). Marked STABLE so Postgres can cache it per
-- statement instead of re-evaluating it for every row scanned.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

-- Admins need to see every profile to run the user table.
create policy "profiles: admin reads all" on public.profiles
  for select using (public.is_admin());

-- ---------------------------------------------------------------------------
-- subscriptions — at most one row per user
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null unique references auth.users on delete cascade,
  -- Plan codes live in TypeScript (src/lib/billing/plans.ts), not in a table.
  -- Pricing changes are then a code review, not a data migration.
  plan_code             text not null,
  interval              billing_interval not null,
  status                subscription_status not null default 'active',
  provider              payment_provider not null,
  current_period_start  timestamptz not null default now(),
  current_period_end    timestamptz not null,
  -- What the user actually paid, in USD. May be LESS than list price when an
  -- admin approves a partial manual payment — that is a supported outcome,
  -- not an anomaly, so it has to be recorded per-subscription.
  amount_paid_usd       numeric not null default 0,
  cancel_at_period_end  boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index subscriptions_status_idx on public.subscriptions (status, current_period_end);

alter table public.subscriptions enable row level security;

create policy "subscriptions: read own or admin" on public.subscriptions
  for select using (auth.uid() = user_id or public.is_admin());
-- No client INSERT/UPDATE. Subscriptions are granted by the webhook or by an
-- admin action, both of which run under the service role. A user who could
-- write this table could grant themselves a plan.

-- ---------------------------------------------------------------------------
-- payments — the money ledger
-- ---------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users on delete cascade,
  subscription_id     uuid references public.subscriptions on delete set null,
  provider            payment_provider not null,
  -- Paystack's transaction reference. Unique so a replayed webhook can't
  -- double-credit a user; manual payments carry a generated reference.
  provider_reference  text not null unique,
  status              payment_status not null default 'pending',
  -- What was charged, in the currency's MINOR unit (kobo, cents). Integer on
  -- purpose: money in floats accumulates rounding error.
  amount_minor        bigint not null,
  currency            text not null,
  -- Rate applied at capture time, and the USD figure it produced. Both are
  -- stored so the conversion stays auditable even after rates move.
  fx_rate_to_usd      numeric,
  amount_usd          numeric not null,
  paid_at             timestamptz,
  -- Untouched provider payload, for disputes.
  raw                 jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now()
);

create index payments_user_created_idx on public.payments (user_id, created_at desc);

alter table public.payments enable row level security;

create policy "payments: read own or admin" on public.payments
  for select using (auth.uid() = user_id or public.is_admin());

-- ---------------------------------------------------------------------------
-- manual_payment_requests — the bank-transfer / USD path
--
-- The user claims they paid; an admin verifies out-of-band and approves,
-- optionally for a different amount and duration than the list plan.
-- ---------------------------------------------------------------------------
create table public.manual_payment_requests (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users on delete cascade,
  plan_code           text not null,
  interval            billing_interval not null,
  -- What the user says they sent. Never trusted — the admin sets the real
  -- figure at approval time.
  claimed_amount_usd  numeric not null check (claimed_amount_usd >= 0),
  claimed_reference   text,
  note                text,
  status              manual_request_status not null default 'pending',
  -- Filled in on review.
  reviewed_by         uuid references auth.users on delete set null,
  reviewed_at         timestamptz,
  admin_note          text,
  approved_amount_usd numeric,
  granted_days        integer,
  created_at          timestamptz not null default now()
);

create index manual_requests_status_idx
  on public.manual_payment_requests (status, created_at desc);

alter table public.manual_payment_requests enable row level security;

create policy "manual requests: read own or admin" on public.manual_payment_requests
  for select using (auth.uid() = user_id or public.is_admin());
create policy "manual requests: insert own" on public.manual_payment_requests
  for insert with check (auth.uid() = user_id);
-- Only admins may move a request out of 'pending'.
create policy "manual requests: admin updates" on public.manual_payment_requests
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- risk_settings — the inputs the risk dashboard computes from
-- ---------------------------------------------------------------------------
create table public.risk_settings (
  user_id                 uuid primary key references auth.users on delete cascade,
  account_balance         numeric not null default 0 check (account_balance >= 0),
  -- Percent of balance risked on a single idea.
  risk_per_trade_percent  numeric not null default 1
    check (risk_per_trade_percent > 0 and risk_per_trade_percent <= 100),
  daily_loss_limit_percent numeric not null default 3
    check (daily_loss_limit_percent > 0 and daily_loss_limit_percent <= 100),
  max_open_risk_percent   numeric not null default 6
    check (max_open_risk_percent > 0 and max_open_risk_percent <= 100),
  max_position_percent    numeric not null default 25
    check (max_position_percent > 0 and max_position_percent <= 100),
  updated_at              timestamptz not null default now()
);

alter table public.risk_settings enable row level security;

create policy "risk settings: read own" on public.risk_settings
  for select using (auth.uid() = user_id);
create policy "risk settings: insert own" on public.risk_settings
  for insert with check (auth.uid() = user_id);
create policy "risk settings: update own" on public.risk_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- admin_audit_log — append-only record of every override
--
-- Partial payments and hand-granted durations are exactly the decisions
-- someone will need explained months later ("why does this account have Pro
-- until March when they paid $40?"). Without this the answer is unknowable.
-- ---------------------------------------------------------------------------
create table public.admin_audit_log (
  id              uuid primary key default gen_random_uuid(),
  actor_id        uuid references auth.users on delete set null,
  actor_email     text,
  action          text not null,
  target_user_id  uuid references auth.users on delete set null,
  detail          jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

create index admin_audit_created_idx on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;

create policy "audit log: admin reads" on public.admin_audit_log
  for select using (public.is_admin());
-- Writes come from the service role only. No update or delete policy exists
-- for anyone: the log is append-only by construction.

-- ---------------------------------------------------------------------------
-- Convenience view for the admin user table.
-- security_invoker makes the view run under the *caller's* permissions, so the
-- RLS policies above still apply — without it a view silently becomes a way
-- around them.
-- ---------------------------------------------------------------------------
create view public.admin_user_overview
with (security_invoker = on)
as
select
  p.id,
  p.email,
  p.full_name,
  p.avatar_url,
  p.created_at,
  s.plan_code,
  s.interval,
  s.status as subscription_status,
  s.current_period_end,
  s.amount_paid_usd,
  s.provider,
  (select count(*) from public.journal_trades t where t.user_id = p.id) as trade_count,
  (select count(*) from public.alert_rules r where r.user_id = p.id) as rule_count
from public.profiles p
left join public.subscriptions s on s.user_id = p.id;
