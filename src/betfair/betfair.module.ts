import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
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
import { CurrencyService } from './services/currency.service ';
import { OrderService } from './services/order.service';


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
    OrderService
  ],
  imports: [
    HttpModule, RedisModule, 
    ScheduleModule.forRoot()
  ],
  controllers: [BetfairController, NavigationController],
})
export class BetfairModule { }
