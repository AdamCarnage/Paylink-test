import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'flagged';

export interface Merchant {
  merchant_id: string;
  name: string;
  balance: number;
}

export interface Payment {
  id: string;
  merchant_id: string;
  amount: number;
  phone: string;
  fee: number;
  status: PaymentStatus;
  provider_txn_id?: string;
}

export class CreatePaymentInput {
  @ApiProperty({ example: 'M001' })
  merchant_id?: unknown;

  @ApiProperty({ example: 10000, minimum: 1000, maximum: 5000000 })
  amount?: unknown;

  @ApiProperty({ example: '255712345678' })
  phone?: unknown;
}

export class MomoCallbackInput {
  @ApiProperty({ example: 'pay_1' })
  payment_id?: unknown;

  @ApiProperty({ enum: ['SUCCESS', 'FAILED'], example: 'SUCCESS' })
  status?: unknown;

  @ApiPropertyOptional({ example: 'MP0001' })
  provider_txn_id?: unknown;

  @ApiProperty({ example: 10000 })
  amount?: unknown;
}