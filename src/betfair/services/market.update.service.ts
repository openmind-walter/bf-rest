import { OnModuleInit } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { CachedKeys, formatToCustomDateString, getSupportedLocales } from 'src/utlities';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';
import { Cache } from '@nestjs/cache-manager';
import { Process, Processor } from '@nestjs/bull';
import { Cron } from '@nestjs/schedule/dist';







@Processor('marketupdate')
export class MarketUpdateService implements OnModuleInit {
  constructor(
    private logger: LoggerService,
    private navigationService: NavigationService,
    private sportService: SportService,
    private readonly cacheManager: Cache
  ) { }
  onModuleInit() {
    this.cleanupRedis();
  }





  @Cron('0 * * * *')
  async cleanupRedis() {
    try {
      await this.cacheManager.reset();
    } catch (err) {
      this.logger.error('Error during Redis cache cleanup', err);
    }
  }




  @Process('update-active-sport')
  async updateActiveSports() {
    try {
      const sports = await this.sportService.updateCachedSports();
      if (!sports?.length)
        this.logger.error(
          ` Update  Active Sports from API Server `,
          MarketUpdateService.name,
        );
      console.log(formatToCustomDateString(new Date()), 'BF-REST', `Active Sport of quote updated`);

      return { success: true };
    } catch (error) {
      this.logger.error(
        ` Update  Active Sports : ${error}`,
        MarketUpdateService.name,
      );
    }
  }


  @Process('update-white-labels-active-sport')
  async whiteLabelsActiveSportUpdate() {
    try {
      await this.sportService.updateActiveSportOfWhiteLabels()
      return { success: true };
    } catch (error) {
      this.logger.error(
        ` white Labels Active Sport Update : ${error}`,
        MarketUpdateService.name,
      );
    }
  }






  private async updateSportFixture(locale = configuration.betfair.defualtLocal) {
    try {
      await this.navigationService.updateSoccerFixtures(locale)
    } catch (error) {
      this.logger.error(
        `error update sport fixture: ${error}`,
        MarketUpdateService.name,
      );
    }
  }
  @Process('update-navigation')
  async naviagationUpdate() {
    try {
      const getLocales = getSupportedLocales();
      const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
      for (const locale of getLocales) {
        const naviagations = await this.navigationService.getNavigationMenu(locale);

        if (naviagations) {
          await this.updateSportFixture(locale);
          console.log(formatToCustomDateString(new Date()), 'BF-REST', MarketUpdateService.name, `Menu navigation updated for locale: ${locale}`);
        }
        await delay(3000);
      }
      return { success: true };

    } catch (error) {
      this.logger.error(
        `error naviagationUpdate: ${error}`,
        MarketUpdateService.name,
      );
      return { success: false, error };
    }
  }







}
