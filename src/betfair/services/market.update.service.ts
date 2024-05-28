import { Injectable, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';

import { catchError, concatMap, from, map, of } from 'rxjs';
import { RedisService } from 'src/redis/redis.service';
import { CachedKeys } from 'src/utlities';
import { MarketCatalogService } from './market.catalog.service';
import { NavigationService } from './navigation.service';
@Injectable()
export class MarketUpdateService   implements OnModuleInit   {

  constructor(private marketCatalogService:MarketCatalogService,
    private redisService: RedisService,
    private logger: LoggerService,
    private navigationService:NavigationService
  )
  {}

  onModuleInit() {
   this.naviagationUpdate();
  }

    /**
   * Periodically updates the market catalogues every minute.
   * Fetches market updates and updates the cache with market catalogues and active market IDs.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async marketCataloguesUpdate() {
try{


  const promiseArray =configuration.betfair.localeSupported.map(local =>this.marketCatalogService.getMarketUpdate(configuration.betfair.marketCatalogNumberMarketsPerRequest, local))

  // Convert the array to an Observable
  const observable = from(promiseArray);
  from(configuration.betfair.localeSupported).pipe(
    concatMap(local =>
      from(this.marketCatalogService.getMarketUpdate(configuration.betfair.marketCatalogNumberMarketsPerRequest, local)).pipe(
        map(marketCatalogs => ({ local, marketCatalogs })),
        catchError(err => {
          console.error(`Error fetching market catalogs for locale ${local}: ${err}`);
          return of({ local, marketCatalogs: [] }); // Continue with an empty marketCatalogs array
        })
      )
    )
  ).subscribe({
    next: async ({ local, marketCatalogs }) => {
      if (!marketCatalogs) {
        console.error(`marketCatalogs is undefined for locale ${local}`);
        return;
      }

      // Store the market catalogs in Redis
      await this.redisService.setex(
        CachedKeys.getMarketCatalogueCacheKey(local),
        configuration.betfair.marketCatalogueTtl,
        JSON.stringify(marketCatalogs)
      );

      const marketIds = marketCatalogs.map(market => market.marketId).join(',');

      // Log the number of market catalogs
      console.log(marketCatalogs.length);

      // Publish and store the market IDs in Redis
      await this.redisService.publish(CachedKeys.getBetfairMarketIdsCacheKey(), marketIds);
      await this.redisService.setex(
        CachedKeys.getBetfairMarketIdsCacheKey(),
        configuration.betfair.marketActiveIdsTtl,
        JSON.stringify(marketIds)
      );

      // Uncomment this block if additional processing is needed
      // if (local === configuration.betfair.localeSupported[0]) {
      //   await Promise.all(marketCatalogs.map(async (marketCatalog) => {
      //     await this.marketDetailsService.createMarketDetails(marketCatalog);
      //   }));
      // }
    },
    error: (err) => {
      this.logger.error(
        `error marketCataloguesUpdate for local: ${err}`,
        MarketUpdateService.name,
      );
    },
    complete: () => {
      console.log('Finished fetching all market catalogs with local.');
    }
  });
} catch (error) {
  this.logger.error(
    `error marketCataloguesUpdate: ${error}`,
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
        {
       await this.redisService.setex(CachedKeys.getBetfairNavigationCacheKey() ,3900, JSON.stringify( naviagations))
      console.log('Finished Fetching All Market Navigation ');
      }

    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }
}
