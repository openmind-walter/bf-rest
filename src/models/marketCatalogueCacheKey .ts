export class MarketCatalogueCacheKey {
  maxResults: Number
  local: string;
  marketStartTime?:Date

  constructor(maxResults: Number, local: string, marketStartTime?:Date) {

  this.local=local;
  this.maxResults=maxResults;
  this.marketStartTime=marketStartTime
  }

  getkey() {
    return JSON.stringify(this.local+this.maxResults+ this.marketStartTime);
  }
}
