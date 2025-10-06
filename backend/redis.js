const Redis = require('ioredis');

let redis;
function getRedis() {
  if (!redis) {
    const url = process.env.REDIS_URL;
    if (!url) throw new Error('REDIS_URL not set');
    redis = new Redis(url, { lazyConnect: false });
  }
  return redis;
}

module.exports = { getRedis };


