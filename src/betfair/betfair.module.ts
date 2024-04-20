import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import { RedisModule } from 'src/redis/redis.module';
import { BetfairController } from './betfair.controller';
import { AuthBetfairService } from './services/auth.betfair.service';
import { BetfairService } from './services/betfair.service';
import { MarketCatalogService } from './services/market-catalog.service';

@Module({
  imports: [HttpModule, RedisModule],
  providers: [
    BetfairService,
    AuthBetfairService,
    MarketCatalogService,
    LoggerService,
  ],
  controllers: [BetfairController],
})
export class BetfairModule {}
