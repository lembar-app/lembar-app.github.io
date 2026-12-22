// Shared error type and codes (docs/design/05-api-design.md, "Kode error").
// Pattern from Cinescope 2.2.1. Codes are added here as the steps that need them are built.

const MESSAGES = {
  VALIDATION_FAILED: 'Isian belum valid.',
  CAMERA_DENIED: 'Izin kamera ditolak. Buka izin situs di Chrome untuk mengaktifkannya, atau ketik ISBN.',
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
