export const MARKET_CATALOGUE_PREFIX_KEY = "mc_";
const BETFAIR_SESSION_PREFIX_KEY = "betfair-token_";


export class MemcachedKeys {

  static getMarketCatalogueCacheKey(marketId: string, locale: string) {
    return MARKET_CATALOGUE_PREFIX_KEY  + locale + "_"+ marketId;
  }

  static getBetfairSessionTokenCacheKey(bf_username) {
    return BETFAIR_SESSION_PREFIX_KEY + bf_username;
  }

}
