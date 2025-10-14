import { MarketBettingType } from "src/models/bfApiTypes";


const ENV_DEV_UAT = process.env.API_SERVER_URL?.includes('dev') || process.env.API_SERVER_URL?.includes('uat');
export default {
  betfair: {
    exchangeUrl: 'https://api.betfair.com/exchange/betting/json-rpc/v1',
    navigationUrl:
      'https://api.betfair.com/exchange/betting/rest/v1/en/navigation/menu.json',
    ACCOUNT_URLS: {
      accounts: 'https://api.betfair.com/exchange/account/json-rpc/v1',
    },
    localeSupported: [
      'en',
      'da',
      'de', 'it', 'pt', 'ru', 'es', 'sv'
    ],
    defualtLocal: 'en',
    marketCatalogueTtl: 30,
    nextraceTtl: 90,
    sportsTtl: 1200,
    navTtl: 900,
    todayRaceNavTtl: 90,
    eventGroupNavTtl: 300,
    todayMarketsTtl: 220,
    tomorrowMarketsTtl: 600,
    marketTtl: 100,
    eventMarketsTtl: 80,
    MatchOddMarkeTtl: 220,
    InPlayMarkeTtl: 40,
    markethighLightsTtl: 60,
    updateMarketCatalogueSeconds: 60,
    marketCatalogNumberMarketsPerRequest: 100,
    fromCurrency: 'GBP',
    naviagtionTtl: 3000,
    defaultMaxResults: 100,
    races: [7, 4339],
    disabledMarketTypes: ['ALT_TOTAL_GOALS','COMBINED_TOTAL'],
    disabledMarketBettingType:
      [
        // "LINE"
      ],
    unmatchedBetTtl: 300,
    disabledMarkets: ['Goal Lines','Total Points'],
    activeSport:["1","2","3","4","7","7522","4339"]
    //  ENV_DEV_UAT ?: []
  },
  redis: {
    bfHashMapKey: 'mc_hash_map',
    client: {
      clientFrontEndSub: process.env.REDIS_FE_URL + '_subscribe',
      clientFrontEndPub: process.env.REDIS_FE_URL + '_publish',
      clientFrontEnd: process.env.REDIS_FE_URL,
      clientBackEnd: process.env.REDIS_BE_URL,
      clientBackendEndPub: process.env.REDIS_BE_URL + '_publish',
    },
    topic: {
      defaultbetfairCatlog: 'defaultbetfairCalog',
    },
    bfHashUnMatchedKey: 'bf_unmatched_bet',
  },
}
