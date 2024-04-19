const MARKET_CATALOGUE_PREFIX_KEY = "mc_";
const BETFAIR_SESSION_PREFIX_KEY = "betfair-session-token";


export class MemcachedKeys {

  static getMarketCatalogueCacheKey(marketId: string, locale: string) {
    return MARKET_CATALOGUE_PREFIX_KEY + marketId + "_" + locale;
  }

  static getBetfairSessionTokenCacheKey() {
    return BETFAIR_SESSION_PREFIX_KEY;
  }

}
