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
    disabledMarketTypes: [],
    disabledMarketBettingType:
      [
        // "LINE"
      ],
    unmatchedBetTtl: 300,
    disabledMarkets: [
      // 1st Innings
      // '1st Innings 6-Over Run Line',
      // '1st Innings 10 Overs Line',
      // '1st Innings 15 Overs Line',
      // '1st Innings 20 Overs Line',
      // '1st Innings 25 Overs Line',   // 🔹 added
      // '1st Innings 30 Overs Line',
      // '1st Innings 35 Overs Line',   // 🔹 added
      // '1st Innings 40 Overs Line',
      // '1st Innings 50 Overs Line',
      // '1st Innings Runs Line',

      // // 2nd Innings
      // '2nd Innings 6-Over Run Line',
      // '2nd Innings 10 Overs Line',
      // '2nd Innings 15 Overs Line',
      // '2nd Innings 20 Overs Line',
      // '2nd Innings 25 Overs Line',   // 🔹 added
      // '2nd Innings 30 Overs Line',
      // '2nd Innings 35 Overs Line',   // 🔹 added
      // '2nd Innings 40 Overs Line',
      // '2nd Innings 50 Overs Line',
      // '2nd Innings Runs Line',

      // // 3rd Innings
      // '3rd Innings 6-Over Run Line',
      // '3rd Innings 10 Overs Line',
      // '3rd Innings 15 Overs Line',
      // '3rd Innings 20 Overs Line',
      // '3rd Innings 25 Overs Line',   // 🔹 added
      // '3rd Innings 30 Overs Line',
      // '3rd Innings 35 Overs Line',   // 🔹 added
      // '3rd Innings 40 Overs Line',
      // '3rd Innings 50 Overs Line',
      // '3rd Innings Runs Line',

      // // 4th Innings
      // '4th Innings 6-Over Run Line',
      // '4th Innings 10 Overs Line',
      // '4th Innings 15 Overs Line',
      // '4th Innings 20 Overs Line',
      // '4th Innings 25 Overs Line',   // 🔹 added
      // '4th Innings 30 Overs Line',
      // '4th Innings 35 Overs Line',   // 🔹 added
      // '4th Innings 40 Overs Line',
      // '4th Innings 50 Overs Line',
      // '4th Innings Runs Line'
    ]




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
