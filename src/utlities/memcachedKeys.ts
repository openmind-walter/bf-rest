export const MARKET_CATALOGUE_PREFIX_KEY = "mc_";
export const BETFAIR_SESSION_PREFIX_KEY = "betfair-token_";

const BETFAIR_NAVIGATION_PREFIX_KEY = "betfair_navigation";

const BETFAIR_ACTIVE_MARKET_IDS = "bf_active_market_ids";

const ACTIVE_SPORT_IDS = "active_sport";
const SPORT_CHANGE = "db:changes:sport"
const BETFAIR_SESSION = "betfair_token_quote"
const EVENT_MARKETS = "event_markets"
const MATCH_ODDS_MARKET = 'market_odds_market'
const SOCCER_FIXTURE='soccer_fixture'
const ACTIVE_SPORT_IDS_WL = "active_sport_wl";
export class CachedKeys {

  static getMarketCatalogueCacheKey(locale: string) {
    return MARKET_CATALOGUE_PREFIX_KEY + locale
  }

  static getBetfairSessionTokenCacheKey(user_id) {
    return BETFAIR_SESSION_PREFIX_KEY + user_id;
  }

  static getBetfairSessionCacheKey() {
    return BETFAIR_SESSION;
  }
  static getBetfairNavigationCacheKey() {
    return BETFAIR_NAVIGATION_PREFIX_KEY;
  }

  static getBetfairMarketIdsCacheKey() {
    return BETFAIR_ACTIVE_MARKET_IDS;
  }

  static getSportIdsCacheKey() {
    return ACTIVE_SPORT_IDS;
  }
  static getSportDBChangeCacheKey() {
    return SPORT_CHANGE;
  }
  static getEventMarketsCacheKey(eventId: string) {
    return EVENT_MARKETS + eventId
  }

  static getMatchOddsMarketsCacheKey(eventTypeId: string,) {
    return MATCH_ODDS_MARKET + eventTypeId
  }

  static getSoccerFixture()
  {
    return SOCCER_FIXTURE
  }

  static getSportIdsCacheWLKey(domain_name) {
    return ACTIVE_SPORT_IDS_WL+"_"+domain_name;
  }
}
