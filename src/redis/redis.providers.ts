import { Provider } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

export type RedisClient = Redis;

export const redisProviders: Provider[] = [
  {
    useFactory: (): RedisClient => {
      return new Redis({
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT),
        // username: process.env.REDIS_USERNAME,
        // password: process.env.REDIS_PASSWORD,
      });
    },
    provide: REDIS_CLIENT,
  },
];
