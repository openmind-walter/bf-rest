import { ApiProperty } from "@nestjs/swagger";

export class GetBetfairAuthDto {
  @ApiProperty() bf_id: string;
  @ApiProperty() token: string;
  @ApiProperty() appKey: string;
}
