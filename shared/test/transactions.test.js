import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_TRANSACTION_ATTACHMENTS,
  TRANSACTION_TYPES,
} from '../src/transactions.js';

describe('Transaction shared constants', () => {
  test('defines the 4 supported transaction types', () => {
    expect(TRANSACTION_TYPES).toEqual(['income', 'expense', 'transfer', 'refund']);
  });

  test('restricts attachments to at most 3', () => {
    expect(MAX_TRANSACTION_ATTACHMENTS).toBe(3);
  });

  test('sets max attachment file size to 5 MB', () => {
    expect(MAX_ATTACHMENT_SIZE_BYTES).toBe(5 * 1024 * 1024);
  });

  test('allows only JPEG, PNG, and PDF MIME types and extensions', () => {
    expect(ALLOWED_ATTACHMENT_MIME_TYPES).toEqual(['image/jpeg', 'image/png', 'application/pdf']);
    expect(ALLOWED_ATTACHMENT_EXTENSIONS).toEqual(['.jpg', '.jpeg', '.png', '.pdf']);
  });
});
