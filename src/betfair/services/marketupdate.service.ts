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
    await Promise.all(configuration.betfair.localeSupported.map(async(local,index)=>{
   const  marketCatalogs= await this.marketCatalogService.getMarketUpdate(configuration.betfair.marketCatalogNumberMarketsPerRequest,local);
        if(marketCatalogs)
   {
       await Promise.all(marketCatalogs.map(async(marketCatalog)=>{
        if(index==0)
       await this.marketDetailsService.createMarketDetails(marketCatalog);
    }))
    const  marketCacheCatalogs=marketCatalogs.map(marketCatalog=>{
      delete marketCatalog.description
     return marketCatalog
    })
     await  this.redisService.setex(
       MemcachedKeys.getMarketCatalogueCacheKey(local)
     ,configuration.betfair.marketCatalogueTtl , JSON.stringify(marketCacheCatalogs))




  }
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
