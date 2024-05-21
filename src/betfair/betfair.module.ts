import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import { RedisModule } from 'src/redis/redis.module';
import { BetfairController } from './betfair.controller';
import { GroupController } from './group.controller';
import { AuthBetfairService } from './services/auth.betfair.service';
import { BetfairService } from './services/betfair.service';
import { GroupService } from './services/group.service';
import { MarketCatalogService } from './services/market-catalog.service';
import { MarketDetailsService } from './services/market.details.service';
import { MarketUpdateService } from './services/marketupdate.service';
import { NavigationService } from './services/navigation.service';
import { SportService } from './services/sport.service';
import { SportController } from './sport.controller';

@Module({
  providers: [
    BetfairService,
    AuthBetfairService,
    MarketCatalogService,
    LoggerService,
    MarketUpdateService,
    MarketDetailsService,
    SportService,
    GroupService,
    NavigationService
  ],
  imports: [
    HttpModule, RedisModule,
    ScheduleModule.forRoot()
  ],
  controllers: [BetfairController,SportController, GroupController],
})
export class BetfairModule { }
