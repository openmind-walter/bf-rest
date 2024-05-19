import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { RedisService } from 'src/redis/redis.service';
import { MemcachedKeys } from 'src/utlities';
import { MarketCatalogService } from './market-catalog.service';
import { MarketDetailsService } from './market.details.service';
@Injectable()
export class MarketUpdateService {

  constructor(private marketCatalogService:MarketCatalogService,
    private redisService: RedisService,
    private logger: LoggerService,
    private marketDetailsService:MarketDetailsService
  )
  {
    this.marketCataloguesUpdate();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async marketCataloguesUpdate() {

try{
    await Promise.all(configuration.betfair.localeSupported.map(async(local)=>{
   const markets= await this.marketCatalogService.getMarketUpdate(configuration.betfair.marketCatalogNumberMarketsPerRequest,local);
        if(markets)
       return   await Promise.all(     markets.map(async(marketCatalog)=>{
      const re=  await  this.redisService.setex(
        MemcachedKeys.getMarketCatalogueCacheKey(marketCatalog.marketId,local)
      ,configuration.betfair.marketCatalogueTtl , JSON.stringify(marketCatalog))
      return  await this.marketDetailsService.createMarketDetails(marketCatalog)
    }))
    else return;
    }));

  } catch (error) {
    this.logger.error(
      `error marketCataloguesUpdate : ${error}`,
      MarketUpdateService.name,
    );
  }

  }


}
