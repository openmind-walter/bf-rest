export class Event {
  id: number;
  created: Date;
  updated: Date;
  lastModifiedBy?: string;
  eventName: string;
  eventStatus: EventStatus;

  constructor(
    id: number,
    created: Date,
    updated: Date,
    eventName: string,
    eventStatus: EventStatus,
    lastModifiedBy: string=''
  ) {
    this.id = id;
    this.created = created;
    this.updated = updated;
    this.lastModifiedBy = lastModifiedBy;
    this.eventName = eventName;
    this.eventStatus = eventStatus;
  }
}



export enum EventStatus {
  OPEN = 'OPEN',
  SUSPENDED = ' SUSPENDED ',
  CLOSED = 'CLOSED',
  VOIDED='VOIDED',
  INACTIVE='INACTIVE'

}

export namespace EventStatus {
  export const ACTIVE: Set<EventStatus> = new Set([EventStatus.OPEN, EventStatus.SUSPENDED]);

  export function fromCode(code: string): EventStatus {
    switch (code) {
      case EventStatus.OPEN:
        return EventStatus.OPEN;
      case EventStatus.SUSPENDED:
        return EventStatus.SUSPENDED;
      case EventStatus.CLOSED:
        return EventStatus.CLOSED;
      default:
        throw new Error(`Unknown EventStatus code: ${code}`);
    }
  }
}
