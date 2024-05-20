
import { EntryType, EntryTypeLevel } from "./entryTypeLevel";
import { MarketBettingType } from "./marketBettingType";

export class MarketplaceNavEntry {
    id?: number;
    name?: string;
    marketType?: string;
    marketStartTime?: string;
    numberOfWinners?: number;
    type?: EntryType;
    raceName?: string;
    status?: string;
    marketBettingType?: MarketBettingType;
    children: MarketplaceNavEntry[] = [];

    constructor(init?: Partial<MarketplaceNavEntry>) {
      Object.assign(this, init);
    }

    addChild(entry: MarketplaceNavEntry): void {
      if (this.type && entry.type && EntryTypeLevel.getLevel(this.type) >= EntryTypeLevel.getLevel(entry.type)) {
        throw new Error('The entry is the same or higher navigation entry type');
      }
      this.children.push(entry);
    }

    getChildren(type: EntryType, id: number): MarketplaceNavEntry | null {
      for (const child of this.children) {
        if (child.id === id && child.type === type) {
          return child;
        }
      }
      return null;
    }
  }
