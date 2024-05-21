import { Group } from "src/models/group";

export class SportDto {
  id: number;
  sportName: string;
  enabled: boolean;
  groups: Set<Group>;
}
