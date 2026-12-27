/**
 * Versioned migrations, applied in order and tracked with `PRAGMA user_version`.
 * Never edit a shipped migration; append a new one.
 *
 * Column conventions that keep a future cloud sync possible (see docs/SUPABASE_SYNC.md):
 * every row has a stable `uuid` and an `updated_at` timestamp.
 */
export const MIGRATIONS: readonly string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    date TEXT NOT NULL,
    start_label TEXT NOT NULL DEFAULT '',
    end_label TEXT NOT NULL DEFAULT '',
    purpose TEXT NOT NULL CHECK (purpose IN ('business', 'personal')),
    distance_m INTEGER NOT NULL CHECK (distance_m >= 0),
    duration_s INTEGER,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'gps')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_trips_date ON trips (date);

  CREATE TABLE IF NOT EXISTS receipts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    date TEXT NOT NULL,
    merchant TEXT NOT NULL DEFAULT '',
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency TEXT NOT NULL,
    category TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    image_uri TEXT,
    ocr_text TEXT,
    needs_review INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_receipts_date ON receipts (date);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v2: vehicles, clients, saved trips, income, GST
  `
  CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    own_rate REAL,
    is_default INTEGER NOT NULL DEFAULT 0,
    retired INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE odometer_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles (id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    reading_m INTEGER NOT NULL CHECK (reading_m >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_readings_vehicle ON odometer_readings (vehicle_id, date);

  CREATE TABLE clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    rate REAL,
    retired INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE saved_trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    start_label TEXT NOT NULL DEFAULT '',
    end_label TEXT NOT NULL DEFAULT '',
    purpose TEXT NOT NULL,
    distance_m INTEGER NOT NULL CHECK (distance_m >= 0),
    vehicle_id INTEGER REFERENCES vehicles (id) ON DELETE SET NULL,
    client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE income (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    date TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT '',
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency TEXT NOT NULL,
    client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_income_date ON income (date);

  ALTER TABLE trips ADD COLUMN vehicle_id INTEGER REFERENCES vehicles (id) ON DELETE SET NULL;
  ALTER TABLE trips ADD COLUMN client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL;
  ALTER TABLE receipts ADD COLUMN vehicle_id INTEGER REFERENCES vehicles (id) ON DELETE SET NULL;
  ALTER TABLE receipts ADD COLUMN client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL;
  ALTER TABLE receipts ADD COLUMN gst_number TEXT;
  ALTER TABLE receipts ADD COLUMN gst_minor INTEGER;

  -- Photos used to be stored with their full path, which iOS can change on an app update.
  -- Keep what follows the last slash: rtrim removes every character that is not a slash.
  UPDATE receipts
  SET image_uri = substr(image_uri, length(rtrim(image_uri, replace(image_uri, '/', ''))) + 1)
  WHERE image_uri LIKE '%/%';
  `,
  // v3: money lent and borrowed
  `
  CREATE TABLE loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    direction TEXT NOT NULL CHECK (direction IN ('lent', 'borrowed')),
    person TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency TEXT NOT NULL,
    date TEXT NOT NULL,
    due_date TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE loan_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    loan_id INTEGER NOT NULL REFERENCES loans (id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_loan_payments_loan ON loan_payments (loan_id);
  `,
];
