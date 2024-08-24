import { Injectable, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys, formatToCustomDateString, sleep } from 'src/utlities';
import { MarketCatalogService } from './market.catalog.service';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';
import { Client } from 'pg';
import { Placebet } from 'src/models/placebet';
import { MarketDetailsService } from './market.details.service';



@Injectable()
export class MarketUpdateService   implements OnModuleInit {

  private client: Client;
  constructor(
    private marketCatalogService: MarketCatalogService,
    private redisService: RedisMultiService,
    private logger: LoggerService,
    private navigationService: NavigationService,
    private redisMultiService: RedisMultiService,
    private sportService: SportService,
    private marketDetailsService: MarketDetailsService,
  ) {
 
  }
  onModuleInit() {
setTimeout(() => {
  this.updateActiveSports();
  this.subscribeDBSportUpdate();
  
}, 40000);
  }



  async updateMarketDetails()
  {
      try {
        await await  this.marketDetailsService.checkUpdateFromPlaceBet()
          this.client = new Client({
              connectionString: process.env.POSTGRES_URL
          });
          await this.client.connect();

          this.client.on('notification', async (msg) => {
              console.log('DB place bet notification ', msg)
              const placebet = JSON.parse(msg?.payload) as Placebet;
            if( placebet)
            await  this.marketDetailsService.getCheckMarketDetilsUpdate(placebet.MARKET_ID)      
          });
          await this.client.query('LISTEN placebet');

      } catch (err) {
          this.logger.error(` subscribe placebet databse notification : can't connect  to database`, MarketUpdateService.name);
      }

  }



  async updateActiveSports() {
    try {
      const sports = await this.sportService.updateCachedSports();
      if (sports?.length) {
        await this.marketCataloguesUpdate()
        await this.naviagationUpdate();
      }
      else
        this.logger.error(
          ` Update  Active Sports from API Server `,
          MarketUpdateService.name,
        );
    } catch (error) {
      this.logger.error(
        ` Update  Active Sports : ${error}`,
        MarketUpdateService.name,
      );
    }
  }



  /**
 * This function subscribes to a specific Redis topic  it calls the `updateCachedSports`
 *  method of the SportService to refresh the cached sports data.
 * @returns {Promise<void>} A promise that resolves when the subscription is set up.
 */
  async subscribeDBSportUpdate() {
    await this.redisMultiService.subscribe(configuration.redis.client.clientFrontEndSub,
      CachedKeys.getSportDBChangeCacheKey(), async () => {
        const data = await this.sportService.updateCachedSports();
        if (data) console.log(formatToCustomDateString(new Date()), MarketUpdateService.name, ' Active Sports updated');
      }
    )
  }



  /**
   * Periodically updates the market catalogues every minute.
   * Fetches market updates and updates the cache with market catalogues and active market IDs.
   */
  @Cron("0 */5 * * * *")
  private async marketCataloguesUpdate() {
    try {
      const sportsIds = await this.sportService.getCachedSportsID();
      if (sportsIds?.length) {
        for (const local of configuration.betfair.localeSupported) {
          const marketCatalogs = [];
          
          for (const sportsId of sportsIds) {
            try {
              const result = await this.marketCatalogService.getMarketUpdate(
                configuration.betfair.marketCatalogNumberMarketsPerRequest,
                local,
                [sportsId]
              );
              
              if (result?.length > 0) {
                console.log(formatToCustomDateString(new Date()), 'BF-REST', MarketUpdateService.name, `Market cache updated for sport ${sportsId}`, result.length);
              }
              
              marketCatalogs.push(...(result?.length === 0 ? [] : result));
              
              // Wait for 3 seconds before the next request
              await sleep(3000);
            } catch (error) {
              console.error(formatToCustomDateString(new Date()), 'BF-REST', `Failed to fetch market update for sportsId ${sportsId}:`, error);
            }
          }
          const sortedMarketCatalogs = marketCatalogs.sort((a, b) => new Date(b.marketStartTime).getTime() - new Date(a.marketStartTime).getTime());
  
          if (sortedMarketCatalogs.length > 0) {
            await this.redisService.set(
              configuration.redis.client.clientFrontEnd,
              CachedKeys.getMarketCatalogueCacheKey(local),
              configuration.betfair.marketCatalogueTtl,
              JSON.stringify(sortedMarketCatalogs),
            );
            console.log(formatToCustomDateString(new Date()), 'BF-REST', MarketUpdateService.name, 'Market cache updated for local', local, sortedMarketCatalogs.length);
          }
          await sleep(5000);
        }
      }
    } catch (error) {
      this.logger.error(`error marketCataloguesUpdate : ${error}`, MarketUpdateService.name);
    }
  }
  

  /**
   * Periodically updates the navigation menu every hour.
   * Fetches the navigation menu and updates the cache with the navigation data.
   */
  @Cron('0 0-23/1 * * *')
  private async naviagationUpdate() {
    try {
      const naviagations = await this.navigationService.getNavigationMenu();
      if (naviagations) 
        console.log(formatToCustomDateString(new Date()),'BF-REST',MarketUpdateService.name, 'Menu naviagation updated');
    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }
}
