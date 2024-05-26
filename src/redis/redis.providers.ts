import { Provider } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

export type RedisClient = Redis;

export const redisProviders: Provider[] = [
  {
    useFactory: (): RedisClient => {

      if (process.env.REDIS_BE_USERNAME)
        return new Redis({
          host: process.env.REDIS_BE_URL,
          port: parseInt(process.env.REDIS_BE_URLPORT),
          username: process.env.REDIS_BE_USERNAME,
          password: 'YOUR_PASSWORD',
        })

      return new Redis({
        host: process.env.REDIS_BE_URL,
        port: parseInt(process.env.REDIS_BE_PORT),
        // password: 'YOUR_PASSWORD',
      })


    },
    provide: REDIS_CLIENT,
  },
];


