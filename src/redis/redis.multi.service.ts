import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import configuration from 'src/configuration';

@Injectable()
export class RedisMultiService implements OnModuleDestroy {
  private clients: { [name: string]: Redis } = {};
  constructor() {
    this.initializeClient(configuration.redis.client.clientFrontEndSub, process.env.REDIS_FE_URL);
    this.initializeClient(configuration.redis.client.clientFrontEnd, process.env.REDIS_FE_URL);
    this.initializeClient(configuration.redis.client.clientFrontEndPub, process.env.REDIS_FE_URL);
    this.initializeClient(configuration.redis.client.clientBackEnd, process.env.REDIS_BE_URL);
    this.initializeClient(configuration.redis.client.clientBackendEndPub, process.env.REDIS_BE_URL);
    // Add more clients as needed
  }

  private initializeClient(clientName: string, url: string) {
    try {
      const client = new Redis(url);
      client.on('error', (err) => {
        this.shutdownServer(`Cache client ${clientName} URL:${url} encountered    message: ${err}`);
      });
      this.clients[clientName] = client;
    } catch (err) {
      this.shutdownServer(`Failed to initialize Cache client ${clientName} URL:${url}   message:  ${err}`);
    }
  }

  private shutdownServer(message?: string) {
    console.error(`Shutting down server due  error... ${message}`);
    process.exit(1); // Ensure graceful shutdown
  }


  async getFieldFromHashMap(client: string, hashKey: string, fieldKey: string) {
    const redis = this.getClient(client);
    if (redis) {
      const response = await redis.hget(hashKey, fieldKey);
      return (response !== null && response?.trim() !== "") ? JSON.parse(response)?.data : null

    }
  }

  async get(client: string, key: string): Promise<string> {
    const redis = this.getClient(client);
    if (redis)
      return await redis.get(key);
  }

  async set(client: string, key: string, seconds: number, value: string): Promise<string> {
    const redis = this.getClient(client);
    if (redis)
      return await redis.setex(key, seconds, value);
  }


  async del(client: string, key: string): Promise<number> {
    const redis = this.getClient(client);
    return await redis.del(key);
  }

  async publish(client: string, channel: string, message: string): Promise<void> {
    const redis = this.getClient(client);
    if (redis)
      await redis.publish(channel, message);
  }

  async subscribe(client: string, channel: string, handler: (message: string) => void): Promise<void> {
    const redis = this.getClient(client);
    if (redis) {
      await redis.subscribe(channel);
      redis.on('message', (subChannel, message) => {
        if (subChannel === channel) {
          handler(message);
        }
      });
    }
  }
  async getTTL(clientName: string, key: string): Promise<number | null> {
    const redis = this.getClient(clientName);
    if (!redis) return 0;
    return await redis.ttl(key);
  }
  async getKey(client: string, key: string) {
    const redis = this.getClient(client);
    if (redis) return await redis.keys(`${key}*`);
  }

  private getClient(clientName: string): Redis {
    return this.clients[clientName];
  }

  async onModuleDestroy() {
    for (const client of Object.values(this.clients)) {
      await client.quit();
    }
  }


  /**
   * Ensures cache is updated when necessary by checking the TTL (time to live) of a Redis key
   * and calling an external API (Betfair) if the TTL is below a certain threshold.
   *
   * @param {string} redisKey - The key used to store and retrieve data from Redis.
   * @param {() => Promise<any>} updateApi - A function that calls the Betfair API to fetch updated data.
   * @param {number} [ttlThreshold=30] - The TTL threshold (in seconds) below which the cache will be updated. Default is 30 seconds.
   * @param {number} [cacheTTL=360] - The new TTL (in seconds) for the Redis key when the cache is updated. Default is 360 seconds.
   *
   * @returns {Promise<void>} - No return value as the function is focused on updating the cache.
   */

  private mutexes: Map<string, Promise<void>> = new Map();

  async checkCacheUpdate(
    redisKey: string,
    updateApi: () => Promise<any>,
    ttlThreshold: number = 30,
    cacheTTL: number = 360
  ): Promise<void> {
    const redisClient = configuration.redis.client.clientFrontEnd;
    const existingMutex = this.mutexes.get(redisKey) || Promise.resolve();

    const newMutex = existingMutex
      .then(async () => {
        const ttl = await this.getTTL(redisClient, redisKey);

        if (ttl < ttlThreshold) {
          if (typeof updateApi === 'function') {
            const updatedData = await updateApi();
            await this.set(
              redisClient,
              redisKey,
              cacheTTL,
              JSON.stringify(updatedData)
            );
          } else {
            const passedValue = JSON.stringify(updateApi);
            console.error(
              `Invalid updateApi: Passed value is not a function. Value passed: ${passedValue}`,
              RedisMultiService.name
            );
          }
        }
      })
      .catch((error) => {
        const functionName = updateApi?.name || 'Unknown Function/Value';
        console.error(
          `Error fetching or updating cache in function "${functionName}": ${error}`,
          RedisMultiService.name
        );
      });

    this.mutexes.set(redisKey, newMutex);

    // Clean up the mutex after completion
    newMutex.finally(() => {
      if (this.mutexes.get(redisKey) === newMutex) {
        this.mutexes.delete(redisKey);
      }
    });

    await newMutex;
  }


}
