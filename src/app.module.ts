import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { KycModule } from './kyc/kyc.module';

@Module({
  imports: [DatabaseModule, HealthModule, AuthModule, KycModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
