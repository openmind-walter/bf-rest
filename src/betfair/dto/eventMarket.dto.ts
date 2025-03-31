import { MarketCatalogue } from "src/models";


export class EventMarketDto {

    event: MarketEvent
    eventType: EventType
    markets: MarketCatalogue[]

    constructor(event, eventType, markets) {
        this.event = event;
        this.eventType = eventType;
        this.markets = markets;
    }

}



export class MarketEvent {
    id: string;
    name: string;
    competitionName?: string;
    countryCode: string
    timezone: string
    venue?: string
    openDate: string
}


class EventType {
    id: string
    name: string
}