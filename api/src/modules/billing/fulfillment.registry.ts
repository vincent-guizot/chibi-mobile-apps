import { Injectable } from '@nestjs/common';
import type { ProductType } from '../../contracts';
import type { Tx } from '../../prisma/prisma.service';
import type { Order } from '../../generated/prisma/client';

export interface FulfillmentHandler {
  /** Order lunas: aktifkan hak akses. Dipanggil di dalam transaksi persetujuan. */
  onPaid(order: Order, tx: Tx): Promise<void>;
  /** Order kedaluwarsa / dibatalkan: lepaskan kursi, dsb. */
  onClosed?(order: Order, reason: 'EXPIRED' | 'CANCELLED', tx: Tx): Promise<void>;
  /** Teks notifikasi setelah lunas. */
  paidMessage?(order: Order): { title: string; body: string; data?: Record<string, unknown> };
}

/**
 * Billing tidak bergantung pada modul domain lain. Modul Events dan
 * Matchmaking mendaftarkan handler-nya sendiri di sini saat start.
 */
@Injectable()
export class FulfillmentRegistry {
  private readonly handlers = new Map<ProductType, FulfillmentHandler>();

  register(type: ProductType, handler: FulfillmentHandler): void {
    this.handlers.set(type, handler);
  }

  get(type: ProductType): FulfillmentHandler {
    const h = this.handlers.get(type);
    if (!h) throw new Error(`Fulfillment handler untuk ${type} belum terdaftar`);
    return h;
  }
}
