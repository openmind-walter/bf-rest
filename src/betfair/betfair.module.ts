import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import { RedisModule } from 'src/redis/redis.module';
import { BetfairController } from './betfair.controller';
import { AuthBetfairService } from './services/auth.betfair.service';
import { BetfairService } from './services/betfair.service';
import { MarketCatalogService } from './services/market-catalog.service';
import { MarketUpdateService } from './services/marketupdate.service';

@Module({
  providers: [
    BetfairService,
    AuthBetfairService,
    MarketCatalogService,
    LoggerService,
    MarketUpdateService
  ],
  imports: [
    HttpModule, RedisModule,
    ScheduleModule.forRoot()
  ],
  controllers: [BetfairController],
})
export class BetfairModule {}
