"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaylinkService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const crypto_1 = require("crypto");
const typeorm_2 = require("typeorm");
const api_error_1 = require("./api-error");
const fee_1 = require("./fee");
const merchant_entity_1 = require("./merchant.entity");
const payment_entity_1 = require("./payment.entity");
const signature_1 = require("./signature");
const PHONE = /^255[67]\d{8}$/;
const MIN_AMOUNT = 1000;
const MAX_AMOUNT = 5_000_000;
const AMOUNT_ERROR = 'amount must be from 1000 to 5000000';
let PaylinkService = class PaylinkService {
    merchants;
    payments;
    dataSource;
    tail = Promise.resolve();
    constructor(merchants, payments, dataSource) {
        this.merchants = merchants;
        this.payments = payments;
        this.dataSource = dataSource;
    }
    async onModuleInit() {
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
    createPayment(idempotencyKey, body) {
        const key = this.readIdempotencyKey(idempotencyKey);
        const input = this.readCreateBody(body);
        return this.exclusive(() => this.insertPayment(key, input));
    }
    getPayment(id) {
        return this.exclusive(async () => {
            const payment = await this.payments.findOne({ where: { id } });
            if (!payment) {
                throw (0, api_error_1.apiError)(common_1.HttpStatus.NOT_FOUND, 'payment not found');
            }
            return toView(payment);
        });
    }
    getBalance(merchantId) {
        return this.exclusive(async () => {
            const merchant = await this.merchants.findOne({ where: { id: merchantId } });
            if (!merchant) {
                throw (0, api_error_1.apiError)(common_1.HttpStatus.NOT_FOUND, 'merchant not found');
            }
            return { merchant_id: merchant.id, balance: Number(merchant.balance) };
        });
    }
    handleCallback(rawBody, signature, body) {
        if (!(0, signature_1.hasValidSignature)(rawBody, signature)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.UNAUTHORIZED, 'missing or wrong signature');
        }
        const input = this.readCallbackBody(body);
        return this.exclusive(() => this.applyCallback(input));
    }
    async insertPayment(key, input) {
        return this.dataSource.transaction(async (manager) => {
            const existing = await manager.findOne(payment_entity_1.Payment, {
                where: { idempotencyKey: key },
            });
            if (existing) {
                if (sameRequest(existing, input)) {
                    return toView(existing);
                }
                throw (0, api_error_1.apiError)(common_1.HttpStatus.CONFLICT, 'idempotency key was already used for a different payment');
            }
            const merchant = await manager.findOne(merchant_entity_1.Merchant, {
                where: { id: input.merchant_id },
            });
            if (!merchant) {
                throw (0, api_error_1.apiError)(common_1.HttpStatus.NOT_FOUND, 'merchant not found');
            }
            const payment = manager.create(payment_entity_1.Payment, {
                id: newPaymentId(),
                merchantId: input.merchant_id,
                amount: input.amount,
                phone: input.phone,
                fee: (0, fee_1.paylinkFee)(input.amount),
                status: 'pending',
                idempotencyKey: key,
                providerTxnId: null,
            });
            await manager.save(payment);
            return toView(payment);
        });
    }
    async applyCallback(input) {
        return this.dataSource.transaction(async (manager) => {
            const payment = await manager.findOne(payment_entity_1.Payment, {
                where: { id: input.payment_id },
            });
            if (!payment) {
                throw (0, api_error_1.apiError)(common_1.HttpStatus.NOT_FOUND, 'payment not found');
            }
            const next = nextStatus(payment.amount, input);
            if (payment.status !== 'pending') {
                if (payment.status === next) {
                    return toView(payment);
                }
                throw (0, api_error_1.apiError)(common_1.HttpStatus.CONFLICT, 'payment can no longer change');
            }
            payment.status = next;
            if (next !== 'flagged') {
                payment.providerTxnId = input.provider_txn_id;
            }
            if (next === 'success') {
                const merchant = await manager.findOne(merchant_entity_1.Merchant, {
                    where: { id: payment.merchantId },
                });
                if (!merchant) {
                    throw (0, api_error_1.apiError)(common_1.HttpStatus.NOT_FOUND, 'merchant not found');
                }
                merchant.balance = Number(merchant.balance) + payment.amount - payment.fee;
                await manager.save(merchant);
            }
            await manager.save(payment);
            return toView(payment);
        });
    }
    readIdempotencyKey(value) {
        if (value === undefined || value.trim() === '') {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'Idempotency-Key header is required');
        }
        const key = value.trim();
        if (key.length > 200) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'Idempotency-Key is too long');
        }
        return key;
    }
    readCreateBody(body) {
        if (!isRecord(body)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'request body must be a JSON object');
        }
        if (typeof body.merchant_id !== 'string' || body.merchant_id.trim() === '') {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'merchant_id is required');
        }
        if (!isWholeShillings(body.amount)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, AMOUNT_ERROR);
        }
        if (body.amount < MIN_AMOUNT || body.amount > MAX_AMOUNT) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, AMOUNT_ERROR);
        }
        if (typeof body.phone !== 'string' || !PHONE.test(body.phone)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'phone must be 255 followed by 9 digits starting with 6 or 7');
        }
        return {
            merchant_id: body.merchant_id,
            amount: body.amount,
            phone: body.phone,
        };
    }
    readCallbackBody(body) {
        if (!isRecord(body)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'request body must be a JSON object');
        }
        if (typeof body.payment_id !== 'string' || body.payment_id.trim() === '') {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'payment_id is required');
        }
        if (body.status !== 'SUCCESS' && body.status !== 'FAILED') {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'status must be SUCCESS or FAILED');
        }
        if (typeof body.provider_txn_id !== 'string' || body.provider_txn_id.trim() === '') {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'provider_txn_id is required');
        }
        if (!isWholeShillings(body.amount)) {
            throw (0, api_error_1.apiError)(common_1.HttpStatus.BAD_REQUEST, 'amount must be a whole number of shillings');
        }
        return {
            payment_id: body.payment_id,
            status: body.status,
            provider_txn_id: body.provider_txn_id,
            amount: body.amount,
        };
    }
    exclusive(fn) {
        const run = this.tail.then(fn, fn);
        this.tail = run.then(() => undefined, () => undefined);
        return run;
    }
};
exports.PaylinkService = PaylinkService;
exports.PaylinkService = PaylinkService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(merchant_entity_1.Merchant)),
    __param(1, (0, typeorm_1.InjectRepository)(payment_entity_1.Payment)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.DataSource])
], PaylinkService);
function nextStatus(paymentAmount, input) {
    if (input.amount !== paymentAmount) {
        return 'flagged';
    }
    return input.status === 'SUCCESS' ? 'success' : 'failed';
}
function sameRequest(payment, input) {
    return (payment.merchantId === input.merchant_id &&
        payment.amount === input.amount &&
        payment.phone === input.phone);
}
function toView(payment) {
    return {
        id: payment.id,
        merchant_id: payment.merchantId,
        amount: Number(payment.amount),
        phone: payment.phone,
        fee: Number(payment.fee),
        status: payment.status,
    };
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isWholeShillings(value) {
    return typeof value === 'number' && Number.isInteger(value);
}
function newPaymentId() {
    return `pay_${(0, crypto_1.randomBytes)(6).toString('hex').slice(0, 8)}`;
}
//# sourceMappingURL=paylink.service.js.map