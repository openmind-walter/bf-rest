import configuration from "src/configuration"

export const MARKET_CATALOGUE_PREFIX_KEY = 'mc_'
export const BETFAIR_SESSION_PREFIX_KEY = 'betfair-token_'

const BETFAIR_NAVIGATION_PREFIX_KEY = 'betfair_navigation_key'
const ACTIVE_SPORT_IDS = 'active_sport'
const SPORT_CHANGE = 'db:changes:sport'
const BETFAIR_SESSION = 'betfair_token_quote'
const EVENT_MARKETS = 'event_markets'
const MATCH_ODDS_MARKET = 'market_odds_market'
const SOCCER_FIXTURE = 'soccer_fixture'
const ACTIVE_SPORT_IDS_WL = 'active_sport_wl'
const NEXT_RACE = 'next_race'
const TODAY_MARKETS = 'today_market'
const TOMORROW_MARKETS = 'tomorrow_market'
const MATCHODDMARKETS = 'match_odd_Market'
const IN_PLAY_MARKETS = 'in_play_Market';
const EVENT_TYPE_MARKETS = "event_type_markets"
const MARKET = "market"
const MARKET_HIGhLIGHTS = "market_highlights"
const SPORTS = "sports"
const SPORT = "sport"
const UN_MACHED_BET = 'unmached_bet'
export class CachedKeys {
  static getMarketCatalogueCacheKey(locale: string) {
    return MARKET_CATALOGUE_PREFIX_KEY + locale
  }

  static getBetfairSessionTokenCacheKey(user_id) {
    return BETFAIR_SESSION_PREFIX_KEY + user_id
  }

  static getBetfairSessionCacheKey() {
    return BETFAIR_SESSION
  }
  static getBetfairNavigationCacheKey(locale: string) {
    return BETFAIR_NAVIGATION_PREFIX_KEY + "_" + locale
  }

  static getSportIdsCacheKey() {
    return ACTIVE_SPORT_IDS
  }
  static getSportDBChangeCacheKey() {
    return SPORT_CHANGE
  }
  static getEventMarketsCacheKey(locale, eventId: string) {
    return EVENT_MARKETS + "_" + locale + "_" + eventId
  }

  static getMatchOddsMarketsCacheKey(eventTypeId: string) {
    return MATCH_ODDS_MARKET + eventTypeId
  }

  static getSoccerFixture(locale: string) {
    return SOCCER_FIXTURE + `_${locale}`
  }

  static getSportIdsCacheWLKey(domain_name) {
    return ACTIVE_SPORT_IDS_WL + '_' + domain_name
  }
  static getNextRace(locale, eventType: number) {
    return NEXT_RACE + '_' + locale + "_" + eventType
  }

  static getSports(locale) {
    return SPORTS + '_' + locale;
  }

  static getNav(id, locale) {
    return SPORT + '_' + id + '_' + locale
  }

  static getTodayTomorrowMarkets(
    locale: string,
    date: 'today' | 'tomorrow',
    maxResults: number,
    eventTypes?: string
  ) {
    const dateType = date == 'today' ? TODAY_MARKETS : TOMORROW_MARKETS
    return (eventTypes ? dateType + '_' + locale + "_" + eventTypes : dateType + '_') + maxResults
  }

  static getMatchOddMarketsCacheKey(eventType, locale, maxResults) {
    return MATCHODDMARKETS + '_' + locale + '_' + eventType + "_" + maxResults
  }

  static getInPlayMarkets(locale: string, maxResults: number, eventTypes?: string,) {
    const cahcheKey = IN_PLAY_MARKETS + "_" + "_" + maxResults;
    return eventTypes ? cahcheKey + "_" + locale + '_' + eventTypes : cahcheKey + "_" + locale
  }

  static getMarket(locale, marketId) {
    return MARKET + "_" + locale + "_" + marketId
  }
  static getEventTypeMarkets(locale: string, eventTypeId) {
    return EVENT_TYPE_MARKETS + '_' + locale + '_' + eventTypeId;
  }
  static getMarketHighLights(locale = configuration.betfair.defualtLocal, eventTypeIds: string, maxResults) {
    return MARKET_HIGhLIGHTS + "_" + locale + eventTypeIds + "_" + maxResults;
  }

  static getUnmachedBet(placeBetId, bfBetId) {
    return UN_MACHED_BET + "_" + placeBetId + "_bf_" + bfBetId;
  }
}
