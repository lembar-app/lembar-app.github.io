// Shared error type and codes (docs/design/05-api-design.md, "Kode error").
// Pattern from Cinescope 2.2.1. Codes are added here as the steps that need them are built.

const MESSAGES = {
  VALIDATION_FAILED: 'Isian belum valid.',
  BOOK_NOT_FOUND: 'Buku ini tidak ada atau sudah dihapus.',
  READING_NOT_FOUND: 'Putaran baca ini tidak ada atau sudah dihapus.',
  SESSION_NOT_FOUND: 'Sesi baca ini tidak ada atau sudah dihapus.',
  DUPLICATE_ISBN: 'Buku dengan ISBN ini sudah ada di rakmu.',
  READING_ACTIVE: 'Buku ini masih punya putaran baca yang belum selesai.',
  STORAGE_FAILED: 'Data tidak bisa dibuka atau disimpan. Tutup app lalu coba lagi.',
  STORAGE_FULL: 'Penyimpanan HP penuh. Kosongkan sedikit ruang lalu coba lagi.',
  CAMERA_DENIED: 'Izin kamera ditolak. Buka izin situs di browser untuk mengaktifkannya, atau ketik ISBN.',
  CAMERA_UNAVAILABLE: 'Kamera tidak bisa dibuka. Mungkin sedang dipakai app lain. Ketik ISBN sebagai gantinya.',
  SCANNER_FAILED: 'Pembaca barcode gagal dimuat. Coba lagi, atau ketik ISBN.',
};

export const ErrorCode = Object.freeze(Object.fromEntries(Object.keys(MESSAGES).map(k => [k, k])));

export class AppError extends Error {
  /**
   * @param {keyof typeof MESSAGES} code
   * @param {string} [message] defaults to the Indonesian message for the code
   * @param {Record<string, any>} [details]
   */
  constructor(code, message, details = {}) {
    super(message || MESSAGES[code] || code);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }

  toJSON() {
    return { error: { code: this.code, message: this.message, details: this.details } };
  }
}
