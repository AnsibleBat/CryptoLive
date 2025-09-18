// Core cryptocurrency data types
export interface CryptoData {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  market_cap: number;
  total_volume: number;
  image: string;
  last_updated: string;
}

// Chart data types
export interface CandleData {
  time: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartTimeframe {
  label: string;
  value: string;
  days: number;
  interval: string;
}

// API response types
export interface CoinGeckoMarketResponse extends CryptoData {}

export interface CoinGeckoHistoricalResponse {
  prices: [number, number][];
  market_caps: [number, number][];
  total_volumes: [number, number][];
}

// Application state types
export interface AppState {
  cryptoData: CryptoData[];
  loading: boolean;
  error: string | null;
  lastUpdate: Date | null;
  selectedTimeframe: ChartTimeframe;
  expandedCharts: Record<string, boolean>;
  notifications: Notification[];
  portfolio: PortfolioItem[];
  preferences: UserPreferences;
}

// Portfolio types
export interface PortfolioItem {
  id: string;
  coinId: string;
  amount: number;
  purchasePrice: number;
  purchaseDate: Date;
  notes?: string;
}

export interface PortfolioSummary {
  totalValue: number;
  totalCost: number;
  totalProfitLoss: number;
  totalProfitLossPercentage: number;
}

// Notification types
export interface Notification {
  id: string;
  type: 'price_alert' | 'portfolio_update' | 'system' | 'error';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  coinId?: string;
  targetPrice?: number;
}

export interface PriceAlert {
  id: string;
  coinId: string;
  targetPrice: number;
  condition: 'above' | 'below';
  enabled: boolean;
  createdAt: Date;
  triggeredAt?: Date;
}

// User preferences
export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  currency: 'usd' | 'eur' | 'btc';
  refreshInterval: number;
  enableNotifications: boolean;
  enableSounds: boolean;
  defaultTimeframe: string;
  favoriteCoins: string[];
}

// API configuration
export interface ApiConfig {
  baseUrl: string;
  timeout: number;
  retryAttempts: number;
  rateLimitMs: number;
}

// Error types
export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: Date;
  retryable: boolean;
}

export interface AppError extends Error {
  code: string;
  retryable: boolean;
  context?: any;
}

// Component prop types
export interface CryptoTrackerProps {
  initialCoins?: string[];
  autoRefresh?: boolean;
  showPortfolio?: boolean;
}

export interface CandleChartProps {
  coinId: string;
  coinName: string;
  coinSymbol: string;
  timeframe?: ChartTimeframe;
  height?: number;
}

export interface PriceAlertProps {
  coinId: string;
  currentPrice: number;
  onAlertSet: (alert: PriceAlert) => void;
}

// Utility types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';
export type SortDirection = 'asc' | 'desc';
export type SortField = keyof CryptoData;

export interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

// Environment configuration
export interface EnvConfig {
  apiUrl: string;
  appName: string;
  appVersion: string;
  refreshInterval: number;
  enableNotifications: boolean;
  enablePortfolio: boolean;
  enableAnalytics: boolean;
  devMode: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// Analytics types
export interface AnalyticsEvent {
  name: string;
  properties?: Record<string, any>;
  timestamp: Date;
  userId?: string;
}

// Cache types
export interface CacheItem<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

export type CacheKey = string;
export type CacheStore = Map<CacheKey, CacheItem<any>>;
