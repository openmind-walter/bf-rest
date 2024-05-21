import { MarketBettingType, MarketStatus } from "src/models";


export class MarketDetails {
  id: number;
  sport_id: number;
  event_id: string;
  parent_events_ids: string[];
  external_market_id: string;
  marketName: string;
  market_start_time: Date;
  event_name: string;
  parent_event_name: string;
  competition_name: string;
  race_name: string;
  venue: string;
  market_betting_type: MarketBettingType;
  market_type: MarketType;
  sportId?: number;
  groupId?: number;
  eventId?: number;
  marketId?: number;
  market_status? :MarketStatus
  number_of_winners?:number
}

export class MarketType {
  id: number
  marke_type: string;


}


