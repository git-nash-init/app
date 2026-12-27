import { DatabaseSync } from 'node:sqlite';

import { MIGRATIONS } from '@/db/schema';

const FOLDER = 'file:///var/mobile/Containers/Data/Application/1A2B/Documents/receipts/';

describe('database upgrade', () => {
  it('keeps every entry of the first version and shortens photo paths to file names', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATIONS[0]);
    db.exec(`INSERT INTO trips (uuid, date, start_label, end_label, purpose, distance_m, created_at, updated_at)
             VALUES ('t1', '2026-12-01', 'Home', 'Client', 'business', 12000, 'a', 'b')`);
    const add = db.prepare(`INSERT INTO receipts (uuid, date, merchant, amount_minor, currency, category, image_uri, created_at, updated_at)
                            VALUES (?, '2026-12-01', 'Shop', 500, 'USD', 'fuel', ?, 'a', 'b')`);
    add.run('r1', `${FOLDER}6f1c-22.jpg`);
    add.run('r2', null);
    add.run('r3', 'already-short.jpg');

    for (const migration of MIGRATIONS.slice(1)) db.exec(migration);

    expect(db.prepare('SELECT uuid, distance_m, vehicle_id, client_id FROM trips').all()).toEqual([
      { uuid: 't1', distance_m: 12000, vehicle_id: null, client_id: null },
    ]);
    expect(db.prepare('SELECT image_uri FROM receipts ORDER BY uuid').all()).toEqual([
      { image_uri: '6f1c-22.jpg' },
      { image_uri: null },
      { image_uri: 'already-short.jpg' },
    ]);
  });

  it('keeps trips when their vehicle or client is removed, and removes its odometer readings', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    for (const migration of MIGRATIONS) db.exec(migration);
    db.exec(`INSERT INTO vehicles (uuid, name, kind, created_at, updated_at) VALUES ('v', 'Car', 'car', 'a', 'a');
             INSERT INTO odometer_readings (uuid, vehicle_id, date, reading_m, created_at, updated_at) VALUES ('o', 1, '2026-01-01', 5, 'a', 'a');
             INSERT INTO trips (uuid, date, purpose, distance_m, vehicle_id, created_at, updated_at) VALUES ('t', '2026-01-01', 'business', 5, 1, 'a', 'a');
             DELETE FROM vehicles;`);
    expect(db.prepare('SELECT vehicle_id FROM trips').all()).toEqual([{ vehicle_id: null }]);
    expect(db.prepare('SELECT * FROM odometer_readings').all()).toEqual([]);
  });
});
