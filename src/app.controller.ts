import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBody, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { PaymentsService } from './payments/payment.service';
import { CreatePaymentInput, MomoCallbackInput } from './payments/payment.types';

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('payments')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Unique key for idempotent payment creation',
    example: 'idem-001',
  })
  @ApiBody({ type: CreatePaymentInput })
  createPayment(
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: CreatePaymentInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = this.paymentsService.createPayment(idempotencyKey, body);
    res.status(result.created ? 201 : 200);
    return result.payment;
  }

  @Post('callbacks/momo')
  @HttpCode(200)
  @ApiHeader({
    name: 'X-PayLink-Signature',
    required: true,
    description: 'HMAC-SHA256 hex signature of raw request body',
  })
  @ApiBody({ type: MomoCallbackInput })
  handleMomoCallback(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-paylink-signature') signature: string | undefined,
    @Body() body: MomoCallbackInput,
  ) {
    this.paymentsService.verifyCallbackSignature(req.rawBody, signature);
    return this.paymentsService.handleMomoCallback(body);
  }

  @Get('payments/:id')
  getPayment(@Param('id') id: string) {
    return this.paymentsService.getPayment(id);
  }

  @Get('merchants/:id/balance')
  getMerchantBalance(@Param('id') id: string) {
    return this.paymentsService.getMerchantBalance(id);
  }
}