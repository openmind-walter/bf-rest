import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common';
import { MarketBettingType, MarketCatalogue, MarketStatus, } from 'src/models';
import { READY_FOR_SETTLEMENT_STATES } from 'src/models/marketStatus';
import { NavEntry, NavEntryType, extractParentEventName, getNavEntryOfType, getNavEntryProperty } from 'src/models/navEntry';
import { MarketSelection, SelectionDetails } from 'src/models/selectionDetails';
import { arrayToObjectString, getIndex } from 'src/utlities';
import { MarketDetails, MarketType } from '../../models/marketDetails';
import { SportType } from '../../models/sportType';
import { MarketDetailsDTO } from '../dto/MarketDetails.dto';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';


@Injectable()
export class MarketDetailsService {
  constructor(private logger: LoggerService, private navigationService: NavigationService ,private sportService:SportService) {
    this.sportService.updateCachedSports();
   }
  /**
   * Creates market details for a given market catalogue.
   * @param marketCatalogue The market catalogue for which to create market details.
   * @returns A promise that resolves to the created market details.
   * @throws {InternalServerErrorException} If an error occurs while creating the market details.
   */
  async createMarketDetails(marketCatalogue: MarketCatalogue) {
    try {
      const marketDetails = (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/byEvent/${marketCatalogue.event.id}`))?.data?.result[0];
      if (marketDetails) return await this.getWithDirtyCheckingInspection(marketCatalogue, marketDetails)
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
  private async addMarketDetails(marketCatalogue: MarketCatalogue): Promise<MarketDetailsDTO> {
    try {

      const externalMarketId = marketCatalogue.marketId;
      const eventTypeId = marketCatalogue.eventType.id;
      const marketStartTime = marketCatalogue.marketStartTime;
      const eventMarket = await this.navigationService.getEventMarket(eventTypeId)

      const navEntry = null
      let marketTypeName;
      let marketType;
      let raceName: string | null = null;
      let eventIds
      const marketName = marketCatalogue.marketName;
      const competitionName = marketCatalogue?.competition?.name
       const  eventId = marketCatalogue.event.id;
       const  eventName = marketCatalogue.event.name;
        const venue = marketCatalogue.event.venue;
   
      const isRacingSport = SportType.RACING_SPORTS.has(Number(eventTypeId));
      if (isRacingSport) 
        raceName = marketCatalogue.marketName;

      marketTypeName = marketCatalogue.description.marketType;
      marketType = await this.createOrGetMarketType(marketTypeName)
      const market_type_id = marketType?.result[0]?.ID

      if (navEntry) {
        eventIds = navEntry.getEventIds();
      } else {
        if (eventId) {
          eventIds = [eventId];
        }
      }

      const parentEventName = extractParentEventName(navEntry) ?? '';
      let marketDetails = new MarketDetailsDTO();
   
      const  sportId= (await this.sportService.getSportBySportId(eventTypeId))
      console.log('=========>',sportId)
      marketDetails.SPORT_ID= Number(sportId);
      marketDetails.EVENT_ID = eventId || ''; //to do
      //to do
      marketDetails.PARENT_EVENTS_IDS = eventIds?.length > 0 ? arrayToObjectString(eventIds) : null;
      marketDetails.EXTERNAL_MARKET_ID = externalMarketId;
      marketDetails.MARKET_NAME = marketName;
      marketDetails.MARKET_START_TIME = new Date(marketStartTime);
      marketDetails.EVENT_NAME = eventName || '';
      marketDetails.PARENT_EVENT_NAME = parentEventName;
      marketDetails.COMPETITION_NAME = competitionName || '';
      marketDetails.RACE_NAME = raceName || '';
      marketDetails.VENUE = venue || '';
      marketDetails.MARKET_BETTING_TYPE = getIndex(MarketBettingType, marketCatalogue.description.bettingType) ?? 0;
      marketDetails.MARKET_TYPE_ID = market_type_id;
      marketDetails.MARKET_STATUS = MarketStatus.OPEN
      const marketId =null;
      const d= (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_details`, marketDetails));
      // console.log(d)
      if (marketId) {
        marketDetails.ID = marketId
        const marketCatalogueRunners = marketCatalogue.runners
        await Promise.all(marketCatalogueRunners?.map(async (runner) => {
          let selectionDetails: SelectionDetails = new SelectionDetails();
          selectionDetails.EXTERNAL_SELECTION_ID = runner?.selectionId;
          selectionDetails.SELECTION_NAME= runner?.runnerName;
          const selectionId = (await axios.post(`${process.env.API_SERVER_URL}/v1/api/selection_details`, selectionDetails))?.data?.result[0]?.INSERT_SELECTION_DETAILS;

          if (selectionId) {
            let marketSelection: MarketSelection = new MarketSelection()
            marketSelection.MARKET_DETAILS_ID = selectionId
            marketSelection.HANDICAP = runner?.handicap;
            marketSelection.HANDICAP = marketId
            await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_selection`, marketSelection);
          }
        }))
        return marketDetails
      }
      else
     { this.logger.error(
        `Error unable to create  MarketDetails : `,
        MarketDetailsService.name,
      );
      return null;
    }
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
    const isMarketDirty = new Date(
      marketDetails.market_start_time)?.getTime()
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
      const market_details = await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/statuses/${READY_FOR_SETTLEMENT_STATES}`)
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


  async getMarketDetails() {
    try {

      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details`))?.data?.result as MarketDetails[];



    } catch (error) {
      this.logger.error(
        `Error  getMarketDetails: ${error}`,
        MarketDetailsService.name,
      );
    }

  }




}
