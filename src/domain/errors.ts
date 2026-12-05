/**
 * Hierarki exception aplikasi.
 * Setiap exception membawa kode HTTP agar mudah dipetakan ke respons / pesan UI.
 */
export class AppException extends Error {
  constructor(message: string, readonly kodeHttp: number) {
    super(message);
    this.name = new.target.name;
  }
}

/** Input tidak valid (validasi gagal). */
export class InvalidArgumentException extends AppException {
  constructor(message: string) { super(message, 422); }
}

/** Data yang dicari tidak ada. */
export class NotFoundException extends AppException {
  constructor(message: string) { super(message, 404); }
}

/** Kegagalan sistem (mis. penyimpanan browser tidak bisa diakses). */
export class RuntimeException extends AppException {
  constructor(message: string) { super(message, 500); }
}

/** Mengubah error apa pun menjadi pesan yang aman ditampilkan ke pengguna. */
export function pesanDariError(error: unknown): string {
  if (error instanceof AppException) return error.message;
  return 'Terjadi kesalahan tak terduga. Coba lagi.';
}

/** Belum login atau tidak berhak melakukan aksi. */
export class UnauthorizedException extends AppException {
  constructor(message: string) { super(message, 401); }
}
