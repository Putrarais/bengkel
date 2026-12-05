import type { Transaksi } from '../server/tipe';

const esc = (teks: string) => teks.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const rupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

/** Mencetak nota servis lewat iframe tersembunyi (tanpa popup). */
export function cetakNota(trx: Transaksi): void {
  const tanggal = Number.isNaN(Date.parse(trx.date)) ? '-' : new Date(trx.date).toLocaleString('id-ID');
  const baris = trx.items.map(i => `<tr><td>${esc(i.nama)}<br><small>${esc(i.kategori)}</small></td><td class="r">${rupiah(i.harga)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Nota ${esc(trx.id)}</title><style>
    body{font:13px/1.5 system-ui,sans-serif;margin:24px;color:#111;max-width:360px}h1{font-size:18px;margin:0}
    hr{border:0;border-top:1px dashed #888;margin:12px 0}table{width:100%;border-collapse:collapse}td{padding:4px 0;vertical-align:top}
    .r{text-align:right;white-space:nowrap}small{color:#666}.t td{font-weight:700;font-size:15px;border-top:1px solid #111;padding-top:8px}
  </style></head><body><h1>BENGKEL</h1><div>Nota servis</div><hr>
    <div>No. ${esc(trx.id)}</div><div>${esc(tanggal)}</div><div>Pelanggan: ${esc(trx.name)}</div><div>Plat: ${esc(trx.plate)}</div><div>Montir: ${esc(trx.mechanic)}</div><hr>
    <table>${baris}<tr class="t"><td>Total</td><td class="r">${rupiah(trx.price ?? 0)}</td></tr></table><hr>
    <div>Status: ${esc(trx.status)}</div><div><small>Terima kasih. Nota ini bukan bukti pembayaran.</small></div></body></html>`;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1500);
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
