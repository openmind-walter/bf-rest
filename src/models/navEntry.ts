import { MarketplaceNavEntry } from "./marketplaceNavEntry";


export class NavEntry {
  id: string;
  name: string;
  type: NavEntryType;
  marketType: string;
  marketStartTime: Date;
  numberOfWinners: number;
  countryCode: string;
  venue: string;
  startTime: Date;

  parent: NavEntry | null;
  children: NavEntry[];
  aliases: Map<NavMetaGroup, NavEntry>;
  showStartTime: boolean;
  multiWinner: boolean;
  metaGroup: NavMetaGroup;

  constructor();
  constructor(id?: string, type?: NavEntryType);
  constructor(id?: string, name?: string, type?: NavEntryType);
  constructor(clone?: MarketplaceNavEntry)
  constructor(idOrClone?: string | MarketplaceNavEntry, name?: string, type?: NavEntryType) {
    if (idOrClone instanceof NavEntry) {
      const clone = idOrClone;
      this.id = clone.id;
      this.name = clone.name;
      this.type = clone.type;
      this.marketType = clone.marketType;
      this.marketStartTime = clone.marketStartTime;
      this.numberOfWinners = clone.numberOfWinners;
      this.countryCode = clone.countryCode;
      this.venue = clone.venue;
      this.startTime = clone.startTime;
      this.parent = clone.parent;
      this.children = clone.children;
      this.aliases = clone.aliases;
      this.showStartTime = clone.showStartTime;
      this.multiWinner = clone.multiWinner;
      this.metaGroup = clone.metaGroup;
    } else {
      this.id = idOrClone?.toString() || '';
      this.name = name || '';
      this.type = type || null;
      this.marketType = '';
      this.marketStartTime = new Date();
      this.numberOfWinners = 0;
      this.countryCode = '';
      this.venue = '';
      this.startTime = new Date();

      this.parent = null;
      this.children = [];
      this.aliases = new Map<NavMetaGroup, NavEntry>();
      this.showStartTime = false;
      this.multiWinner = false;
      this.metaGroup = null;
    }
  }

  getId(): string {
    return this.id;
  }

  setId(id: string): void {
    this.id = id;
  }

  static getName(): string {
    return this.name;
  }

  setName(name: string): void {
    this.name = name;
  }

  getType(): NavEntryType {
    return this.type;
  }

  setType(type: NavEntryType): void {
    this.type = type;
  }

  getMarketType(): string {
    return this.marketType;
  }

  setMarketType(marketType: string): void {
    this.marketType = marketType;
  }

  getMarketStartTime(): Date {
    return this.marketStartTime;
  }

  setMarketStartTime(marketStartTime: Date): void {
    this.marketStartTime = marketStartTime;
  }

  getNumberOfWinners(): number {
    return this.numberOfWinners;
  }

  setNumberOfWinners(numberOfWinners: number): void {
    this.numberOfWinners = numberOfWinners;
  }

  getCountryCode(): string {
    return this.countryCode;
  }

  setCountryCode(countryCode: string): void {
    this.countryCode = countryCode;
  }

  getVenue(): string {
    return this.venue;
  }

  setVenue(venue: string): void {
    this.venue = venue;
  }

  getStartTime(): Date {
    return this.startTime;
  }

  setStartTime(startTime: Date): void {
    this.startTime = startTime;
  }

  getParent(): NavEntry | null {
    return this.parent;
  }

  setParent(parent: NavEntry): void {
    this.parent = parent;
  }

  getChildren(): NavEntry[] {
    return this.children;
  }

  setChildren(children: NavEntry[]): void {
    this.children = children;
  }

  getAliases(): Map<NavMetaGroup, NavEntry> {
    return this.aliases;
  }

  setAliases(aliases: Map<NavMetaGroup, NavEntry>): void {
    this.aliases = aliases;
  }

  isShowStartTime(): boolean {
    return this.showStartTime;
  }

  setShowStartTime(showStartTime: boolean): void {
    this.showStartTime = showStartTime;
  }

  isMultiWinner(): boolean {
    return this.multiWinner;
  }

  setMultiWinner(multiWinner: boolean): void {
    this.multiWinner = multiWinner;
  }

  getMetaGroup(): NavMetaGroup {
    return this.metaGroup;
  }

  setMetaGroup(metaGroup: NavMetaGroup): void {
    this.metaGroup = metaGroup;
  }

  getSportId(): number {
    let entry: NavEntry | null = this;
    while (entry != null && !entry.type.includes('SPORT')) {
      entry = entry.getParent();
    }
    return entry != null ? parseInt(entry.getId(), 10) : 0;
  }

  getGroupIds(): string[] {
    const groupIds: string[] = [];
    let entry: NavEntry | null = this;
    while (entry != null) {
      if (entry.type?.includes('GROUP')) {
        groupIds.push(entry.getId());
      }
      entry = entry.getParent();
    }
    return groupIds;
  }

  getEventIds(): string[] {
    const eventIds: string[] = [];
    let entry: NavEntry | null = this;
    while (entry != null) {
      if (entry.type?.includes('EVENT')) {
        eventIds.push(entry.getId());
      }
      entry = entry.getParent();
    }
    return eventIds;
  }

  getEventId(): string | null {
    let entry: NavEntry | null = this;
    while (entry != null && !entry.type?.includes('EVENT')) {
      entry = entry.getParent();
    }
    return entry != null ? entry.getId() : null;
  }

  getRaceId(): string | null {
    let entry: NavEntry | null = this;
    while (entry != null && !entry.type?.includes('RACE')) {
      entry = entry.getParent();
    }
    return entry != null ? entry.getId() : null;
  }

  getLevel(): number {
    let level = 0;
    let navEntry: NavEntry | null = this;
    while (navEntry != null) {
      ++level;
      navEntry = navEntry.getParent();
    }
    return level;
  }

  equals(other: any): boolean {
    if (this === other) {
      return true;
    }
    if (other == null || this.constructor.name !== other.constructor.name) {
      return false;
    }
    const navEntry = other as NavEntry;
    return (
      this.id === navEntry.id &&
      this.name === navEntry.name &&
      this.type === navEntry.type &&
      this.marketType === navEntry.marketType &&
      this.marketStartTime === navEntry.marketStartTime &&
      this.numberOfWinners === navEntry.numberOfWinners &&
      this.countryCode === navEntry.countryCode &&
      this.venue === navEntry.venue &&
      this.startTime === navEntry.startTime &&
      this.metaGroup === navEntry.metaGroup
    );
  }

  hashCode(): number {
    return Number(
      this.id +
      this.name +
      this.type +
      this.marketType +
      this.marketStartTime +
      this.countryCode +
      this.venue +
      this.startTime +
      this.metaGroup
    );
  }

}


enum NavMetaGroup {
  /** Fixtures nav meta group. */
  FIXTURES,
  /** Forecast nav meta group. */
  FORECAST,
  /** Rev forecast nav meta group. */
  REV_FORECAST,
  /** Race win dist nav meta group. */
  RACE_WIN_DIST,
  /** Match bet nav meta group. */
  MATCH_BET,
  /** Without fav nav meta group. */
  WITHOUT_FAV
}



export enum NavEntryType {
  ROOT = 'ROOT',
  EVENT_TYPE = 'EVENT_TYPE',
  GROUP = 'GROUP',
  EVENT = 'EVENT',
  RACE = 'RACE',
  MARKET = 'MARKET'
}


export function isSport(type: NavEntryType): boolean {
  return type === NavEntryType.EVENT_TYPE;
}

export function isGroup(type: NavEntryType): boolean {
  return type === NavEntryType.GROUP;
}

export function isEvent(type: NavEntryType): boolean {
  return type === NavEntryType.EVENT;
}

export function isRace(type: NavEntryType): boolean {
  return type === NavEntryType.RACE;
}

export function isMarket(type: NavEntryType): boolean {
  return type === NavEntryType.MARKET;
}



type NavEntryGetter<T> = (entry: NavEntry) => T;

export function getNavEntryProperty<T>(entry: NavEntry, targetType: NavEntryType, getter: NavEntryGetter<T>): T | null {
  let current: NavEntry | null = entry;
  while (current !== null && current.type !== targetType) {
    current = current.parent;
  }
  return current !== null ? getter(current) : null;
}


export function getNavEntryOfType(entry: NavEntry, targetType: NavEntryType): NavEntry | null {
  let current: NavEntry | null = entry;
  while (current !== null && current.type !== targetType) {
    current = current.parent;
  }
  return current;
}

export function extractParentEventName(marketEntry: NavEntry): string | null {
  let level = 0;
  while (marketEntry !== null) {
    if (marketEntry.getType() === NavEntryType.EVENT) {
      level++;
    }
    if (level === 2) {
      return marketEntry.name;
    }
    marketEntry = marketEntry.getParent();
  }
  return null;
}
