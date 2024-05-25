export class NavMenu {
  id: string;
  name: string;
  type: string;
  parents: NavMenu[];
  aliases: Record<string, NavMenu[]>;
  constructor(id: string, name: string, type: string, parents: NavMenu[] = [], aliases: Record<string, NavMenu[]> = {}) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.parents = parents;
    this.aliases = aliases;
  }
}
