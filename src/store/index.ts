import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AppState, CryptoData, Notification, PortfolioItem, UserPreferences, PriceAlert, ChartTimeframe } from '@/types';
import { env } from '@/config/env';

// Default preferences
const defaultPreferences: UserPreferences = {
  theme: 'dark',
  currency: 'usd',
  refreshInterval: env.refreshInterval,
  enableNotifications: true,
  enableSounds: false,
  defaultTimeframe: '24h',
  favoriteCoins: ['bitcoin', 'ethereum'],
};

// Default timeframes
const defaultTimeframes: ChartTimeframe[] = [
  { label: '1H', value: '1h', days: 1/24, interval: 'hourly' },
  { label: '24H', value: '24h', days: 1, interval: 'hourly' },
  { label: '7D', value: '7d', days: 7, interval: 'daily' },
  { label: '30D', value: '30d', days: 30, interval: 'daily' },
  { label: '90D', value: '90d', days: 90, interval: 'daily' },
  { label: '1Y', value: '1y', days: 365, interval: 'daily' },
];

interface CryptoStore extends AppState {
  // Actions
  setCryptoData: (data: CryptoData[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setLastUpdate: (date: Date | null) => void;
  toggleChart: (coinId: string) => void;
  setSelectedTimeframe: (timeframe: ChartTimeframe) => void;
  
  // Notifications
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;
  
  // Portfolio
  addPortfolioItem: (item: Omit<PortfolioItem, 'id'>) => void;
  updatePortfolioItem: (id: string, updates: Partial<PortfolioItem>) => void;
  removePortfolioItem: (id: string) => void;
  
  // Price Alerts
  priceAlerts: PriceAlert[];
  addPriceAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt'>) => void;
  removePriceAlert: (id: string) => void;
  togglePriceAlert: (id: string) => void;
  
  // Preferences
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  
  // Timeframes
  timeframes: ChartTimeframe[];
  
  // Utility actions
  reset: () => void;
}

export const useCryptoStore = create<CryptoStore>()(
  persist(
    (set, get) => ({
      // Initial state
      cryptoData: [],
      loading: false,
      error: null,
      lastUpdate: null,
      selectedTimeframe: defaultTimeframes[1], // 24H
      expandedCharts: {},
      notifications: [],
      portfolio: [],
      priceAlerts: [],
      preferences: defaultPreferences,
      timeframes: defaultTimeframes,

      // Actions
      setCryptoData: (data) => set({ cryptoData: data }),
      
      setLoading: (loading) => set({ loading }),
      
      setError: (error) => set({ error }),
      
      setLastUpdate: (date) => set({ lastUpdate: date }),
      
      toggleChart: (coinId) => set((state) => ({
        expandedCharts: {
          ...state.expandedCharts,
          [coinId]: !state.expandedCharts[coinId],
        },
      })),
      
      setSelectedTimeframe: (timeframe) => set({ selectedTimeframe: timeframe }),

      // Notifications
      addNotification: (notification) => set((state) => ({
        notifications: [
          {
            ...notification,
            id: crypto.randomUUID(),
            timestamp: new Date(),
            read: false,
          },
          ...state.notifications,
        ].slice(0, 50), // Keep only last 50 notifications
      })),
      
      markNotificationRead: (id) => set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n
        ),
      })),
      
      clearNotifications: () => set({ notifications: [] }),

      // Portfolio
      addPortfolioItem: (item) => set((state) => ({
        portfolio: [
          ...state.portfolio,
          {
            ...item,
            id: crypto.randomUUID(),
          },
        ],
      })),
      
      updatePortfolioItem: (id, updates) => set((state) => ({
        portfolio: state.portfolio.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      })),
      
      removePortfolioItem: (id) => set((state) => ({
        portfolio: state.portfolio.filter((item) => item.id !== id),
      })),

      // Price Alerts
      addPriceAlert: (alert) => set((state) => ({
        priceAlerts: [
          ...state.priceAlerts,
          {
            ...alert,
            id: crypto.randomUUID(),
            createdAt: new Date(),
          },
        ],
      })),
      
      removePriceAlert: (id) => set((state) => ({
        priceAlerts: state.priceAlerts.filter((alert) => alert.id !== id),
      })),
      
      togglePriceAlert: (id) => set((state) => ({
        priceAlerts: state.priceAlerts.map((alert) =>
          alert.id === id ? { ...alert, enabled: !alert.enabled } : alert
        ),
      })),

      // Preferences
      updatePreferences: (updates) => set((state) => ({
        preferences: { ...state.preferences, ...updates },
      })),

      // Utility
      reset: () => set({
        cryptoData: [],
        loading: false,
        error: null,
        lastUpdate: null,
        expandedCharts: {},
        notifications: [],
        selectedTimeframe: defaultTimeframes[1],
      }),
    }),
    {
      name: 'crypto-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        preferences: state.preferences,
        portfolio: state.portfolio,
        priceAlerts: state.priceAlerts,
        expandedCharts: state.expandedCharts,
        selectedTimeframe: state.selectedTimeframe,
      }),
    }
  )
);

// Selectors for computed values
export const usePortfolioSummary = () => {
  const { portfolio, cryptoData } = useCryptoStore();
  
  return portfolio.reduce(
    (summary, item) => {
      const crypto = cryptoData.find((c) => c.id === item.coinId);
      if (!crypto) return summary;

      const currentValue = item.amount * crypto.current_price;
      const cost = item.amount * item.purchasePrice;
      const profitLoss = currentValue - cost;

      return {
        totalValue: summary.totalValue + currentValue,
        totalCost: summary.totalCost + cost,
        totalProfitLoss: summary.totalProfitLoss + profitLoss,
        totalProfitLossPercentage: 0, // Will be calculated after
      };
    },
    { totalValue: 0, totalCost: 0, totalProfitLoss: 0, totalProfitLossPercentage: 0 }
  );
};

export const useUnreadNotifications = () => {
  const notifications = useCryptoStore((state) => state.notifications);
  return notifications.filter((n) => !n.read);
};
