# Optional cloud sync with Supabase (design, not implemented)

MileSnap 1.0 is offline-only: every trip and receipt lives in SQLite on the
phone and the app has no backend. This document describes how sync could be
added later without changing the local schema. Nothing here is deployed and no
Supabase project exists for the app.

## Why the local schema is already sync-ready

`src/db/schema.ts` gives every row of every table with entries (`trips`, `receipts`,
`vehicles`, `odometer_readings`, `clients`, `saved_trips`, `places`, `income`,
`loans`, `loan_payments`):

| Column | Purpose for sync |
|---|---|
| `uuid` | Stable identity across devices. The integer `id` stays local. |
| `created_at`, `updated_at` | ISO-8601 UTC timestamps written by the repositories on every insert and update. |

Distances are stored in metres and money in minor units, so no unit or
rounding conversion is needed on the server.

Two things would have to be added locally (one migration):

1. `deleted_at TEXT` on each of these tables. Deletes become tombstones so that they
   propagate, and repositories filter `WHERE deleted_at IS NULL`.
2. `synced_at TEXT` (or a `dirty INTEGER` flag) so the client knows which rows
   to push.

## Server schema

```sql
-- Run in the Supabase SQL editor. Requires Supabase Auth (auth.users).

create table public.trips (
  uuid        uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  start_label text not null default '',
  end_label   text not null default '',
  purpose     text not null check (purpose in ('business', 'personal')),
  distance_m  integer not null check (distance_m >= 0),
  duration_s  integer,
  source      text not null default 'manual' check (source in ('manual', 'gps')),
  notes       text not null default '',
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  deleted_at  timestamptz
);

create table public.receipts (
  uuid         uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date         date not null,
  merchant     text not null default '',
  amount_minor integer not null check (amount_minor >= 0),
  currency     text not null check (currency in ('USD', 'GBP', 'CAD', 'EUR', 'INR', 'AUD')),
  category     text not null check (category in ('fuel', 'meals', 'tools', 'supplies', 'software', 'other')),
  notes        text not null default '',
  image_path   text,            -- object path in the `receipts` storage bucket, not a device URI
  needs_review boolean not null default false,
  created_at   timestamptz not null,
  updated_at   timestamptz not null,
  deleted_at   timestamptz
);

-- Pull queries are "everything of mine changed since my cursor".
create index trips_user_updated    on public.trips    (user_id, updated_at);
create index receipts_user_updated on public.receipts (user_id, updated_at);

alter table public.trips    enable row level security;
alter table public.receipts enable row level security;

-- One policy per table: a signed-in user can only ever see and write their own rows.
create policy "own trips" on public.trips
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own receipts" on public.receipts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

The tables above predate vehicles, clients, saved trips, places, income and
loans. Create those the
same way: the columns of `src/db/columns.ts`, plus `user_id`, `deleted_at`, an index on
`(user_id, updated_at)` and the same policy. Three details differ from a plain copy:

- Local rows point at each other by integer id (`vehicle_id`, `client_id`, `loan_id`). Those ids
  mean nothing on another phone, so send the `uuid` of that row instead. The backup
  file already does this (`src/db/backup.ts`), and its import code can be reused.
- `trips` and `receipts` gain `vehicle_uuid` and `client_uuid`; `receipts` also gains
  `gst_number text` and `gst_minor integer`.
- The `category` check must also allow `upkeep` and `tolls`.

`ocr_text` is deliberately not synced: it is only a cache of what the scanner
read, and it can contain card digits printed on a receipt.

### Receipt images

A private storage bucket named `receipts`, with objects stored under
`<user_id>/<receipt_uuid>.jpg`:

```sql
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false);

create policy "own receipt images" on storage.objects
  for all to authenticated
  using      (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
```

Images are already compressed on the device (longest edge 1600 px, JPEG 0.7),
typically 150–400 KB each.

## Sync algorithm (last write wins)

Per table, the client keeps a `last_pulled_at` cursor in the local `settings`
key-value table.

1. **Push**: upsert every local row whose `updated_at` is newer than its
   `synced_at`, keyed by `uuid`. Upload the image first when `image_path` is
   empty.
2. **Pull**: `select * where updated_at > :last_pulled_at order by updated_at`.
   For each row, write it locally only if the server's `updated_at` is newer
   than the local copy's. Rows with `deleted_at` set are removed locally,
   together with their image file.
3. Store the largest `updated_at` seen as the new cursor.

Deductions are never synced: they are derived on each device from the trips
and the rate schedule in `src/domain/regions.ts`.

## What changes for the product if this ships

- Sign-in (Supabase Auth; email magic link or Google) becomes a new, optional
  screen. The app must keep working fully signed out.
- The privacy policy and the Play **Data safety** form must be updated: the app
  would then *collect* financial info, photos and (if a trip's place names are
  considered so) location-related text, and must offer account and data
  deletion inside the app and on the web.
- Only the publishable (anon) key may be embedded in the app. The service-role
  key never leaves the server.
- Supabase's free tier pauses idle projects and caps storage at 1 GB; receipt
  images are the cost driver, so image sync is the natural paid feature.
