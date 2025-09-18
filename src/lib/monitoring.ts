import { env, monitoring } from '@/config/env';
import { ApiError, AnalyticsEvent } from '@/types';

// Logger utility
class Logger {
  private logLevel: number;

  constructor() {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    this.logLevel = levels[env.logLevel] || 1;
  }

  debug(message: string, data?: any) {
    if (this.logLevel <= 0) {
      console.debug(`[DEBUG] ${message}`, data || '');
    }
  }

  info(message: string, data?: any) {
    if (this.logLevel <= 1) {
      console.info(`[INFO] ${message}`, data || '');
    }
  }

  warn(message: string, data?: any) {
    if (this.logLevel <= 2) {
      console.warn(`[WARN] ${message}`, data || '');
    }
  }

  error(message: string, error?: any) {
    if (this.logLevel <= 3) {
      console.error(`[ERROR] ${message}`, error || '');
    }
    
    // Send to error tracking service
    this.reportError(new Error(message), { context: error });
  }

  private reportError(error: Error, context?: any) {
    if (monitoring.sentryDsn && typeof window !== 'undefined') {
      // In a real app, you would initialize Sentry here
      // Sentry.captureException(error, { extra: context });
    }
  }
}

export const logger = new Logger();

// Performance monitoring
class PerformanceMonitor {
  private metrics: Map<string, number> = new Map();

  startTiming(key: string) {
    this.metrics.set(key, performance.now());
  }

  endTiming(key: string): number {
    const start = this.metrics.get(key);
    if (!start) return 0;
    
    const duration = performance.now() - start;
    this.metrics.delete(key);
    
    logger.debug(`Performance: ${key} took ${duration.toFixed(2)}ms`);
    return duration;
  }

  measureAsync<T>(key: string, fn: () => Promise<T>): Promise<T> {
    this.startTiming(key);
    return fn().finally(() => this.endTiming(key));
  }
}

export const performance = new PerformanceMonitor();

// Analytics
class Analytics {
  private events: AnalyticsEvent[] = [];

  track(name: string, properties?: Record<string, any>) {
    const event: AnalyticsEvent = {
      name,
      properties,
      timestamp: new Date(),
      userId: this.getUserId(),
    };

    this.events.push(event);
    logger.debug('Analytics event', event);

    // In a real app, send to analytics service
    if (monitoring.analyticsId) {
      // gtag('event', name, properties);
    }
  }

  private getUserId(): string {
    let userId = localStorage.getItem('crypto-user-id');
    if (!userId) {
      userId = crypto.randomUUID();
      localStorage.setItem('crypto-user-id', userId);
    }
    return userId;
  }

  getEvents(): AnalyticsEvent[] {
    return [...this.events];
  }

  clearEvents() {
    this.events = [];
  }
}

export const analytics = new Analytics();

// Error boundary helper
export function handleError(error: Error | ApiError, context?: string) {
  const errorInfo = {
    message: error.message,
    stack: error.stack,
    context,
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    url: window.location.href,
  };

  logger.error(`${context || 'Application Error'}: ${error.message}`, errorInfo);
  
  // Track error in analytics
  analytics.track('error_occurred', {
    error_type: error.constructor.name,
    error_message: error.message,
    context,
  });

  return errorInfo;
}

// Health check
export async function performHealthCheck(): Promise<boolean> {
  try {
    // Check if API is accessible
    const response = await fetch(`${env.apiUrl}/ping`, { 
      method: 'HEAD',
      timeout: 5000 
    });
    
    const isHealthy = response.ok;
    
    analytics.track('health_check', {
      status: isHealthy ? 'healthy' : 'unhealthy',
      response_time: response.headers.get('response-time'),
    });

    return isHealthy;
  } catch (error) {
    logger.error('Health check failed', error);
    return false;
  }
}
