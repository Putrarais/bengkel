import type { OrderServis } from './OrderServis.js';
import type { Pelanggan } from './Pelanggan.js';

/** «Interface» LayananServis — dipenuhi (realizes) oleh Mekanik. */
export interface LayananServis {
  kerjakanServis(pelanggan: Pelanggan, order: OrderServis): void;
}
