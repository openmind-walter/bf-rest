import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';

import { EntryType } from 'src/models/entryTypeLevel';
import { MarketDetails } from 'src/models/marketDetails';
import { MarketplaceNavEntry } from 'src/models/marketplaceNavEntry';
import { GroupService } from './group.service';
import { MarketDetailsService } from './market.details.service';
import { SportService } from './sport.service';

@Injectable()
export class NavigationService {

  constructor(private logger: LoggerService, private marketDetailsService: MarketDetailsService,
    private sportService: SportService, private groupService: GroupService) { }
  async getNavigation() {
    try {
      const details = await this.marketDetailsService.activeMarketDetails();

      if (details?.length > 0) {
        const filterInactive = await this.filterInactiveEntries(details)
        const rootNavigation = new MarketplaceNavEntry();
        for (let i = 0; i < filterInactive?.length; i++) {
          this.addMarketNavigation(details[i], rootNavigation)
        }
        rootNavigation.name = "ROOT";
        return rootNavigation;
      }
      return null;
    } catch (error) {
      this.logger.error(
        `Error  getNavigation(): ${error}`,
        NavigationService.name,
      );
    }
  }
  private async filterInactiveEntries(details: MarketDetails[]) {
    try {
      const sportIds: number[] = [];
      const groupIds: number[] = [];
      // const eventIds: number[] = [];
      const marketIds: number[] = [];

      details.forEach(detailsInfo => {
        sportIds.push(detailsInfo.sportId);
        if (detailsInfo.groupId !== undefined) {
          groupIds.push(detailsInfo.groupId);
        }
        // eventIds.push(detailsInfo.eventId);
        marketIds.push(detailsInfo.marketId);
      });

      return await this.filterEntries(details, groupIds, marketIds)
    } catch (error) {
      this.logger.error(
        `Error  filterInactiveEntries: ${error}`,
        NavigationService.name,
      );
    }

  }







  private async filterEntries(
    details: MarketDetails[],
    groupIds: number[],
    marketIds: number[]
  ): Promise<MarketDetails[]> {

    const activeSports = (await this.sportService.getSports())?.map(sport => sport.id)
    const activeGroups = (await this.groupService.getEnabledGroups(groupIds, true))?.map(group => group.id);
    return details.filter(marketDetails => {
      const isRequiredEntriesActive =
        activeSports.includes(marketDetails.sportId) &&
        marketIds.includes(marketDetails.marketId);
      // eventIds.includes(marketDetails.eventId) &&

      if (marketDetails.groupId !== undefined) {
        return isRequiredEntriesActive && activeGroups.includes(marketDetails.groupId);
      }
      return isRequiredEntriesActive;
    });

  }


  addMarketNavigation(detailsInfo: MarketDetails, entryEvent: MarketplaceNavEntry) {
    let entery = entryEvent;
    let entryMarket =
      entryEvent.getChildren(EntryType.MARKET, detailsInfo.id);
    if (entryMarket) {
      entryMarket = this.marketDetailsService.toNavEntry(detailsInfo, entryEvent?.raceName)
      entery.addChild(entryEvent);
    }
    return entery;

  }



}
