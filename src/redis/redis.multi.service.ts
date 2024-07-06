import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import configuration from 'src/configuration';

@Injectable()
export class RedisMultiService implements OnModuleDestroy {
  private clients: { [name: string]: Redis } = {};

  constructor() {
    this.clients[configuration.redis.client.clientFrontEndSub] = new Redis(process.env.REDIS_FE_URL);
    this.clients[configuration.redis.client.clientFrontEnd] = new Redis(process.env.REDIS_FE_URL);
    this.clients[configuration.redis.client.clientFrontEndPub] = new Redis(process.env.REDIS_FE_URL);
    this.clients[configuration.redis.client.clientBackEnd] = new Redis(process.env.REDIS_BE_URL);
    this.clients[configuration.redis.client.clientBackendEndPub] = new Redis(process.env.REDIS_BE_URL);
    // Add more clients as needed
  }

  async getFieldFromHashMap( client:string,hashKey: string, fieldKey: string) {
    const redis=  this.getClient(client);
    if(redis)
    {
    const response= await redis.hget(hashKey, fieldKey);
    return (response!== null && response?.trim() !== "" )?JSON.parse(response)?.data:null

  }
  }

  async get( client:string,key: string): Promise<string> {
    const redis=  this.getClient(client);
    if(redis)
    return await redis.get(key);
  }

  async set(client:string,key: string,seconds:number,value:string): Promise<string> {
    const redis=  this.getClient(client);
    if(redis)
    return await redis.setex(key, seconds, value);
  }


  async del(client:string,key: string): Promise<number> {
    const redis=  this.getClient(client);
    return await redis.del(key);
  }

  async publish(client:string,channel: string, message: string): Promise<void> {
    const redis=  this.getClient(client);
    if(redis)
    await redis.publish(channel, message);
  }
  
  async subscribe(client:string,channel: string, handler: (message: string) => void): Promise<void> {
    const redis=  this.getClient(client);
    if(redis)
   { 
     await redis.subscribe(channel);
    redis.on('message', (subChannel, message) => {
      if (subChannel === channel) {
        handler(message);
      }
    });
  }
  }

  private getClient(clientName: string): Redis {
    return this.clients[clientName];
  }

  async onModuleDestroy() {
    for (const client of Object.values(this.clients)) {
      await client.quit();
    }
  }
}
