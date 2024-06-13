import { Inject, Injectable } from '@nestjs/common';
import { GetBetfairAuthDto } from 'src/betfair/dto/getBetfairAuth';
import configuration from 'src/configuration';
import { BfResponseCacheKey } from 'src/models';
import { REDIS_CLIENT } from './redis.constants';
import { RedisClient } from './redis.providers';

@Injectable()
export class RedisService {
  public constructor(
    @Inject(REDIS_CLIENT)
    private readonly redisClient: RedisClient,
  ) { }
  async get(key: string): Promise<string> {
    return await this.redisClient.get(key);
  }

  async setex(key: string, seconds: number, value: string): Promise<string> {
    return await this.redisClient.setex(key, seconds, value);
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.redisClient.publish(channel, message);
  }

  async setBfMarket(bfKey: BfResponseCacheKey, valueBf) {
    const { bfResponseCachTime } = configuration.betfair;
    const key = JSON.stringify(bfKey);
    const value = JSON.stringify(valueBf);
    return await this.redisClient.setex(key, bfResponseCachTime, value);
  }



  async setBfAuth(id: string, seconds: number, valueBf: GetBetfairAuthDto) {
    const value = JSON.stringify(valueBf);
    return await this.redisClient.setex(id, seconds, value);


  }

  async getBfAuth(key) {
    const value = await this.redisClient.get(key);
    return value ? JSON.parse(value) : null
  }




  async seteBetFairToken(bfKey: BfResponseCacheKey, valueBf) {
    const { bfResponseCachTime } = configuration.betfair;
    const key = JSON.stringify(bfKey);
    const value = JSON.stringify(valueBf);
    return await this.redisClient.setex(key, bfResponseCachTime, value);
  }


  async getBfMarket(bfKey: BfResponseCacheKey) {
    const key = JSON.stringify(bfKey);
    const value = await this.redisClient.get(key);
    return value ? JSON.parse(value) : null
  }

  async del(key: string): Promise<number> {
    return await this.redisClient.del(key);
  }

  async getByPattern(pattern): Promise<Record<string, any>> {
    const keys = await this.redisClient.keys(pattern);
    if (keys.length === 0) {
      return {};
    }
    const values = await this.redisClient.mget(keys);
    const result: Record<string, any> = {};
    keys.forEach((key, index) => {
      result[key] = values[index] ? JSON.parse(values[index]) : null;
    });
    return result;
  }





}
