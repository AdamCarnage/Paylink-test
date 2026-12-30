import { Module } from '@nestjs/common';
import { PaymentsController } from './payment.controller';
import { PaymentsService } from './payment.service';
import { PaymentsStore } from './payment.store';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentsStore],
})
export class PaymentsModule {}