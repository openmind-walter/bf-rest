export const MARKET_CATALOGUE_PREFIX_KEY = "mc_";
const BETFAIR_SESSION_PREFIX_KEY = "betfair-token_";

const BETFAIR_NAVIGATION_PREFIX_KEY = "betfair_navigation";

const BETFAIR_ACTIVE_MARKET_IDS = "bf_active_market_ids";

const ACTIVE_SPORT_IDS = "active_sport_ids";


export class CachedKeys {

  static getMarketCatalogueCacheKey(locale: string) {
    return MARKET_CATALOGUE_PREFIX_KEY  + locale
  }

  static getBetfairSessionTokenCacheKey(bf_username) {
    return BETFAIR_SESSION_PREFIX_KEY + bf_username;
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

}
