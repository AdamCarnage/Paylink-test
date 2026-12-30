import { Injectable } from '@nestjs/common';
import { Merchant, Payment } from './payment.types';

@Injectable()
export class PaymentsStore {
  readonly merchants = new Map<string, Merchant>([
    ['M001', { merchant_id: 'M001', name: 'Mama Neema Shop', balance: 0 }],
    ['M002', { merchant_id: 'M002', name: 'Kariakoo Electronics', balance: 0 }],
  ]);

  readonly payments = new Map<string, Payment>();
  readonly idempotencyKeys = new Map<string, string>(); // Idempotency-Key -> payment.id
  private seq = 1;

  nextPaymentId(): string {
    return `pay_${(this.seq++).toString(36)}`;
  }
}