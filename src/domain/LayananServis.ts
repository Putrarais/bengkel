import type { OrderServis } from './OrderServis';
import type { Pelanggan } from './Pelanggan';

/** «Interface» LayananServis — dipenuhi (realizes) oleh Mekanik. */
export interface LayananServis {
  kerjakanServis(pelanggan: Pelanggan, order: OrderServis): void;
}
