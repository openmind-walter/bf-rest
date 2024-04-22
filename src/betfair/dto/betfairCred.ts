import { ApiProperty } from "@nestjs/swagger";

export class BetfairCredDto {
  @ApiProperty() id: string;
  @ApiProperty() BETFAIR_APPKEY: string;
  @ApiProperty() BETFAIR_USERNAME: string;
  @ApiProperty() BETFAIR_PASSWORD: string;
  @ApiProperty() BETFAIR_Delayed_APPKEY?:string
}
