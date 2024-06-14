export class MarketCatalogueCacheKey {
  maxResults: Number
  local: string;
  eventTypeId?: string

  constructor(maxResults: Number, local: string, eventTypeId?: string) {
  this.eventTypeId=eventTypeId;
  this.local=local;
  this.maxResults=maxResults;
  }

  getkey() {
    return JSON.stringify(this);
  }
}
