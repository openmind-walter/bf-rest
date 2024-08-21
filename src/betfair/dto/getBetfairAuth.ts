import { ApiProperty } from "@nestjs/swagger";

export class GetBetfairAuthDto {
  @ApiProperty() bf_username: string;
  @ApiProperty() token: string;
  @ApiProperty() app_key: string;
  @ApiProperty()  src_currency?:string
  @ApiProperty()  dist_currency?:string
  @ApiProperty()  expires_on?:Date
}
