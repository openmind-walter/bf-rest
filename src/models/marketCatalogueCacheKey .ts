export class MarketCatalogueCacheKey {
  maxResults: Number
  local: string;
  eventTypeId?: string
  marketStartTime?:Date

  constructor(maxResults: Number, local: string, eventTypeId?: string,marketStartTime?:Date) {
  this.eventTypeId=eventTypeId;
  this.local=local;
  this.maxResults=maxResults;
  this.marketStartTime=marketStartTime
  }

  getkey() {
    return JSON.stringify(this.eventTypeId+this.local+this.maxResults+ this.marketStartTime);
  }
}
