import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchHistoricalData } from '@/lib/api';
import { CandleData, ChartTimeframe, ApiError } from '@/types';
import { useCryptoStore } from '@/store';

export const useChart = (coinId: string) => {
  const [chartData, setChartData] = useState<CandleData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { selectedTimeframe, addNotification } = useCryptoStore();

  const processCandleData = useCallback((prices: [number, number][], volumes: [number, number][]) => {
    const hourlyData: { [key: string]: CandleData } = {};

    prices.forEach(([timestamp, price], index) => {
      const date = new Date(timestamp);
      const hourKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}`;

      if (!hourlyData[hourKey]) {
        hourlyData[hourKey] = {
          time: date.toISOString(),
          timestamp,
          open: price,
          high: price,
          low: price,
          close: price,
          volume: volumes[index]?.[1] || 0,
        };
      } else {
        hourlyData[hourKey].high = Math.max(hourlyData[hourKey].high, price);
        hourlyData[hourKey].low = Math.min(hourlyData[hourKey].low, price);
        hourlyData[hourKey].close = price;
        hourlyData[hourKey].volume += volumes[index]?.[1] || 0;
      }
    });

    return Object.values(hourlyData).sort((a, b) => a.timestamp - b.timestamp);
  }, []);

  const fetchChartData = useCallback(async (timeframe: ChartTimeframe) => {
    try {
      setLoading(true);
      setError(null);

      const data = await fetchHistoricalData(coinId, timeframe.days, timeframe.interval);
      const processedData = processCandleData(data.prices, data.total_volumes);
      
      setChartData(processedData);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message);
      
      addNotification({
        type: 'error',
        title: 'Chart Data Error',
        message: `Failed to load chart data for ${coinId}: ${apiError.message}`,
        read: false,
        coinId,
      });
    } finally {
      setLoading(false);
    }
  }, [coinId, processCandleData, addNotification]);

  useEffect(() => {
    if (coinId && selectedTimeframe) {
      fetchChartData(selectedTimeframe);
    }
  }, [coinId, selectedTimeframe, fetchChartData]);

  const chartStats = useMemo(() => {
    if (chartData.length === 0) return null;

    const prices = chartData.map(d => d.close);
    const volumes = chartData.map(d => d.volume);

    return {
      high: Math.max(...prices),
      low: Math.min(...prices),
      avgVolume: volumes.reduce((a, b) => a + b, 0) / volumes.length,
      priceChange: chartData[chartData.length - 1]?.close - chartData[0]?.close,
      priceChangePercent: ((chartData[chartData.length - 1]?.close - chartData[0]?.close) / chartData[0]?.close) * 100,
    };
  }, [chartData]);

  return {
    chartData,
    loading,
    error,
    chartStats,
    refreshChart: () => fetchChartData(selectedTimeframe),
  };
};
