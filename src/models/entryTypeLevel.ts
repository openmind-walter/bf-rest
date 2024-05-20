export enum EntryType {
    EVENT_TYPE = "Sport",
    GROUP = "Group",
    EVENT = "Event",
    MARKET = "Market"
  }
  
  export class EntryTypeLevel {
    static readonly EVENT_TYPE = { type: EntryType.EVENT_TYPE, level: 1 };
    static readonly GROUP = { type: EntryType.GROUP, level: 2 };
    static readonly EVENT = { type: EntryType.EVENT, level: 3 };
    static readonly MARKET = { type: EntryType.MARKET, level: 4 };
  
    private static readonly levels: { [key in EntryType]: number } = {
      [EntryType.EVENT_TYPE]: 1,
      [EntryType.GROUP]: 2,
      [EntryType.EVENT]: 3,
      [EntryType.MARKET]: 4
    };
  
    static getLevel(entryType: EntryType): number {
      return this.levels[entryType];
    }
  }
  