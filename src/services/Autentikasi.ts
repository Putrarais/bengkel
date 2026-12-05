export type Peran = 'Admin' | 'Montir' | 'Kasir';

export interface Sesi {
  username: string;
  nama: string;
  peran: Peran;
}

export interface DataAkun {
  username: string; password: string; nama: string; telepon: string; umur: number; peran: Peran;
}

/** Abstraksi autentikasi: UI dan service tidak bergantung langsung pada Supabase. */
export interface Autentikasi {
  masuk(username: string, password: string): Promise<Sesi>;
  keluar(): Promise<void>;
  sesiSaatIni(): Promise<Sesi | null>;
  /** Hanya Admin yang berhak (dijaga di database). */
  buatAkun(data: DataAkun): Promise<void>;
}
