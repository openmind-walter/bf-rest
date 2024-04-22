import { ApiProperty } from "@nestjs/swagger";

export class GetBetfairAuthDto {
  @ApiProperty()token: string;
  @ApiProperty()  appKey: string;
}
