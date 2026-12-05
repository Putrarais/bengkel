import { InvalidArgumentException } from './errors.js';

export function wajibIsi(nilai: string | undefined, label: string): string {
  const bersih = (nilai ?? '').trim();
  if (!bersih) throw new InvalidArgumentException(`${label} wajib diisi.`);
  return bersih;
}

export function angkaTidakNegatif(nilai: number, label: string): number {
  if (!Number.isFinite(nilai) || nilai < 0) {
    throw new InvalidArgumentException(`${label} harus berupa angka 0 atau lebih.`);
  }
  return nilai;
}
