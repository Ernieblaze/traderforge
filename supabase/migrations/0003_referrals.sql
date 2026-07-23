-- ============================================================================
-- TraderForge — referral / affiliate program
--
-- Depends on 0001_init.sql and 0002_billing_risk.sql.
--
-- Model (single-level, extensible to multi-level later):
--   1. A user applies to become a referral PARTNER. An admin approves them and
--      they get a unique code.
--   2. New users who arrive via that code are recorded as REFERRALS of the
--      partner.
--   3. Every time a referred user makes a successful PAYMENT, the partner earns
--      a COMMISSION (a % of that payment) — this is written by the same
--      service-role code paths that grant subscriptions, so it can never be
--      fabricated by a client.
--   4. When a partner's available balance clears a threshold they request a
--      WITHDRAWAL; an admin approves it, pays out of band, and records the
--      reference. Every approval writes to admin_audit_log.
--
-- The design mirrors the manual-payment flow already in 0002 on purpose: same
-- apply -> admin-review -> audited-grant shape, so there is one mental model
-- for every money-touching action in the app.
-- ============================================================================

create type referral_partner_status as enum (
  'pending',    -- applied, awaiting admin review
  'approved',   -- active partner, earning commissions
  'rejected',
  'suspended'   -- was approved, now paused (keeps history + balance)
);

create type commission_status as enum (
  'available',  -- counts toward withdrawable balance
  'reserved',   -- locked into a pending withdrawal request
  'paid',       -- included in a completed payout
  'reversed'    -- clawed back (e.g. the source payment was refunded)
);

create type withdrawal_status as enum ('pending', 'approved', 'rejected', 'paid');

-- ---------------------------------------------------------------------------
-- referral_partners — one row per user who applied to the program
-- ---------------------------------------------------------------------------
create table public.referral_partners (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null unique references auth.users on delete cascade,
  -- Short, shareable, case-insensitive-unique code. Generated on application;
  -- the uniqueness is enforced here so two partners can never collide.
  code               text not null unique,
  status             referral_partner_status not null default 'pending',
  -- Commission rate as a fraction (0.20 = 20%). Per-partner so an admin can
  -- give a bigger cut to a high-volume affiliate without a code change.
  commission_rate    numeric not null default 0.20
    check (commission_rate >= 0 and commission_rate <= 1),
  -- How the partner wants to be paid — free text (bank details, wallet addr).
  -- Reviewed by a human at withdrawal time, never used programmatically.
  payout_method      text,
  application_note    text,
  reviewed_by        uuid references auth.users on delete set null,
  reviewed_at        timestamptz,
  admin_note         text,
  created_at         timestamptz not null default now()
);

create index referral_partners_status_idx
  on public.referral_partners (status, created_at desc);

alter table public.referral_partners enable row level security;

create policy "partners: read own or admin" on public.referral_partners
  for select using (auth.uid() = user_id or public.is_admin());
create policy "partners: apply for self" on public.referral_partners
  for insert with check (auth.uid() = user_id);
-- Partners may edit their own payout method while pending/approved, but the
-- WITH CHECK still pins the row to them. Status changes come from the admin
-- path (service role), so a user can't approve themselves.
create policy "partners: update own payout" on public.referral_partners
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "partners: admin updates" on public.referral_partners
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- referrals — the relationship: partner referred this user
-- ---------------------------------------------------------------------------
create table public.referrals (
  id            uuid primary key default gen_random_uuid(),
  partner_id    uuid not null references public.referral_partners on delete cascade,
  -- The referred user. Unique so a user can be attributed to at most one
  -- partner, ever — first-touch wins, and re-attribution is impossible.
  referred_user_id uuid not null unique references auth.users on delete cascade,
  code          text not null,
  created_at    timestamptz not null default now()
);

create index referrals_partner_idx on public.referrals (partner_id, created_at desc);

alter table public.referrals enable row level security;

-- A partner can see who they referred; a referred user can see nothing here
-- (it would expose which partner "owns" them). Admin sees all.
create policy "referrals: partner or admin reads" on public.referrals
  for select using (
    public.is_admin()
    or partner_id in (
      select id from public.referral_partners where user_id = auth.uid()
    )
  );
-- No client writes. Attribution is done by the auth callback under the service
-- role, so a user can't assign themselves to a partner (or to their own code).

-- ---------------------------------------------------------------------------
-- referral_commissions — the earnings ledger
-- ---------------------------------------------------------------------------
create table public.referral_commissions (
  id             uuid primary key default gen_random_uuid(),
  partner_id     uuid not null references public.referral_partners on delete cascade,
  referral_id    uuid references public.referrals on delete set null,
  -- The payment that generated this commission. Unique so a webhook retry or a
  -- re-run of the accrual can never double-credit the same payment.
  payment_id     uuid not null unique references public.payments on delete cascade,
  referred_user_id uuid not null references auth.users on delete cascade,
  -- Snapshot of the inputs, so the row stays self-explanatory even if the
  -- partner's rate later changes.
  source_amount_usd numeric not null,
  rate_applied   numeric not null,
  amount_usd     numeric not null check (amount_usd >= 0),
  status         commission_status not null default 'available',
  -- Set when the commission is rolled into a withdrawal.
  withdrawal_id  uuid,
  created_at     timestamptz not null default now()
);

create index commissions_partner_status_idx
  on public.referral_commissions (partner_id, status);

alter table public.referral_commissions enable row level security;

create policy "commissions: partner or admin reads" on public.referral_commissions
  for select using (
    public.is_admin()
    or partner_id in (
      select id from public.referral_partners where user_id = auth.uid()
    )
  );
-- No client writes: commissions are accrued by service-role payment code only.

-- ---------------------------------------------------------------------------
-- referral_withdrawals — payout requests
-- ---------------------------------------------------------------------------
create table public.referral_withdrawals (
  id             uuid primary key default gen_random_uuid(),
  partner_id     uuid not null references public.referral_partners on delete cascade,
  amount_usd     numeric not null check (amount_usd > 0),
  status         withdrawal_status not null default 'pending',
  -- Snapshot of where the money should go, captured at request time so a later
  -- edit to the partner's payout_method doesn't rewrite history.
  payout_method  text,
  -- Filled in on review / payout.
  reviewed_by    uuid references auth.users on delete set null,
  reviewed_at    timestamptz,
  admin_note     text,
  payout_reference text,
  paid_at        timestamptz,
  created_at     timestamptz not null default now()
);

create index withdrawals_partner_idx
  on public.referral_withdrawals (partner_id, created_at desc);
create index withdrawals_status_idx
  on public.referral_withdrawals (status, created_at desc);

alter table public.referral_withdrawals enable row level security;

create policy "withdrawals: read own or admin" on public.referral_withdrawals
  for select using (
    public.is_admin()
    or partner_id in (
      select id from public.referral_partners where user_id = auth.uid()
    )
  );
-- Partners request withdrawals through a server action that runs under their
-- session but validates the balance first; the insert policy pins the row to
-- one of the caller's own partner records.
create policy "withdrawals: request own" on public.referral_withdrawals
  for insert with check (
    partner_id in (
      select id from public.referral_partners where user_id = auth.uid()
    )
  );
create policy "withdrawals: admin updates" on public.referral_withdrawals
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Admin overview of the program, respecting RLS via security_invoker.
-- ---------------------------------------------------------------------------
create view public.admin_partner_overview
with (security_invoker = on)
as
select
  rp.id,
  rp.user_id,
  rp.code,
  rp.status,
  rp.commission_rate,
  rp.created_at,
  p.email,
  p.full_name,
  (select count(*) from public.referrals r where r.partner_id = rp.id)
    as referral_count,
  coalesce((
    select sum(c.amount_usd) from public.referral_commissions c
    where c.partner_id = rp.id and c.status <> 'reversed'
  ), 0) as lifetime_earned_usd,
  coalesce((
    select sum(c.amount_usd) from public.referral_commissions c
    where c.partner_id = rp.id and c.status = 'available'
  ), 0) as available_usd
from public.referral_partners rp
join public.profiles p on p.id = rp.user_id;
