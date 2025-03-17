
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import {  formatToCustomDateString, getSupportedLocales } from 'src/utlities';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';
import { Process, Processor } from '@nestjs/bull';








@Processor('marketupdate')
export class MarketUpdateService {
  constructor(
    private logger: LoggerService,
    private navigationService: NavigationService,
    private sportService: SportService
  ) { }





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












}
