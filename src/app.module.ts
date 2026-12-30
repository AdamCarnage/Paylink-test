import { Module } from '@nestjs/common';
import { PaymentsModule } from './payments/payment.module';

@Module({
  imports: [PaymentsModule],
})
export class AppModule {}