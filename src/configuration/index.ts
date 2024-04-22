export default {
  betfair: {
    exchangeUrl: 'https://api.betfair.com/exchange/betting/json-rpc/v1',
    localeSupported: ['en', 'da', 'de', 'it', 'pt', 'ru', 'es', 'sv'],
    bfResponseCachTime: 180,
    marketCatalogueTtl: 1800,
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
      '4',
      '27388198',
      '11',
      '3503',
      '27454571',
      '6231',
      '2152880',
      '3',
      '4339',
      '468328',
      '7',
      '7524',
      // '26420387', art
      '8',
      '606611',
      '315220',
      // '2378961',   // poltics
      '1477',
      '5',
      '6422',
      '1',
      '10',
      '2',
      '998917',
    ],
    auth: {
      bf_id_1: {
        BETFAIR_APPKEY: 'tXHRtAnahkXCLgB2',
        BETFAIR_USERNAME: 'BFGBP1002',
        BETFAIR_PASSWORD: 'Grey74@fire#'
      }
    }
  },
};
