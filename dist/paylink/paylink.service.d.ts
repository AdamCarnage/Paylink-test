import { OnModuleInit } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Merchant } from './merchant.entity';
import { Payment, PaymentStatus } from './payment.entity';
export type PaymentView = {
    id: string;
    merchant_id: string;
    amount: number;
    phone: string;
    fee: number;
    status: PaymentStatus;
};
export declare class PaylinkService implements OnModuleInit {
    private readonly merchants;
    private readonly payments;
    private readonly dataSource;
    private tail;
    constructor(merchants: Repository<Merchant>, payments: Repository<Payment>, dataSource: DataSource);
    onModuleInit(): Promise<void>;
    createPayment(idempotencyKey: string | undefined, body: unknown): Promise<PaymentView>;
    getPayment(id: string): Promise<PaymentView>;
    getBalance(merchantId: string): Promise<{
        merchant_id: string;
        balance: number;
    }>;
    handleCallback(rawBody: Buffer | undefined, signature: string | undefined, body: unknown): Promise<PaymentView>;
    private insertPayment;
    private applyCallback;
    private readIdempotencyKey;
    private readCreateBody;
    private readCallbackBody;
    private exclusive;
}
