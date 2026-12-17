const { Eureka } = require('eureka-js-client');

let eurekaClient = null;

/**
 * Registers this Node.js/Express microservice with the Spring Boot Eureka Discovery Server
 * so api-gateway and other services can locate "order-service" dynamically.
 *
 * @param {number} port HTTP port where order-service is listening (8084)
 * @returns {Eureka} initialized Eureka client instance
 */
function startEurekaClient(port) {
  const eurekaHost = process.env.EUREKA_HOST || 'localhost';
  const eurekaPort = Number(process.env.EUREKA_PORT || 8761);

  eurekaClient = new Eureka({
    instance: {
      app: 'order-service',
      instanceId: `order-service:${port}`,
      hostName: 'localhost',
      ipAddr: '127.0.0.1',
      statusPageUrl: `http://localhost:${port}/health`,
      healthCheckUrl: `http://localhost:${port}/health`,
      port: {
        $: Number(port),
        '@enabled': 'true',
      },
      vipAddress: 'order-service',
      dataCenterInfo: {
        '@class': 'com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo',
        name: 'MyOwn',
      },
    },
    eureka: {
      host: eurekaHost,
      port: eurekaPort,
      servicePath: '/eureka/apps/',
      maxRetries: 5,
      requestRetryDelay: 3000,
    },
  });

  eurekaClient.start((error) => {
    if (error) {
      console.warn('[order-service] Eureka registration warning:', error.message);
    } else {
      console.log('[order-service] Registered with Eureka Discovery Server');
    }
  });

  return eurekaClient;
}

/**
 * Resolves a peer microservice's base URL from Eureka's local registry cache,
 * falling back to the configured localhost URL if Eureka has not synced yet.
 *
 * @param {string} appName Eureka application ID (e.g., "INVENTORY-SERVICE")
 * @param {string} fallbackUrl fallback base URL (e.g., "http://localhost:8083")
 * @returns {string} resolved HTTP base URL
 */
function getServiceUrl(appName, fallbackUrl) {
  try {
    if (eurekaClient) {
      const instances = eurekaClient.getInstancesByAppId(appName.toUpperCase());
      if (instances && instances.length > 0) {
        // Prefer an instance marked UP by Eureka health checks
        const upInstance = instances.find((inst) => inst.status === 'UP') || instances[0];
        const host = upInstance.ipAddr || upInstance.hostName || 'localhost';
        const port = upInstance.port?.$ || upInstance.port;
        if (host && port) {
          return `http://${host}:${port}`;
        }
      }
    }
  } catch (err) {
    console.warn(`[order-service] Eureka lookup fallback for ${appName}:`, err.message);
  }
  return fallbackUrl;
}

module.exports = {
  startEurekaClient,
  getServiceUrl,
};
