import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { apiError } from './api-error';
import { paylinkFee } from './fee';
import { Merchant } from './merchant.entity';
import { Payment, PaymentStatus } from './payment.entity';
import { hasValidSignature } from './signature';

const PHONE = /^255[67]\d{8}$/;
const MIN_AMOUNT = 1000;
const MAX_AMOUNT = 5_000_000;
const AMOUNT_ERROR = 'amount must be from 1000 to 5000000';

export type PaymentView = {
  id: string;
  merchant_id: string;
  amount: number;
  phone: string;
  fee: number;
  status: PaymentStatus;
};

type CreateInput = {
  merchant_id: string;
  amount: number;
  phone: string;
};

type CallbackInput = {
  payment_id: string;
  status: 'SUCCESS' | 'FAILED';
  provider_txn_id: string;
  amount: number;
};

@Injectable()
export class PaylinkService implements OnModuleInit {
  private tail: Promise<void> = Promise.resolve();

  constructor(
    @InjectRepository(Merchant)
    private readonly merchants: Repository<Merchant>,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.merchants.count();
    if (existing > 0) {
      return;
    }

    await this.merchants.save([
      this.merchants.create({ id: 'M001', name: 'Mama Neema Shop', balance: 0 }),
      this.merchants.create({
        id: 'M002',
        name: 'Kariakoo Electronics',
        balance: 0,
      }),
    ]);
  }

  createPayment(idempotencyKey: string | undefined, body: unknown): Promise<PaymentView> {
    const key = this.readIdempotencyKey(idempotencyKey);
    const input = this.readCreateBody(body);

    return this.exclusive(() => this.insertPayment(key, input));
  }

  getPayment(id: string): Promise<PaymentView> {
    return this.exclusive(async () => {
      const payment = await this.payments.findOne({ where: { id } });
      if (!payment) {
        throw apiError(HttpStatus.NOT_FOUND, 'payment not found');
      }
      return toView(payment);
    });
  }

  getBalance(merchantId: string): Promise<{ merchant_id: string; balance: number }> {
    return this.exclusive(async () => {
      const merchant = await this.merchants.findOne({ where: { id: merchantId } });
      if (!merchant) {
        throw apiError(HttpStatus.NOT_FOUND, 'merchant not found');
      }
      return { merchant_id: merchant.id, balance: Number(merchant.balance) };
    });
  }

  handleCallback(
    rawBody: Buffer | undefined,
    signature: string | undefined,
    body: unknown,
  ): Promise<PaymentView> {
    if (!hasValidSignature(rawBody, signature)) {
      throw apiError(HttpStatus.UNAUTHORIZED, 'missing or wrong signature');
    }

    const input = this.readCallbackBody(body);
    return this.exclusive(() => this.applyCallback(input));
  }

  private async insertPayment(key: string, input: CreateInput): Promise<PaymentView> {
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(Payment, {
        where: { idempotencyKey: key },
      });

      if (existing) {
        if (sameRequest(existing, input)) {
          return toView(existing);
        }
        throw apiError(
          HttpStatus.CONFLICT,
          'idempotency key was already used for a different payment',
        );
      }

      const merchant = await manager.findOne(Merchant, {
        where: { id: input.merchant_id },
      });
      if (!merchant) {
        throw apiError(HttpStatus.NOT_FOUND, 'merchant not found');
      }

      const payment = manager.create(Payment, {
        id: newPaymentId(),
        merchantId: input.merchant_id,
        amount: input.amount,
        phone: input.phone,
        fee: paylinkFee(input.amount),
        status: 'pending',
        idempotencyKey: key,
        providerTxnId: null,
      });
      await manager.save(payment);
      return toView(payment);
    });
  }

  private async applyCallback(input: CallbackInput): Promise<PaymentView> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { id: input.payment_id },
      });
      if (!payment) {
        throw apiError(HttpStatus.NOT_FOUND, 'payment not found');
      }

      const next = nextStatus(payment.amount, input);
      if (payment.status !== 'pending') {
        if (payment.status === next) {
          return toView(payment);
        }
        throw apiError(HttpStatus.CONFLICT, 'payment can no longer change');
      }

      payment.status = next;
      if (next !== 'flagged') {
        payment.providerTxnId = input.provider_txn_id;
      }

      if (next === 'success') {
        const merchant = await manager.findOne(Merchant, {
          where: { id: payment.merchantId },
        });
        if (!merchant) {
          throw apiError(HttpStatus.NOT_FOUND, 'merchant not found');
        }
        merchant.balance = Number(merchant.balance) + payment.amount - payment.fee;
        await manager.save(merchant);
      }

      await manager.save(payment);
      return toView(payment);
    });
  }

  private readIdempotencyKey(value: string | undefined): string {
    if (value === undefined || value.trim() === '') {
      throw apiError(HttpStatus.BAD_REQUEST, 'Idempotency-Key header is required');
    }
    const key = value.trim();
    if (key.length > 200) {
      throw apiError(HttpStatus.BAD_REQUEST, 'Idempotency-Key is too long');
    }
    return key;
  }

  private readCreateBody(body: unknown): CreateInput {
    if (!isRecord(body)) {
      throw apiError(HttpStatus.BAD_REQUEST, 'request body must be a JSON object');
    }

    if (typeof body.merchant_id !== 'string' || body.merchant_id.trim() === '') {
      throw apiError(HttpStatus.BAD_REQUEST, 'merchant_id is required');
    }

    if (!isWholeShillings(body.amount)) {
      throw apiError(HttpStatus.BAD_REQUEST, AMOUNT_ERROR);
    }
    if (body.amount < MIN_AMOUNT || body.amount > MAX_AMOUNT) {
      throw apiError(HttpStatus.BAD_REQUEST, AMOUNT_ERROR);
    }

    if (typeof body.phone !== 'string' || !PHONE.test(body.phone)) {
      throw apiError(
        HttpStatus.BAD_REQUEST,
        'phone must be 255 followed by 9 digits starting with 6 or 7',
      );
    }

    return {
      merchant_id: body.merchant_id,
      amount: body.amount,
      phone: body.phone,
    };
  }

  private readCallbackBody(body: unknown): CallbackInput {
    if (!isRecord(body)) {
      throw apiError(HttpStatus.BAD_REQUEST, 'request body must be a JSON object');
    }

    if (typeof body.payment_id !== 'string' || body.payment_id.trim() === '') {
      throw apiError(HttpStatus.BAD_REQUEST, 'payment_id is required');
    }
    if (body.status !== 'SUCCESS' && body.status !== 'FAILED') {
      throw apiError(HttpStatus.BAD_REQUEST, 'status must be SUCCESS or FAILED');
    }
    if (typeof body.provider_txn_id !== 'string' || body.provider_txn_id.trim() === '') {
      throw apiError(HttpStatus.BAD_REQUEST, 'provider_txn_id is required');
    }
    if (!isWholeShillings(body.amount)) {
      throw apiError(HttpStatus.BAD_REQUEST, 'amount must be a whole number of shillings');
    }

    return {
      payment_id: body.payment_id,
      status: body.status,
      provider_txn_id: body.provider_txn_id,
      amount: body.amount,
    };
  }

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.tail.then(fn, fn);
    this.tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}

function nextStatus(paymentAmount: number, input: CallbackInput): PaymentStatus {
  if (input.amount !== paymentAmount) {
    return 'flagged';
  }
  return input.status === 'SUCCESS' ? 'success' : 'failed';
}

function sameRequest(payment: Payment, input: CreateInput): boolean {
  return (
    payment.merchantId === input.merchant_id &&
    payment.amount === input.amount &&
    payment.phone === input.phone
  );
}

function toView(payment: Payment): PaymentView {
  return {
    id: payment.id,
    merchant_id: payment.merchantId,
    amount: Number(payment.amount),
    phone: payment.phone,
    fee: Number(payment.fee),
    status: payment.status,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWholeShillings(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function newPaymentId(): string {
  return `pay_${randomBytes(6).toString('hex').slice(0, 8)}`;
}
