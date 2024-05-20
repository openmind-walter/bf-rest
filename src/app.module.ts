import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { BetfairModule } from './betfair/betfair.module';
import { GroupController } from './betfair/group.controller';
import { SportController } from './betfair/sport.controller';



@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), BetfairModule],
  controllers: [
    SportController,
    GroupController, AppController]
})
export class AppModule { }
