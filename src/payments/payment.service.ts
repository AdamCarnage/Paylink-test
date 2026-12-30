import {
    BadRequestException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
  } from '@nestjs/common';
  import * as crypto from 'crypto';
  import { PaymentsStore } from './payment.store';
  import {
    CreatePaymentInput,
    Merchant,
    MomoCallbackInput,
    Payment,
  } from './payment.types';
  
  @Injectable()
  export class PaymentsService {
    private readonly webhookSecret =
      process.env.PAYLINK_WEBHOOK_SECRET ?? 'paylink_test_secret';
  
    constructor(private readonly store: PaymentsStore) {}
  
    private calculateFee(amount: number): number {
      return Math.max(100, Math.floor(amount * 0.01));
    }
  
    createPayment(
      idempotencyKey: string | undefined,
      body: CreatePaymentInput,
    ): { created: boolean; payment: Payment } {
      if (!idempotencyKey || !idempotencyKey.trim()) {
        throw new BadRequestException('Idempotency-Key header is required');
      }
  
      const existingId = this.store.idempotencyKeys.get(idempotencyKey);
      if (existingId) {
        const existing = this.store.payments.get(existingId);
        if (existing) {
          return { created: false, payment: existing };
        }
      }
  
      const merchantId = body?.merchant_id;
      const amount = body?.amount;
      const phone = body?.phone;
  
      if (typeof merchantId !== 'string' || !this.store.merchants.has(merchantId)) {
        throw new NotFoundException('merchant not found');
      }
  
      if (
        typeof amount !== 'number' ||
        !Number.isInteger(amount) ||
        amount < 1000 ||
        amount > 5_000_000
      ) {
        throw new BadRequestException('amount must be from 1000 to 5000000');
      }
  
      if (typeof phone !== 'string' || !/^255[67]\d{8}$/.test(phone)) {
        throw new BadRequestException(
          'phone must be 255 followed by 9 digits starting with 6 or 7',
        );
      }
  
      const payment: Payment = {
        id: this.store.nextPaymentId(),
        merchant_id: merchantId,
        amount,
        phone,
        fee: this.calculateFee(amount),
        status: 'pending',
      };
  
      this.store.payments.set(payment.id, payment);
      this.store.idempotencyKeys.set(idempotencyKey, payment.id);
  
      return { created: true, payment };
    }
  
    verifyCallbackSignature(
      rawBody: Buffer | undefined,
      signatureHeader: string | undefined,
    ): void {
      if (!rawBody || !signatureHeader) {
        throw new UnauthorizedException('missing or invalid signature');
      }
  
      const expectedHex = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(rawBody)
        .digest('hex');
  
      const provided = Buffer.from(signatureHeader.trim().toLowerCase(), 'utf8');
      const expected = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  
      if (
        provided.length !== expected.length ||
        !crypto.timingSafeEqual(provided, expected)
      ) {
        throw new UnauthorizedException('missing or invalid signature');
      }
    }
  
    handleMomoCallback(body: MomoCallbackInput): Payment {
      const paymentId = body?.payment_id;
      const status = body?.status;
      const providerTxnId = body?.provider_txn_id;
      const amount = body?.amount;
  
      if (typeof paymentId !== 'string' || !paymentId) {
        throw new BadRequestException('payment_id is required');
      }
  
      const payment = this.store.payments.get(paymentId);
      if (!payment) {
        throw new NotFoundException('payment not found');
      }
  
      // Terminal states are immutable.
      if (payment.status === 'success' || payment.status === 'failed') {
        return payment;
      }
  
      if (typeof providerTxnId === 'string' && providerTxnId) {
        payment.provider_txn_id = providerTxnId;
      }
  
      // Amount mismatch -> flag payment and credit nothing.
      if (typeof amount !== 'number' || amount !== payment.amount) {
        payment.status = 'flagged';
        return payment;
      }
  
      if (status === 'SUCCESS') {
        payment.status = 'success';
        const merchant = this.store.merchants.get(payment.merchant_id);
        if (merchant) {
          merchant.balance += payment.amount - payment.fee;
        }
        return payment;
      }
  
      if (status === 'FAILED') {
        payment.status = 'failed';
        return payment;
      }
  
      throw new BadRequestException('invalid callback status');
    }
  
    getPayment(id: string): Payment {
      const payment = this.store.payments.get(id);
      if (!payment) {
        throw new NotFoundException('payment not found');
      }
      return payment;
    }
  
    getMerchantBalance(id: string): { merchant_id: string; balance: number } {
      const merchant: Merchant | undefined = this.store.merchants.get(id);
      if (!merchant) {
        throw new NotFoundException('merchant not found');
      }
      return {
        merchant_id: merchant.merchant_id,
        balance: merchant.balance,
      };
    }
  }