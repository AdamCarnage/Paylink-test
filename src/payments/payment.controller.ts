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
  import type { Request, Response } from 'express';
  import { PaymentsService } from './payment.service';
  import type { CreatePaymentInput, MomoCallbackInput } from './payment.types';
  
  @Controller()
  export class PaymentsController {
    constructor(private readonly paymentsService: PaymentsService) {}
  
    @Post('payments')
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