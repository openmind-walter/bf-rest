#  Market Catalog Service

## Prerequisites

Before running this application, ensure you have the following installed:

- Node.js (>=12.x)
- npm (>=6.x)
- pnpm
- Kafka installed and running locally or accessible via a remote host
  ```bash
   docker compose up
   ```

## Installation

```bash
$ pnpm install
```

## Configuration

To configure the application, follow these steps:

1. **Modify `.env.example`**: Open the `.env.example' file in the project directory. This file contains placeholders for environment variables. Replace these placeholders with the actual values for your setup.

2. **Set up Environment Variables**: Here are the required environment variables that you need to set:

   ```.env
### Redis Configuration

- `REDIS_HOST`: The host address for the Redis server.
- `REDIS_PORT`: The port number for the Redis server.
- `REDIS_USERNAME`: (Optional) Username for accessing Redis, if applicable.
- `REDIS_PASSWORD`: (Optional) Password for accessing Redis, if applicable.

### Server Configuration

- `PORT`: The port number on which the server will run.

### Betfair API Configuration

- `BETFAIR_APPKEY`: The API key for accessing the Betfair API.
- `BETFAIR_USERNAME`: The username for your Betfair account.
- `BETFAIR_PASSWORD`: The password for your Betfair account.

## Installation

```bash
$ pnpm install
```

## Running the app

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Test

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```



