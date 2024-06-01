import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Client } from 'pg';
import { SportService } from './sport.service';
import { formatToCustomDateString } from 'src/utlities';

@Injectable()
export class PostgresService implements OnModuleInit, OnModuleDestroy {
  constructor(private sportService: SportService) { }
  private client: Client;
  async onModuleInit() {
    this.client = new Client({
      connectionString: process.env.DATABASE_URL
    });

    await this.client.connect();
    console.log('Connected to PostgreSQL');

    this.client.on('notification', async (msg) => {
       const updateMsg=JSON.parse(msg?.payload)
      if (updateMsg?.table == "sport") {
        // payload: '{"table" : "sport", "action" : "INSERT", "id" : 39}',
        const sportIds = await this.sportService.updateCachedSports();
        if (sportIds)
          console.log(formatToCustomDateString(new Date()),'active sports updated');
      }
    });
    await this.client.query('LISTEN watchers');
  }



  async onModuleDestroy() {
    await this.client.end();
    console.log('Disconnected from PostgreSQL');
  }
}
