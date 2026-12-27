import { strToU8, zipSync } from 'fflate';

import { BackupError, decodeBackup, encodeBackup, mergeBackup, type Insert } from '@/db/backup';
import { ENTRY_KINDS, type Entries, type EntryKind } from '@/db/columns';
import { defaultSettings } from '@/domain';
import { createZip, openZip, ZipError, type ByteSource } from '@/services/zip';
import { aClient, aLoan, anIncome, aReading, aReceipt, aRepayment, aTrip, aVehicle, km } from '@/testing/builders';

type Lists = { [K in EntryKind]: Entries[K][] };
const empty = (): Lists => ({ vehicles: [], readings: [], clients: [], places: [], savedTrips: [], trips: [], receipts: [], income: [], loans: [], loanPayments: [] });

const bike = aVehicle('motorbike', { isDefault: true, ownRate: 5.5 });
const acme = aClient('Acme', 12);
const loan = aLoan('Ravi', 500000, { dueDate: '2027-01-15' });
const stamp = { createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
const full = (): Lists => ({
  vehicles: [bike],
  readings: [aReading(bike.id, '2026-05-01', km(12000))],
  clients: [acme],
  places: [{ id: 901, uuid: 'place-1', name: 'ऑफिस', ...stamp }],
  savedTrips: [{ id: 902, uuid: 'saved-1', startLabel: 'Home', endLabel: 'Office', purpose: 'business', distanceM: 9000, vehicleId: bike.id, clientId: acme.id, notes: '', ...stamp }],
  trips: [aTrip('2026-05-02', km(20), { vehicleId: bike.id, clientId: acme.id }), aTrip('2026-05-03', km(3))],
  receipts: [aReceipt('2026-05-02', 50000, 'fuel', { imageFile: 'photo-1.jpg', gstNumber: '27AAPFU0939F1ZV', gstMinor: 1600, vehicleId: bike.id })],
  income: [anIncome('2026-05-04', 900000, { clientId: acme.id })],
  loans: [loan],
  loanPayments: [aRepayment(loan.id, 200000)],
});

/** A phone in memory. Row numbers start elsewhere, as they would on another phone. */
function phone(lists: Lists, nextId = 5000) {
  const insert: Insert = async (kind, fields, identity) => {
    const id = nextId++;
    (lists[kind] as object[]).push({ id, ...identity, ...fields });
    return id;
  };
  return { lists, insert };
}

/** Replaces row numbers with uuids, so two phones can be compared. */
const comparable = (lists: Lists) => JSON.parse(encodeBackup(lists, defaultSettings('IN'), 'x')).entries;

describe('backup and restore', () => {
  const text = encodeBackup(full(), defaultSettings('IN'), '2026-12-27T10:00:00.000Z');

  it('gives back identical entries on an empty phone', async () => {
    const other = phone(empty());
    const result = await mergeBackup(decodeBackup(text), other.lists, other.insert);
    expect(result).toEqual({ added: 11, alreadyThere: 0 });
    expect(comparable(other.lists)).toEqual(JSON.parse(text).entries);
    expect(other.lists.trips[0].vehicleId).toBe(other.lists.vehicles[0].id);
    expect(other.lists.loanPayments[0].loanId).toBe(other.lists.loans[0].id);
    expect(decodeBackup(text).settings).toEqual(defaultSettings('IN'));
  });

  it('adds nothing twice and never changes what is there', async () => {
    const mine = full();
    mine.trips[0] = { ...mine.trips[0], uuid: JSON.parse(text).entries.trips[0].uuid, notes: 'changed since' };
    mine.trips.pop();
    const same = decodeBackup(text);
    const device = phone({ ...empty(), vehicles: mine.vehicles, clients: mine.clients, trips: mine.trips });
    const result = await mergeBackup(same, device.lists, device.insert);
    expect(result.alreadyThere).toBe(3);
    expect(device.lists.trips[0].notes).toBe('changed since');
    expect(await mergeBackup(same, device.lists, device.insert)).toEqual({ added: 0, alreadyThere: 11 });
  });

  it('keeps one usual vehicle when both phones had one', async () => {
    const device = phone({ ...empty(), vehicles: [aVehicle('car', { isDefault: true })] });
    await mergeBackup(decodeBackup(text), device.lists, device.insert);
    expect(device.lists.vehicles.filter((vehicle) => vehicle.isDefault)).toHaveLength(1);
  });

  it('refuses other files and leaves out damaged or dangerous entries', () => {
    expect(() => decodeBackup('not json')).toThrow(BackupError);
    expect(() => decodeBackup('{"hello":1}')).toThrow('not a MileSnap backup');
    expect(() => decodeBackup('{"app":"milesnap","format":99,"entries":{}}')).toThrow('newer');
    const bad = JSON.parse(text);
    bad.entries.receipts[0].imageFile = '../../databases/milesnap.db';
    bad.entries.trips[0].distanceM = -5;
    bad.entries.trips[1].date = '2026-02-31';
    bad.entries.income[0].amountMinor = 'lots';
    const decoded = decodeBackup(JSON.stringify(bad));
    expect(decoded.rejected).toBe(4);
    expect(ENTRY_KINDS.map((kind) => decoded.entries[kind].length)).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 1, 1]);
  });
});

const source = (bytes: Uint8Array): ByteSource => ({ size: bytes.length, read: async (offset, length) => bytes.slice(offset, offset + length) });

describe('zip files', () => {
  it('reads back what it wrote, one file at a time', async () => {
    const chunks: Uint8Array[] = [];
    const zip = createZip((chunk) => chunks.push(chunk));
    const photo = Uint8Array.from({ length: 300_000 }, (_, index) => (index * 7919) % 251);
    zip.add('milesnap.json', strToU8('{"ok":"₹"}'), true);
    zip.add('photos/a.jpg', photo, false);
    zip.finish();
    const entries = await openZip(source(Buffer.concat(chunks)));
    expect(entries.map((entry) => entry.name)).toEqual(['milesnap.json', 'photos/a.jpg']);
    expect(new TextDecoder().decode(await entries[0].read())).toBe('{"ok":"₹"}');
    expect(Buffer.from(await entries[1].read()).equals(Buffer.from(photo))).toBe(true);
  });

  it('reads a zip repacked by another program', async () => {
    const entries = await openZip(source(zipSync({ 'milesnap.json': strToU8('x'.repeat(5000)) }, { comment: 'packed elsewhere' })));
    expect((await entries[0].read()).length).toBe(5000);
  });

  it('refuses what is not a zip, or is cut short', async () => {
    await expect(openZip(source(strToU8('hello')))).rejects.toThrow(ZipError);
    const whole = zipSync({ a: strToU8('x'.repeat(5000)) });
    await expect(openZip(source(whole.slice(0, whole.length - 30)))).rejects.toThrow(ZipError);
  });
});
