export default {
  redis: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT),
    username: process.env.REDIS_USERNAME,
    password: process.env.REDIS_PASSWORD,
  },
  betfair: {
    exchangeUrl: 'https://api.betfair.com/exchange/betting/json-rpc/v1',
    localeSupported: ['en', 'da', 'de', 'it', 'pt', 'ru', 'es', 'sv'],
    bfResponseCachTime: 180,
    marketCatalogueTtl: 1800,
    updateMarketCatalogueSeconds: 60,
    marketCatalogNumberMarketsPerRequest: 100

  }
}
