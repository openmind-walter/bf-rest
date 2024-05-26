

export interface BaseNode {
  children: Array<EventType | Group | Event | Race | Market>;
  id: string | number;
  name: string;
  type: string;
}

interface Root extends BaseNode {
  id: 0;
  name: 'ROOT';
  type: 'GROUP';
  children: EventType[];
}

interface EventType extends BaseNode {
  id: string;
  name: string;
  type: 'EVENT_TYPE';
  children: Array<Group | Event | Race>;
}

interface Group extends BaseNode {
  id: string;
  name: string;
  type: 'GROUP';
  children: Array<Group | Event>;
}

interface Event extends BaseNode {
  id: string;
  name: string;
  countryCode: string;
  type: 'EVENT';
  children: Array<Group | Market | Event>;
}

interface Race extends BaseNode {
  id: string;
  name: string;
  startTime: string;
  type: 'RACE';
  venue: string;
  raceNumber: string;
  countryCode: string;
  children: Market[];
}

interface Market {
  exchangeId: string;
  id: string;
  marketStartTime: string;
  marketType: string;
  numberOfWinners: string;
  name: string;
  type: 'MARKET';
}

enum MarketType {
  FIXTURES = "Fixtures",
  FORECAST = "Forecast",
  REV_FORECAST = "Rev_forecast",
  RACE_WIN_DIST = "Race_win_dist",
  MATCH_BET = "Match_bet",
  WITHOUT_FAV = "Without_fav"
}

export enum NavMetaGroupType   {
  FIXTURES = "Fixtures",
  FORECAST = "Forecast",
  REV_FORECAST = "Rev forecast",
  RACE_WIN_DIST = "Race win dist",
  MATCH_BET = "Match bet",
  WITHOUT_FAV = "Without fav"
}


export {
  Event, Group, Market, EventType as NavEventType, Race, Root
};


