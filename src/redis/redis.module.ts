import { Module } from '@nestjs/common';
import { redisProviders } from './redis.providers';
import { RedisService } from './redis.service';
import { RedisMultiService } from './redis.multi.service';

@Module({
  providers: [...redisProviders, RedisService ,RedisMultiService ],
  exports: [...redisProviders, RedisService,RedisMultiService ],
})
export class RedisModule {}
