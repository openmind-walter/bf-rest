export default {
  betfair: {
    exchangeUrl: 'https://api.betfair.com/exchange/betting/json-rpc/v1',
    navigationUrl:"https://api.betfair.com/exchange/betting/rest/v1/en/navigation/menu.json",
    localeSupported: ['en', 'da', 'de', 'it', 'pt', 'ru', 'es', 'sv'],
    defualtLocal:'en',
    bfResponseCachTime: 180,
    marketCatalogueTtl: 1800,
    marketActiveIdsTtl:432000,
    updateMarketCatalogueSeconds: 60,
    marketCatalogNumberMarketsPerRequest: 100,
    filterEventTypeIds: [
      '6423',
      '3988',
      '61420',
      '627555',
      '7511',
      '7522',
      '998918',
      '6',
      '136332',
      '4',  // Cricket
      '27388198',
      '11',
      '3503',
      '27454571',
      '6231',
      '2152880',
      '3',
      '4339',  // Greyhound Racing
      '468328',
      '7',  //horse
      '7524',
      // '26420387', art
      '8',
      '606611',
      '315220',
      '2378961',   // poltics
      '1477',
      '5',
      '6422',
      '1',  //Soccer
      '10',
      '2',   //Tennis
      '998917',
    ]

  },

  redis:{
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
 }
};
