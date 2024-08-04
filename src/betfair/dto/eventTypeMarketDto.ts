export class EventTypeMarketDto<K, V> {
  private store
  
    constructor() {
      this.store = {};
    }
  
    add(key: K, value: V): void {
      this.store[key] = value;
    }

    getAll() {
      return { ...this.store };
    }
  
  }