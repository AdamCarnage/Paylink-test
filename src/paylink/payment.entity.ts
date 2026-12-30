import { Column, Entity, PrimaryColumn } from 'typeorm';

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'flagged';

@Entity('payments')
export class Payment {
  @PrimaryColumn()
  id: string;

  @Column()
  merchantId: string;

  @Column({ type: 'integer' })
  amount: number;

  @Column()
  phone: string;

  @Column({ type: 'integer' })
  fee: number;

  @Column()
  status: PaymentStatus;

  @Column({ unique: true })
  idempotencyKey: string;

  @Column({ type: 'varchar', nullable: true })
  providerTxnId: string | null;
}
