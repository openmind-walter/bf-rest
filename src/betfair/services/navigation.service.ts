import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import { EntryType } from 'src/models/entryTypeLevel';
import { MarketBettingType } from 'src/models/marketBettingType';
import { MarketDetails } from 'src/models/marketDetails';
import { MarketplaceNavEntry } from 'src/models/marketplaceNavEntry';
import { getValueFromIndex } from 'src/utlities';
import { GroupService } from './group.service';
import { SportService } from './sport.service';

@Injectable()
export class NavigationService {

  constructor(private logger: LoggerService,
    private sportService: SportService, private groupService: GroupService
  ) { }
  async getNavigation(details ) {
    try {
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
        activeSports?.includes(marketDetails.sportId) &&
        marketIds?.includes(marketDetails.marketId);
      // eventIds.includes(marketDetails.eventId) &&

      if (marketDetails.groupId !== undefined) {
        return isRequiredEntriesActive && activeGroups?.includes(marketDetails.groupId);
      }
      return isRequiredEntriesActive;
    });

  }


  addMarketNavigation(detailsInfo: MarketDetails, entryEvent: MarketplaceNavEntry) {
    let entery = entryEvent;
    let entryMarket =
      entryEvent.getChildren(EntryType.MARKET, detailsInfo.id);
    if (entryMarket) {
      entryMarket = this.toNavEntry(detailsInfo, entryEvent?.raceName)
      entery.addChild(entryEvent);
    }
    return entery;

  }

   /**
   * Converts a MarketDetails object to a MarketplaceNavEntry object.
   * @param market - The MarketDetails object to convert.
   * @param raceName - The name of the race.
   * @returns The converted MarketplaceNavEntry object.
   */
   private toNavEntry(market: MarketDetails, raceName: string) {
    const entry = new MarketplaceNavEntry();
    entry.id = market.id;
    entry.name = market.market_name;
    entry.type = EntryType.MARKET;
    entry.marketStartTime = market.market_start_time?.toString();
    entry.numberOfWinners = market?.number_of_winners;
    entry.marketType = market?.market_type.marke_type;
    entry.marketBettingType = getValueFromIndex( MarketBettingType,market.market_betting_type);  // to check
    entry.raceName = raceName;
    entry.status = market?.market_status?.toString();
    return entry;
  }

}
