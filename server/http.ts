import type { IncomingMessage, ServerResponse } from 'node:http';
import type { BengkelApi } from './BengkelApi.js';
import type { PermintaanApi } from './tipe.js';

const BATAS_BADAN = 64 * 1024;

async function bacaBadan(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  let mentah: unknown = req.body; // Vercel sudah mengurai body; Vite dev belum
  if (mentah === undefined) {
    const potongan: Buffer[] = [];
    let ukuran = 0;
    for await (const bagian of req) {
      ukuran += (bagian as Buffer).length;
      if (ukuran > BATAS_BADAN) throw new Error('terlalu besar');
      potongan.push(bagian as Buffer);
    }
    mentah = Buffer.concat(potongan).toString('utf8');
  }
  if (Buffer.isBuffer(mentah)) mentah = mentah.toString('utf8');
  const nilai = typeof mentah === 'string' ? JSON.parse(mentah || '{}') : mentah;
  if (typeof nilai !== 'object' || nilai === null || Array.isArray(nilai)) throw new Error('bukan objek');
  return nilai as Record<string, unknown>;
}

/** Adaptor Node: JSON masuk -> BengkelApi.handle() -> JSON keluar. Dipakai Vercel dan server dev Vite. */
export function buatPenangan(ambilApi: () => BengkelApi) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> => {
    const kirim = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(body));
    };
    const galat = (status: number, pesan: string) => kirim(status, { ok: false, pesan, kode: status });

    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return galat(405, 'Gunakan metode POST.'); }
    let permintaan: PermintaanApi;
    try {
      const badan = await bacaBadan(req);
      const otorisasi = String(req.headers.authorization ?? '');
      permintaan = {
        aksi: typeof badan.aksi === 'string' ? badan.aksi : '',
        data: typeof badan.data === 'object' && badan.data !== null ? (badan.data as Record<string, unknown>) : {},
        token: otorisasi.startsWith('Bearer ') ? otorisasi.slice(7) : undefined,
      };
    } catch { return galat(400, 'Permintaan harus berupa JSON yang valid.'); }

    let api: BengkelApi;
    try { api = ambilApi(); } catch (error) {
      console.error(error);
      return galat(500, 'Server belum dikonfigurasi. Periksa SUPABASE_URL, SUPABASE_SERVICE_KEY, dan AUTH_SECRET.');
    }
    const respon = await api.handle(permintaan);
    kirim(respon.status, respon.body);
  };
}
