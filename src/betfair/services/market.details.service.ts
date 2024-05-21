import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common';

import { MarketBettingType, MarketCatalogue, MarketSelection, SelectionDetails } from 'src/models';
import { MarketDetails, MarketType } from '../../models/marketDetails';

import { EntryType } from 'src/models/entryTypeLevel';
import { MarketplaceNavEntry } from 'src/models/marketplaceNavEntry';
import { READY_FOR_SETTLEMENT_STATES } from 'src/models/marketStatus';
import { SportType } from '../../models/sportType';

@Injectable()
export class MarketDetailsService {

  constructor(private logger: LoggerService)
  { }

 async  createMarketDetails(marketCatalogue: MarketCatalogue )
  {
    try{
      const marketDetails= (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/${marketCatalogue.marketId}`))?.data;
      if(! marketDetails) return  await this.getWithDirtyCheckingInspection(marketCatalogue,marketDetails)
    return await  this.addMarketDetails(marketCatalogue)
    }
   catch (error) {
    this.logger.error(
      `Error createMarket Catalog : ${error}`,
      MarketDetailsService.name,
    );
    throw new InternalServerErrorException(error.message);
  }

  }



  private async addMarketDetails(marketCatalogue: MarketCatalogue ):Promise<MarketDetails>
  {
    try{
      const externalMarketId = marketCatalogue.marketId;
      const sportId = marketCatalogue.eventType.id;
      const marketStartTime = marketCatalogue.marketStartTime;
      const   competitionName=marketCatalogue.competition.name

    const  marketName=marketCatalogue.marketName;
      let raceName: string | null = null;
    const  eventId = marketCatalogue.event.id;
     const eventName = marketCatalogue.event.name;
    const  venue = marketCatalogue.event.venue;
      const isRacingSport = SportType.RACING_SPORTS.has(Number(sportId));
      if(isRacingSport)
          raceName=marketCatalogue.marketName;

    const  marketBettingType = marketCatalogue.description.bettingType;
     const marketTypeName = marketCatalogue.description.marketType;
    const  marketType= await this.createOrGetMarketType( marketTypeName)

    const eventIds=eventId;  // to  check
    const  parentEventName=''  // to check
  let marketDetails:MarketDetails;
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

  const savedMarketDetails=(await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_details`, marketDetails))?.data as MarketDetails;


 if(savedMarketDetails)
  {
    const marketCatalogueRunners = marketCatalogue.runners

    await Promise.all(marketCatalogueRunners?.map(async(runner)=>{
      let selectionDetails:SelectionDetails;
      selectionDetails.external_selection_id=runner?.selectionId;
      selectionDetails.selection_name=runner?.runnerName;
      const resSelectionDetails=(await axios.post(`${process.env.API_SERVER_URL}/v1/api/selection_details`, selectionDetails))?.data as SelectionDetails;

      if(resSelectionDetails)
        {
          let marketSelection: MarketSelection
          marketSelection.handicap=runner.handicap;
          marketSelection.market_details_id=savedMarketDetails.id;
          const resMarketSelection=(await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_selection`, marketSelection))?.data as MarketSelection;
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




 private async updateMarketDetails(marketDetails, marketCatalogue:MarketCatalogue)
  {
    const  staleMarketDetails={...marketDetails,marketStartTime: marketCatalogue.marketStartTime}
    try{
    return( await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_details/${marketDetails.marketId}`,
        staleMarketDetails
      ))?.data;
    }catch (error) {
        this.logger.error(
          `Error updateMarketDetails: ${error}`,
          MarketDetailsService.name,
        );
        throw new InternalServerErrorException(error.message);
      }

  }


  private async getWithDirtyCheckingInspection(marketCatalogue: MarketCatalogue ,marketDetails:MarketDetails)
  {
  const isMarketDirty =
    marketDetails.market_start_time.getTime()
        !=  new Date(marketCatalogue.marketStartTime)?.getTime();
if (isMarketDirty) {
  return this.updateMarketDetails(marketDetails, marketCatalogue);
}
return marketDetails;
  }



 async activeMarketDetails()
  {
    try{
     const market_details= await axios.get(`${process.env.API_SERVER_URL}/v1/api/statuses/${READY_FOR_SETTLEMENT_STATES}`)
    return market_details?.data ?? [] as MarketDetails[]
    }catch (error) {
      this.logger.error(
        `Error  find all: ${error}`,
        MarketDetailsService.name,
      );
    }

  }

  private async createOrGetMarketType( marketTypeName:string )
  {
    try{
      const marketType= (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_type/${marketTypeName}`))?.data as MarketType;
       if( marketType)  return  marketType;
      else
    return  (await axios.post(`${process.env.API_SERVER_URL}/v1/api/market_type`, {market_type:marketTypeName}))?.data as MarketType;
  }catch (error) {
    this.logger.error(
      `Error  createOrGetMarketType: ${error}`,
      MarketDetailsService.name,
    );
  }

  }

  toNavEntry( market: MarketDetails,raceName:string ) {
    const entry = new MarketplaceNavEntry();
    entry.id=market.id;
    entry.name=market.marketName;
    entry.type=EntryType.MARKET;
    entry.marketStartTime=market.market_start_time?.toString();
    entry.numberOfWinners=market?.number_of_winners;
    entry.marketType= market?.market_type.marke_type;
    entry.marketBettingType=market.market_betting_type;  // to check
    entry.raceName=raceName;
    entry.status=market?.market_status?.toString();
    return entry;
  }





}
