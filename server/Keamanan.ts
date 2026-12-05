import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { UnauthorizedException } from './domain/index.js';
import type { SesiDto } from './tipe.js';

const b64 = (nilai: string | Buffer) => Buffer.from(nilai).toString('base64url');

/** Hash password (scrypt) dan token sesi bertanda tangan HMAC-SHA256. */
export class Keamanan {
  private readonly hashPalsu: string;

  constructor(private readonly rahasia: string, private readonly masaBerlakuDetik = 12 * 3600) {
    if (rahasia.length < 16) throw new Error('AUTH_SECRET minimal 16 karakter.');
    this.hashPalsu = this.hash('tidak-dipakai');
  }

  hash(password: string): string {
    const garam = randomBytes(16);
    return `scrypt$${garam.toString('hex')}$${scryptSync(password, garam, 64).toString('hex')}`;
  }

  /** `hash` undefined = petugas tidak ada; tetap dihitung agar waktu respons sama. */
  cocok(password: string, hash: string | undefined): boolean {
    const [skema, garam, nilai] = (hash ?? this.hashPalsu).split('$');
    if (skema !== 'scrypt' || !garam || !nilai) return false;
    const harapan = Buffer.from(nilai, 'hex');
    const hitung = scryptSync(password, Buffer.from(garam, 'hex'), harapan.length);
    return timingSafeEqual(hitung, harapan) && hash !== undefined;
  }

  buatToken(sesi: SesiDto): string {
    const isi = b64(JSON.stringify({ ...sesi, exp: Math.floor(Date.now() / 1000) + this.masaBerlakuDetik }));
    return `${isi}.${this.tandatangani(isi)}`;
  }

  periksaToken(token: string | undefined): SesiDto {
    const gagal = new UnauthorizedException('Sesi tidak valid atau sudah berakhir. Silakan login kembali.');
    if (!token) throw gagal;
    const [isi, tanda] = token.split('.');
    if (!isi || !tanda) throw gagal;
    const benar = Buffer.from(this.tandatangani(isi));
    const diberi = Buffer.from(tanda);
    if (benar.length !== diberi.length || !timingSafeEqual(benar, diberi)) throw gagal;
    try {
      const { exp, ...sesi } = JSON.parse(Buffer.from(isi, 'base64url').toString()) as SesiDto & { exp: number };
      if (typeof exp !== 'number' || exp < Date.now() / 1000) throw gagal;
      return sesi;
    } catch { throw gagal; }
  }

  private tandatangani(isi: string): string {
    return createHmac('sha256', this.rahasia).update(isi).digest('base64url');
  }
}
