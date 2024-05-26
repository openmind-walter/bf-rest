import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';

import { RedisService } from 'src/redis/redis.service';
import { CachedKeys } from 'src/utlities';
import { MarketCatalogService } from './market.catalog.service';
import { MarketDetailsService } from './market.details.service';
import { NavigationService } from './navigation.service';
@Injectable()
export class MarketUpdateService {

  constructor(private marketCatalogService:MarketCatalogService,
    private redisService: RedisService,
    private logger: LoggerService,
    private marketDetailsService:MarketDetailsService,
    private navigationService:NavigationService
  )
  {
   this.naviagationUpdate();
   this.marketCataloguesUpdate();
  }

    /**
   * Periodically updates the market catalogues every minute.
   * Fetches market updates and updates the cache with market catalogues and active market IDs.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async marketCataloguesUpdate() {
try{
    await Promise.all(configuration.betfair.localeSupported.map(async(local,index)=>{
   const  marketCatalogs= await this.marketCatalogService.getMarketUpdate(configuration.betfair.marketCatalogNumberMarketsPerRequest,local);
        if(marketCatalogs)
   {
    //         if(index==0)
    //    await Promise.all(marketCatalogs.map(async(marketCatalog)=>{
    //    await this.marketDetailsService.createMarketDetails(marketCatalog);
    // }))
     await  this.redisService.setex(
      CachedKeys.getMarketCatalogueCacheKey(local)
     ,configuration.betfair.marketCatalogueTtl , JSON.stringify(marketCatalogs))
     const marketIds= marketCatalogs.map(market=>market.marketId).join(',')
    await  this.redisService.publish(CachedKeys.getBetfairMarketIdsCacheKey(),marketIds)
     await  this.redisService.setex(
      CachedKeys. getBetfairMarketIdsCacheKey()
     ,configuration.betfair.marketActiveIdsTtl , JSON.stringify(marketIds))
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

    /**
   * Periodically updates the navigation menu every hour.
   * Fetches the navigation menu and updates the cache with the navigation data.
   */
  @Cron( "0 0-23/1 * * *")
  async naviagationUpdate() {
    try{

      const  naviagations= await this.navigationService.getNavigationMenu();

      if( naviagations)
      await this.redisService.setex(CachedKeys.getBetfairNavigationCacheKey() ,3900, JSON.stringify( naviagations))


    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }
}
