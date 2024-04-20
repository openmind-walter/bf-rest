// response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export enum ApiMessage {
  SUCCESS = 'Success',
  ERROR = 'Error',
}

export class ApiResponseDto {
  @ApiProperty()
  message: ApiMessage;

  @ApiProperty()
  data: any;

  constructor(message: ApiMessage, data: any) {
    this.message = message;
    this.data = data;
  }
}
