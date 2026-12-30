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
exports.PaymentsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const payment_service_1 = require("./payments/payment.service");
const payment_types_1 = require("./payments/payment.types");
let PaymentsController = class PaymentsController {
    constructor(paymentsService) {
        this.paymentsService = paymentsService;
    }
    createPayment(idempotencyKey, body, res) {
        const result = this.paymentsService.createPayment(idempotencyKey, body);
        res.status(result.created ? 201 : 200);
        return result.payment;
    }
    handleMomoCallback(req, signature, body) {
        this.paymentsService.verifyCallbackSignature(req.rawBody, signature);
        return this.paymentsService.handleMomoCallback(body);
    }
    getPayment(id) {
        return this.paymentsService.getPayment(id);
    }
    getMerchantBalance(id) {
        return this.paymentsService.getMerchantBalance(id);
    }
};
exports.PaymentsController = PaymentsController;
__decorate([
    (0, common_1.Post)('payments'),
    (0, swagger_1.ApiHeader)({
        name: 'Idempotency-Key',
        required: true,
        description: 'Unique key for idempotent payment creation',
        example: 'idem-001',
    }),
    (0, swagger_1.ApiBody)({ type: payment_types_1.CreatePaymentInput }),
    openapi.ApiResponse({ status: 201, type: Object }),
    __param(0, (0, common_1.Headers)('idempotency-key')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_types_1.CreatePaymentInput, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "createPayment", null);
__decorate([
    (0, common_1.Post)('callbacks/momo'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiHeader)({
        name: 'X-PayLink-Signature',
        required: true,
        description: 'HMAC-SHA256 hex signature of raw request body',
    }),
    (0, swagger_1.ApiBody)({ type: payment_types_1.MomoCallbackInput }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('x-paylink-signature')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, payment_types_1.MomoCallbackInput]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "handleMomoCallback", null);
__decorate([
    (0, common_1.Get)('payments/:id'),
    openapi.ApiResponse({ status: 200, type: Object }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "getPayment", null);
__decorate([
    (0, common_1.Get)('merchants/:id/balance'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "getMerchantBalance", null);
exports.PaymentsController = PaymentsController = __decorate([
    (0, swagger_1.ApiTags)('payments'),
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [payment_service_1.PaymentsService])
], PaymentsController);
//# sourceMappingURL=app.controller.js.map