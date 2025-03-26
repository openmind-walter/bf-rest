
import { Injectable } from '@nestjs/common';
import { NavigationService } from './navigation.service';
import { MarketCatalogService } from './market.catalog.service';
import { LoggerService } from 'src/common';
import { EventMarketDto, MarketEvent } from '../dto/eventMarket.dto';
import { findNavEvent } from 'src/utlities/navaigation';
import configuration from 'src/configuration';
import { MarketCatalogue } from 'src/models';


@Injectable()
export class MarketEventService {
  constructor(private navigationService: NavigationService, private marketCatalogService: MarketCatalogService, private logger: LoggerService) { }


  /**
* Retrieves event and market details based on the given event ID.
*
* @param id - The ID of the event to retrieve details for.
* @returns A promise that resolves to an EventMarketDto object containing event and market details, or null if not found.
*/

  async getEventMarket(id, locale = configuration.betfair.defualtLocal, getMarketsOnly = false) {
    const eventTypes = await this.navigationService.getFilterdRootMenu(locale)
    if (eventTypes) {
      const eventNav = findNavEvent(eventTypes, id)
      if (!eventNav) return []
      const { event, parent } = eventNav;
      let markets: MarketCatalogue[] = await this.marketCatalogService.getMarketsByEvent(id, locale);
      if (markets) {
        let sortMaketOrder = (await this.navigationService.getEvent(id, locale))?.map(navMarket => navMarket?.name);
        // Sort markets by sortMaketOrder
        if (sortMaketOrder?.length) {
          markets.sort((a, b) => {
            const indexA = sortMaketOrder.indexOf(a.marketName);
            const indexB = sortMaketOrder.indexOf(b.marketName);
            return (indexA === -1 ? markets.length : indexA) - (indexB === -1 ? markets.length : indexB);
          });
        }
        if (getMarketsOnly) return markets;
        let marketEvent = new MarketEvent()
        marketEvent.id = event.id;
        marketEvent.name = event.name;
        marketEvent.competitionName = markets[0]?.competition?.name;
        marketEvent.countryCode = markets[0]?.event?.countryCode
        marketEvent.openDate = markets[0]?.event?.openDate
        marketEvent.timezone = markets[0]?.event?.timezone
        marketEvent.venue = markets[0]?.event?.venue ? markets[0]?.event?.venue : null
        return new EventMarketDto(marketEvent, parent, markets)
      }
      return null
    }

    try {
    } catch (error) {
      this.logger.error(
        `Error navigation get event markets ${error}`,
        NavigationService.name,
      );
    }

  }

}
