import { ApiProperty } from "@nestjs/swagger";

export class BetfairCredDto {
  @ApiProperty()
  ACCOUNT_TYPE: string;

  @ApiProperty()
  APP_KEY: string;

  @ApiProperty()
  COUNTRY: string;

  @ApiProperty()
  CREATED_ON: Date;

  @ApiProperty()
  CURRENCY: string;

  @ApiProperty()
  ID: number;

  @ApiProperty()
  IS_ACTIVE: boolean;

  @ApiProperty()
  IS_SELF_FUNDED: boolean;

  @ApiProperty()
  LANG: string;

  @ApiProperty()
  PASSWORD: string;

  @ApiProperty()
  USERNAME: string;
  @ApiProperty()
  CURRENCY_CODE: string;
}
