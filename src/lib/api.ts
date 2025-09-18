import { CryptoData, CoinGeckoHistoricalResponse, CacheItem } from '@/types';
import { apiConfig } from '@/config/env';

// Cache implementation
class ApiCache {
  private cache = new Map<string, CacheItem<any>>();
  private readonly defaultTTL = 30000; // 30 seconds

  set<T>(key: string, data: T, ttl = this.defaultTTL): void {
    const expiresAt = Date.now() + ttl;
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      expiresAt,
    });
  }

  get<T>(key: string): T | null {
    const item = this.cache.get(key);
    if (!item || Date.now() > item.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return item.data;
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

const cache = new ApiCache();

// Rate limiting
class RateLimiter {
  private lastRequest = 0;

  async wait(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequest;
    
    if (timeSinceLastRequest < apiConfig.rateLimitMs) {
      const waitTime = apiConfig.rateLimitMs - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequest = Date.now();
  }
}

const rateLimiter = new RateLimiter();

// Enhanced fetch with retry logic and error handling
async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = apiConfig.retryAttempts
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), apiConfig.timeout);

  try {
    await rateLimiter.wait();

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new ApiError(
        `HTTP_${response.status}`,
        `API request failed: ${response.statusText}`,
        { status: response.status, url },
        new Date(),
        response.status >= 500 || response.status === 429
      );
    }

    return response;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof ApiError) {
      throw error;
    }

    const isRetryable = retries > 0 && (
      error.name === 'AbortError' ||
      error.name === 'TypeError' ||
      error.message.includes('network')
    );

    if (isRetryable) {
      const delay = Math.pow(2, apiConfig.retryAttempts - retries) * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(url, options, retries - 1);
    }

    throw new ApiError(
      'NETWORK_ERROR',
      error.message || 'Network request failed',
      { originalError: error, url },
      new Date(),
      false
    );
  }
}

// API functions
export async function fetchCryptoData(coinIds: string[] = ['bitcoin', 'ethereum']): Promise<CryptoData[]> {
  const cacheKey = `crypto-data-${coinIds.join(',')}`;
  const cached = cache.get<CryptoData[]>(cacheKey);
  
  if (cached) {
    return cached;
  }

  try {
    const url = `${apiConfig.baseUrl}/coins/markets?vs_currency=usd&ids=${coinIds.join(',')}&order=market_cap_desc&per_page=${coinIds.length}&page=1&sparkline=false&price_change_percentage=24h`;
    
    const response = await fetchWithRetry(url);
    const data: CryptoData[] = await response.json();
    
    // Validate data structure
    if (!Array.isArray(data)) {
      throw new ApiError(
        'INVALID_RESPONSE',
        'Invalid response format from API',
        { data },
        new Date(),
        false
      );
    }

    cache.set(cacheKey, data, 30000); // Cache for 30 seconds
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    
    throw new ApiError(
      'FETCH_ERROR',
      'Failed to fetch cryptocurrency data',
      { error, coinIds },
      new Date(),
      true
    );
  }
}

export async function fetchHistoricalData(
  coinId: string,
  days = 1,
  interval = 'hourly'
): Promise<CoinGeckoHistoricalResponse> {
  const cacheKey = `historical-${coinId}-${days}-${interval}`;
  const cached = cache.get<CoinGeckoHistoricalResponse>(cacheKey);
  
  if (cached) {
    return cached;
  }

  try {
    const now = Math.floor(Date.now() / 1000);
    const from = now - (days * 24 * 60 * 60);
    
    const url = `${apiConfig.baseUrl}/coins/${coinId}/market_chart/range?vs_currency=usd&from=${from}&to=${now}`;
    
    const response = await fetchWithRetry(url);
    const data: CoinGeckoHistoricalResponse = await response.json();
    
    // Validate data structure
    if (!data.prices || !Array.isArray(data.prices)) {
      throw new ApiError(
        'INVALID_RESPONSE',
        'Invalid historical data format from API',
        { data },
        new Date(),
        false
      );
    }

    const cacheTTL = days <= 1 ? 300000 : 3600000; // 5 min for 1 day, 1 hour for longer
    cache.set(cacheKey, data, cacheTTL);
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    
    throw new ApiError(
      'FETCH_ERROR',
      'Failed to fetch historical data',
      { error, coinId, days },
      new Date(),
      true
    );
  }
}

// Health check function
export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetchWithRetry(`${apiConfig.baseUrl}/ping`, {}, 1);
    return response.ok;
  } catch {
    return false;
  }
}

// Clear cache function
export function clearApiCache(): void {
  cache.clear();
}

// Get cache stats
export function getCacheStats() {
  return {
    size: cache.size(),
    rateLimitMs: apiConfig.rateLimitMs,
    timeout: apiConfig.timeout,
    retryAttempts: apiConfig.retryAttempts,
  };
}

// Custom ApiError class
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public details: any,
    public timestamp: Date,
    public retryable: boolean
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
