export default {
  betfair: {
    exchangeUrl: 'https://api.betfair.com/exchange/betting/json-rpc/v1',
    navigationUrl:"https://api.betfair.com/exchange/betting/rest/v1/en/navigation/menu.json",
    ACCOUNT_URLS: {
      accounts: "https://api.betfair.com/exchange/account/json-rpc/v1"
    },
     defualtMatchOddsSport:["1", "2", "4" , "7552" ,"27454571","6423"],
    localeSupported: ['en',
      //  'da'
      //  'de',  'it', 'pt', 'ru', 'es', 'sv'
      ],
    defualtLocal:'en',
    bfResponseCachTime: 800,
    marketCatalogueTtl: 280,
    marketActiveIdsTtl:432000,
    updateMarketCatalogueSeconds: 60,
    marketCatalogNumberMarketsPerRequest: 100,
    fromCurrency: "GBP",

  },
  redis:{
    bfHashMapKey:'mc_hash_map',
    client:{
     clientFrontEndSub:process.env.REDIS_FE_URL +'_subscribe',
     clientFrontEndPub:process.env.REDIS_FE_URL +'_publish',
     clientFrontEnd:process.env.REDIS_FE_URL,
     clientBackEnd:process.env.REDIS_BE_URL ,
     clientBackendEndPub:process.env.REDIS_BE_URL +'_publish',
    },
    topic:{
      defaultbetfairCatlog:"defaultbetfairCalog"
    }
 },
 
};
