export class Group {
  id: number;
  status: string;
  group_name: string;
  enabled: boolean;
  created: Date;
  updated: Date;

  constructor(id: number, status: string, group_name: string, enabled: boolean, created: Date, updated: Date) {
      this.id = id;
      this.status = status;
      this.group_name = group_name;
      this.enabled = enabled;
      this.created = created;
      this.updated = updated;
  }
}
