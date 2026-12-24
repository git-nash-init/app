import type { CurrencyCode, Receipt, ReceiptCategory, ReceiptInput } from '@/domain/types';

import { getDb, newUuid, nowIso } from './client';

interface ReceiptRow {
  id: number;
  uuid: string;
  date: string;
  merchant: string;
  amount_minor: number;
  currency: string;
  category: string;
  notes: string;
  image_uri: string | null;
  ocr_text: string | null;
  needs_review: number;
  created_at: string;
  updated_at: string;
}

function fromRow(row: ReceiptRow): Receipt {
  return {
    id: row.id,
    uuid: row.uuid,
    date: row.date,
    merchant: row.merchant,
    amountMinor: row.amount_minor,
    currency: row.currency as CurrencyCode,
    category: row.category as ReceiptCategory,
    notes: row.notes,
    imageUri: row.image_uri,
    ocrText: row.ocr_text,
    needsReview: row.needs_review === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listReceipts(): Promise<Receipt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ReceiptRow>('SELECT * FROM receipts ORDER BY date DESC, id DESC');
  return rows.map(fromRow);
}

export async function insertReceipt(input: ReceiptInput): Promise<Receipt> {
  const db = await getDb();
  const now = nowIso();
  const uuid = newUuid();
  const result = await db.runAsync(
    `INSERT INTO receipts (uuid, date, merchant, amount_minor, currency, category, notes, image_uri, ocr_text, needs_review, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuid,
      input.date,
      input.merchant,
      Math.round(input.amountMinor),
      input.currency,
      input.category,
      input.notes,
      input.imageUri,
      input.ocrText,
      input.needsReview ? 1 : 0,
      now,
      now,
    ]
  );
  return { ...input, amountMinor: Math.round(input.amountMinor), id: result.lastInsertRowId, uuid, createdAt: now, updatedAt: now };
}

export async function updateReceipt(id: number, input: ReceiptInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE receipts SET date = ?, merchant = ?, amount_minor = ?, currency = ?, category = ?, notes = ?, image_uri = ?, ocr_text = ?, needs_review = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.date,
      input.merchant,
      Math.round(input.amountMinor),
      input.currency,
      input.category,
      input.notes,
      input.imageUri,
      input.ocrText,
      input.needsReview ? 1 : 0,
      nowIso(),
      id,
    ]
  );
}

export async function deleteReceipt(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM receipts WHERE id = ?', [id]);
}
