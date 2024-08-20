import { HttpModule } from '@nestjs/axios';
import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import { RedisModule } from 'src/redis/redis.module';
import { BetfairController } from './betfair.controller';
import { NavigationController } from './navigation.controller';
import { AuthBetfairService } from './services/auth.betfair.service';
import { MarketCatalogService } from './services/market.catalog.service';
import { MarketDetailsService } from './services/market.details.service';
import { MarketUpdateService } from './services/market.update.service';
import { NavigationService } from './services/navigation.service';
import { SportService } from './services/sport.service';
import { MarketEventService } from './services/marketevent.service';

import { OrderService } from './services/order.service';
import { CacheModule } from '@nestjs/cache-manager';
import redisStore from 'cache-manager-ioredis';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CurrencyService } from './services/currency.service ';
import { SportController } from './sport.controller ';


@Module({
  providers: [
    AuthBetfairService,
    MarketCatalogService,
    LoggerService,
    MarketUpdateService,
    SportService,
    NavigationService,
    MarketDetailsService,
    MarketEventService,
    CurrencyService,
    OrderService,
  ],
  imports: [
    HttpModule,
    RedisModule,
    ScheduleModule.forRoot(),
    CacheModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        store: redisStore as any,
        isGlobal: true,
        url: configService.get<string>('REDIS_FE_URL'),
        ttl: 120,
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [BetfairController, NavigationController, SportController],
})
export class BetfairModule implements OnModuleInit {
  private readonly logger = new Logger(BetfairModule.name);
  private readonly maxRetries = 10;

  constructor(private readonly authBetfairService: AuthBetfairService) {}

  async onModuleInit() {
    this.logger.log('Attempting to log in to Betfair...');

    const tryLogin = async () => {
      const loginSuccess = await this.authBetfairService.getBetfairAuthRedisToken();

      if (loginSuccess) {
        this.logger.log('Login successful. Application starting...');
        return true;
      } else {
        this.logger.error('Login to Betfair failed. Retrying in 30 seconds...');
        return false;
      }
    };

    let attempt = 0;
    let loginSuccess = await tryLogin();

    if (!loginSuccess) {
      const retryInterval = setInterval(async () => {
        attempt++;
        this.logger.log(`Retrying login to Betfair... Attempt ${attempt} of ${this.maxRetries}`);

        loginSuccess = await tryLogin();

        if (loginSuccess) {
          clearInterval(retryInterval); 
        } else if (attempt >= this.maxRetries) {
          this.logger.error(`Login to Betfair failed after ${this.maxRetries} attempts. Shutting down the application.`);
          clearInterval(retryInterval); 
          process.exit(1); 
        }
      }, 30000); 
    }

    if (!loginSuccess && attempt >= this.maxRetries) {
      this.logger.error(`Login to Betfair failed after ${this.maxRetries} attempts. Shutting down the application.`);
      process.exit(1); 
    }
  }
}