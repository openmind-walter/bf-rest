import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common';
import { MarketBettingType, MarketCatalogue, } from 'src/models';
import { EntryType } from 'src/models/entryTypeLevel';
import { READY_FOR_SETTLEMENT_STATES } from 'src/models/marketStatus';
import { MarketplaceNavEntry } from 'src/models/marketplaceNavEntry';
import { NavEntry, NavEntryType, extractParentEventName, getNavEntryOfType, getNavEntryProperty } from 'src/models/navEntry';
import { MarketSelection, SelectionDetails } from 'src/models/selectionDetails';
import { MarketDetails, MarketType } from '../../models/marketDetails';
import { SportType } from '../../models/sportType';
import { NavigationService } from './navigation.service';


@Injectable()
export class MarketDetailsService {

  constructor(private logger: LoggerService, private navigationService: NavigationService) { }

  /**
   * Creates market details for a given market catalogue.
   * @param marketCatalogue The market catalogue for which to create market details.
   * @returns A promise that resolves to the created market details.
   * @throws {InternalServerErrorException} If an error occurs while creating the market details.
   */
  async createMarketDetails(marketCatalogue: MarketCatalogue) {
    try {
      const marketDetails = (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/${marketCatalogue.marketId}`))?.data;
      if (!marketDetails) return await this.getWithDirtyCheckingInspection(marketCatalogue, marketDetails)
      return await this.addMarketDetails(marketCatalogue)
    }
    catch (error) {
      this.logger.error(
        `Error createMarket Catalog : ${error}`,
        MarketDetailsService.name,
      );
      throw new InternalServerErrorException(error.message);
    }

  }



  /**
   * Adds market details for a given market catalogue.
   *
   * @param marketCatalogue - The market catalogue containing the details of the market.
   * @returns A promise that resolves to the saved market details.
   * @throws {InternalServerErrorException} If an error occurs while adding the market details.
   */
  private async addMarketDetails(marketCatalogue: MarketCatalogue): Promise<MarketDetails> {
    try {
      const externalMarketId = marketCatalogue.marketId;
      const sportId = marketCatalogue.eventType.id;
      const marketStartTime = marketCatalogue.marketStartTime;

      const marketEntery = await this.navigationService.getNavigation()

      const navEntry = new NavEntry(marketEntery);

      let marketBettingType;
      let marketTypeName;
      let marketType;
      let competitionName
      let marketName;
      let raceName: string | null = null;
      let eventIds
      let eventId;
      let eventName
      let venue

      const isRacingSport = SportType.RACING_SPORTS.has(Number(sportId));
      if (isRacingSport) {
        raceName = marketCatalogue.marketName;
        competitionName = getNavEntryProperty(navEntry, NavEntryType.GROUP, NavEntry.getName)
        marketName = getNavEntryProperty(navEntry, NavEntryType.MARKET, NavEntry.getName) ??
          marketCatalogue.marketName;
      } else {
        marketName = marketCatalogue.marketName;
        competitionName = marketCatalogue?.competition?.name ?? getNavEntryProperty(navEntry, NavEntryType.GROUP, NavEntry.getName)

      }
      if (getNavEntryOfType(navEntry, NavEntryType.EVENT)) {
        eventId = navEntry.getEventId();
        eventName = getNavEntryProperty(navEntry, NavEntryType.EVENT, NavEntry.getName);
        venue = navEntry.getVenue();

      }
      else {
        eventId = marketCatalogue.event.id;
        eventName = marketCatalogue.event.name;
        venue = marketCatalogue.event.venue;
      }

      marketBettingType = marketCatalogue.description.bettingType;
      marketTypeName = marketCatalogue.description.marketType;
      marketType = await this.createOrGetMarketType(marketTypeName)


      if (navEntry) {
        eventIds = navEntry.getEventIds();
      } else {
        if (eventId) {
          eventIds = [eventId];
        }
      }
      const parentEventName = extractParentEventName(navEntry) ?? '';
      let marketDetails: MarketDetails;
      marketDetails.sport_id = Number(sportId);
      marketDetails.event_id = eventId || '';
      marketDetails.parent_events_ids = [eventIds];
      marketDetails.external_market_id = externalMarketId;
      marketDetails.marketName = marketName;
      marketDetails.market_start_time = new Date(marketStartTime);
      marketDetails.event_name = eventName || '';
      marketDetails.parent_event_name = parentEventName;
      marketDetails.competition_name = competitionName || '';
      marketDetails.race_name = raceName || '';
      marketDetails.venue = venue || '';
      marketDetails.market_betting_type = marketBettingType as MarketBettingType;
      marketDetails.market_type = marketType;
      const savedMarketDetails = (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_details`, marketDetails))?.data as MarketDetails;


      if (savedMarketDetails) {

        const marketCatalogueRunners = marketCatalogue.runners

        await Promise.all(marketCatalogueRunners?.map(async (runner) => {
          let selectionDetails: SelectionDetails;
          selectionDetails.external_selection_id = runner?.selectionId;
          selectionDetails.selection_name = runner?.runnerName;
          const resSelectionDetails = (await axios.post(`${process.env.API_SERVER_URL}/v1/api/selection_details`, selectionDetails))?.data as SelectionDetails;

          if (resSelectionDetails) {
            let marketSelection: MarketSelection
            marketSelection.handicap = runner.handicap;
            marketSelection.market_details_id = savedMarketDetails.id;
            const resMarketSelection = (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_selection`, marketSelection))?.data as MarketSelection;
          }
        }))

      }

      return savedMarketDetails;

    }
    catch (error) {
      this.logger.error(
        `Error  addMarketDetails : ${error}`,
        MarketDetailsService.name,
      );
      throw new InternalServerErrorException(error.message);
    }

  }

  /**
   * Updates the market details with the provided marketCatalogue.
   * @param marketDetails - The current market details.
   * @param marketCatalogue - The market catalogue containing the updated details.
   * @returns The updated market details.
   * @throws InternalServerErrorException if there is an error while updating the market details.
   */
  private async updateMarketDetails(marketDetails, marketCatalogue: MarketCatalogue) {
    const staleMarketDetails = { ...marketDetails, marketStartTime: marketCatalogue.marketStartTime }
    try {
      return (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_details/${marketDetails.marketId}`,
        staleMarketDetails
      ))?.data;
    } catch (error) {
      this.logger.error(
        `Error updateMarketDetails: ${error}`,
        MarketDetailsService.name,
      );
      throw new InternalServerErrorException(error.message);
    }

  }


  /**
   * Checks if the market is dirty by comparing the market start time in the `marketDetails`
   * object with the market start time in the `marketCatalogue` object. If the market is dirty,
   * it updates the `marketDetails` object and returns it. Otherwise, it returns the `marketDetails`
   * object as is.
   *
   * @param marketCatalogue - The market catalogue object.
   * @param marketDetails - The market details object.
   * @returns The updated `marketDetails` object if the market is dirty, otherwise the original `marketDetails` object.
   */
  private async getWithDirtyCheckingInspection(marketCatalogue: MarketCatalogue, marketDetails: MarketDetails) {
    const isMarketDirty =
      marketDetails.market_start_time.getTime()
      != new Date(marketCatalogue.marketStartTime)?.getTime();
    if (isMarketDirty) {
      return this.updateMarketDetails(marketDetails, marketCatalogue);
    }
    return marketDetails;
  }



  /**
   * Retrieves the details of active markets.
   * @returns {Promise<MarketDetails[]>} A promise that resolves to an array of MarketDetails objects.
   */
  async activeMarketDetails() {
    try {
      const market_details = await axios.get(`${process.env.API_SERVER_URL}/v1/api/statuses/${READY_FOR_SETTLEMENT_STATES}`)
      return market_details?.data ?? [] as MarketDetails[]
    } catch (error) {
      this.logger.error(
        `Error  find all: ${error}`,
        MarketDetailsService.name,
      );
    }

  }

  /**
   * Creates or gets a market type based on the provided market type name.
   * @param marketTypeName - The name of the market type.
   * @returns A promise that resolves to the MarketType object.
   */
  private async createOrGetMarketType(marketTypeName: string) {
    try {
      const marketType = (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_type/${marketTypeName}`))?.data as MarketType;
      if (marketType) return marketType;
      else
        return (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_type`, { market_type: marketTypeName }))?.data as MarketType;
    } catch (error) {
      this.logger.error(
        `Error  createOrGetMarketType: ${error}`,
        MarketDetailsService.name,
      );
    }

  }

  /**
   * Converts a MarketDetails object to a MarketplaceNavEntry object.
   * @param market - The MarketDetails object to convert.
   * @param raceName - The name of the race.
   * @returns The converted MarketplaceNavEntry object.
   */
  toNavEntry(market: MarketDetails, raceName: string) {
    const entry = new MarketplaceNavEntry();
    entry.id = market.id;
    entry.name = market.marketName;
    entry.type = EntryType.MARKET;
    entry.marketStartTime = market.market_start_time?.toString();
    entry.numberOfWinners = market?.number_of_winners;
    entry.marketType = market?.market_type.marke_type;
    entry.marketBettingType = market.market_betting_type;  // to check
    entry.raceName = raceName;
    entry.status = market?.market_status?.toString();
    return entry;
  }





}
