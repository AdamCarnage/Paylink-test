export type PaymentStatus = 'pending' | 'success' | 'failed' | 'flagged';
export declare class Payment {
    id: string;
    merchantId: string;
    amount: number;
    phone: string;
    fee: number;
    status: PaymentStatus;
    idempotencyKey: string;
    providerTxnId: string | null;
}
