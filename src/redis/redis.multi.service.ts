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

  // Use WeakMap to allow garbage collection of promises that are no longer referenced
  private mutexes: Map<string, Promise<void>> = new Map();
  // Track mutex creation time to prevent stale mutexes
  private mutexTimestamps: Map<string, number> = new Map();
  // Maximum mutex lifetime in milliseconds (5 minutes)
  private readonly MAX_MUTEX_LIFETIME = 5 * 60 * 1000;

  async checkCacheUpdate(
    redisKey: string,
    updateApi: () => Promise<any>,
    ttlThreshold: number = 30,
    cacheTTL: number = 360
  ): Promise<void> {
    const redisClient = configuration.redis.client.clientFrontEnd;
    
    // Clean up stale mutexes to prevent memory leaks
    this.cleanupStaleMutexes();
    
    // Get existing mutex or create a resolved promise
    const existingMutex = this.mutexes.get(redisKey) || Promise.resolve();

    const newMutex = existingMutex
      .then(async () => {
        const ttl = await this.getTTL(redisClient, redisKey);

        if (ttl < ttlThreshold) {
          if (typeof updateApi === 'function') {
            try {
              const updatedData = await updateApi();
              if (updatedData) {
                await this.set(
                  redisClient,
                  redisKey,
                  cacheTTL,
                  JSON.stringify(updatedData)
                );
              }
            } catch (error) {
              console.error(
                `Error updating cache for key ${redisKey}: ${error}`,
                RedisMultiService.name
              );
            }
          } else {
            console.error(
              `Invalid updateApi: Not a function. Type: ${typeof updateApi}`,
              RedisMultiService.name
            );
          }
        }
      })
      .catch((error) => {
        const functionName = updateApi?.name || 'Unknown Function/Value';
        console.error(
          `Error in checkCacheUpdate for "${functionName}": ${error}`,
          RedisMultiService.name
        );
      });

    // Store the mutex and its creation timestamp
    this.mutexes.set(redisKey, newMutex);
    this.mutexTimestamps.set(redisKey, Date.now());

    // Clean up the mutex after completion
    newMutex.finally(() => {
      if (this.mutexes.get(redisKey) === newMutex) {
        this.mutexes.delete(redisKey);
        this.mutexTimestamps.delete(redisKey);
      }
    });

    await newMutex;
  }

    pipeline(clientName: string) {
    const client = this.getClient(clientName);
    if (!client) throw new Error(`Cache client ${clientName} not found`);
    return client.pipeline();
  }


  async mGet(client: string, keys: string[]): Promise<string[] | null> {
    const redis = this.getClient(client);
    if (redis)
      return await redis.mget(...keys);
  }
  
  /**
   * Cleans up mutexes that have been active for too long
   * This prevents memory leaks from promises that never resolve or reject
   */
  private cleanupStaleMutexes(): void {
    const now = Date.now();
    for (const [key, timestamp] of this.mutexTimestamps.entries()) {
      if (now - timestamp > this.MAX_MUTEX_LIFETIME) {
        this.mutexes.delete(key);
        this.mutexTimestamps.delete(key);
      }
    }
  }


  async hsetWithExpire(
    hash: string,
    field: string,
    value: any,
    ttlSeconds: number,
    clientName:string
  ) {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = JSON.stringify({ value, expiresAt });
    await this.getClient(clientName).hset(hash, field, payload);
  }









    async hmgetValid(hash: string, fields: string[], clientName = "default") {
    if (!fields.length) return [];

    const client = this.getClient(clientName);
    const results = await client.hmget(hash, ...fields);

    const now = Math.floor(Date.now() / 1000);
    const validValues: any[] = [];
    const expiredFields: string[] = [];

    results.forEach((raw, idx) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        if (parsed.expiresAt && parsed.expiresAt > now) {
          validValues.push(parsed.value);
        } else {
          expiredFields.push(fields[idx]);
        }
      } catch {}
    });

    // bulk delete expired fields
    if (expiredFields.length) {
      await client.hdel(hash, ...expiredFields);
    }

    return validValues;
  }

  /**
   * Get a hash field, checking expiry
   */
  async hgetValid(hash: string, field: string, clientName = "default") {
    const raw = await this.getClient(clientName).hget(hash, field);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      const now = Math.floor(Date.now() / 1000);

      if (parsed.expiresAt && parsed.expiresAt > now) {
        return parsed.value;
      } else {
        // expired → clean up
        await this.getClient(clientName).hdel(hash, field);
        return null;
      }
    } catch (e) {
      console.error("Invalid JSON in hash:", e);
      return null;
    }
  }


}
