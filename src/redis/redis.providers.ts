import { Provider } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

export type RedisClient = Redis;

export const redisProviders: Provider[] = [
  {
    useFactory: (): RedisClient => {

      if (process.env.REDIS_USERNAME)
        return new Redis({
          host: process.env.REDIS_HOST,
          port: parseInt(process.env.REDIS_PORT),
          username: process.env.REDIS_USERNAME,
          password: 'YOUR_PASSWORD',
        })

      return new Redis({
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT),
        // password: 'YOUR_PASSWORD',
      })


    },
    provide: REDIS_CLIENT,
  },
];


