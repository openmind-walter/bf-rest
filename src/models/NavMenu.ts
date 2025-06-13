export class NavMenu {
  id: string;
  name: string;
  type: NavMenuType;
  countryCode?: string
  numberOfWinners?: number;
  marketType?: string;
  marketStartTime?: string;
  metaGroup?: string
  multiWinner?: boolean
  aliases: Record<string, NavMenu[]>;
  parents: NavMenu[];
  startTime?: string;
  constructor(id: string, name: string, type: NavMenuType, parents: NavMenu[] = [], aliases: Record<string, NavMenu[]> = {}, numberOfWinners?: string, countryCode?: string, metaGroup?: string, startTime?: string) {

    this.id = id;
    this.name = name;
    this.type = type;
    if (startTime)
      this.startTime = startTime
    if (metaGroup)
      this.metaGroup = metaGroup
    if (countryCode)
      this.countryCode = countryCode
    if (numberOfWinners) {
      this.numberOfWinners = numberOfWinners == "" ? 0 : Number(numberOfWinners);
      this.multiWinner = this.numberOfWinners > 1;
    }
    this.parents = parents;
    if (type != NavMenuType.MARKET)
      this.aliases = aliases;


  }

}



export enum NavMenuType {
  ROOT = 'ROOT',
  EVENT_TYPE = 'EVENT_TYPE',
  GROUP = 'GROUP',
  EVENT = 'EVENT',
  RACE = 'RACE',
  MARKET = 'MARKET'
}
