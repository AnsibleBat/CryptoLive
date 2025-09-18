import { EnvConfig } from '@/types';

// Environment configuration with validation
export const getEnvConfig = (): EnvConfig => {
  const config: EnvConfig = {
    apiUrl: import.meta.env.VITE_COINGECKO_API_URL || 'https://api.coingecko.com/api/v3',
    appName: import.meta.env.VITE_APP_NAME || 'CryptoLive',
    appVersion: import.meta.env.VITE_APP_VERSION || '1.0.0',
    refreshInterval: Number(import.meta.env.VITE_REFRESH_INTERVAL_MS) || 30000,
    enableNotifications: import.meta.env.VITE_ENABLE_NOTIFICATIONS === 'true',
    enablePortfolio: import.meta.env.VITE_ENABLE_PORTFOLIO === 'true',
    enableAnalytics: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
    devMode: import.meta.env.VITE_DEV_MODE === 'true',
    logLevel: (import.meta.env.VITE_LOG_LEVEL as any) || 'info',
  };

  // Validate critical configuration
  if (!config.apiUrl) {
    throw new Error('VITE_COINGECKO_API_URL is required');
  }

  if (config.refreshInterval < 5000) {
    console.warn('Refresh interval too low, setting to minimum 5 seconds');
    config.refreshInterval = 5000;
  }

  return config;
};

export const env = getEnvConfig();

// API configuration
export const apiConfig = {
  baseUrl: env.apiUrl,
  timeout: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 10000,
  retryAttempts: Number(import.meta.env.VITE_API_RETRY_ATTEMPTS) || 3,
  rateLimitMs: Number(import.meta.env.VITE_API_RATE_LIMIT_MS) || 1000,
};

// Chart configuration
export const chartConfig = {
  dataPoints: Number(import.meta.env.VITE_CHART_DATA_POINTS) || 24,
  defaultTimeframe: '24h',
  colors: {
    bitcoin: '#f7931a',
    ethereum: '#627eea',
    positive: '#10b981',
    negative: '#ef4444',
  },
};

// Feature flags
export const features = {
  notifications: env.enableNotifications,
  portfolio: env.enablePortfolio,
  analytics: env.enableAnalytics,
  offlineMode: import.meta.env.VITE_ENABLE_OFFLINE_MODE === 'true',
};

// Monitoring configuration
export const monitoring = {
  sentryDsn: import.meta.env.VITE_SENTRY_DSN,
  analyticsId: import.meta.env.VITE_ANALYTICS_ID,
};

export default env;
