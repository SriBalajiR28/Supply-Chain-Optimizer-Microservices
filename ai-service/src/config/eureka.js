const { Eureka } = require('eureka-js-client');

let eurekaClient = null;

/**
 * Registers ai-service with Netflix Eureka (port 8761) so api-gateway can route /api/ai/**
 * to this service and ai-service can discover inventory-service and order-service.
 *
 * @param {number} port HTTP port where ai-service runs (8085)
 */
function startEurekaClient(port) {
  const eurekaHost = process.env.EUREKA_HOST || 'localhost';
  const eurekaPort = Number(process.env.EUREKA_PORT || 8761);

  eurekaClient = new Eureka({
    instance: {
      app: 'ai-service',
      instanceId: `ai-service:${port}`,
      hostName: 'localhost',
      ipAddr: '127.0.0.1',
      statusPageUrl: `http://localhost:${port}/health`,
      healthCheckUrl: `http://localhost:${port}/health`,
      port: {
        $: Number(port),
        '@enabled': 'true',
      },
      vipAddress: 'ai-service',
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
      console.warn('[ai-service] Eureka registration warning:', error.message);
    } else {
      console.log('[ai-service] Registered with Eureka Discovery Server');
    }
  });

  return eurekaClient;
}

/**
 * Looks up a healthy service instance URL from Eureka, falling back to the localhost URL.
 */
function getServiceUrl(appName, fallbackUrl) {
  try {
    if (eurekaClient) {
      const instances = eurekaClient.getInstancesByAppId(appName.toUpperCase());
      if (instances && instances.length > 0) {
        const upInstance = instances.find((inst) => inst.status === 'UP') || instances[0];
        const host = upInstance.ipAddr || upInstance.hostName || 'localhost';
        const port = upInstance.port?.$ || upInstance.port;
        if (host && port) {
          return `http://${host}:${port}`;
        }
      }
    }
  } catch (err) {
    console.warn(`[ai-service] Eureka lookup fallback for ${appName}:`, err.message);
  }
  return fallbackUrl;
}

module.exports = {
  startEurekaClient,
  getServiceUrl,
};
