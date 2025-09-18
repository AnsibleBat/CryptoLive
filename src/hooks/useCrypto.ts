import { useEffect, useCallback, useRef } from 'react';
import { useCryptoStore } from '@/store';
import { fetchCryptoData } from '@/lib/api';
import { ApiError } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { env } from '@/config/env';

export const useCrypto = (coinIds: string[] = ['bitcoin', 'ethereum']) => {
  const {
    cryptoData,
    loading,
    error,
    lastUpdate,
    preferences,
    setCryptoData,
    setLoading,
    setError,
    setLastUpdate,
    addNotification,
  } = useCryptoStore();

  const { toast } = useToast();
  const intervalRef = useRef<NodeJS.Timeout>();
  const isInitialLoad = useRef(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await fetchCryptoData(coinIds);
      setCryptoData(data);
      setLastUpdate(new Date());

      if (!isInitialLoad.current) {
        addNotification({
          type: 'system',
          title: 'Prices Updated',
          message: 'Latest cryptocurrency prices have been fetched.',
          read: false,
        });

        if (preferences.enableNotifications) {
          toast({
            title: "Prices updated",
            description: "Latest cryptocurrency prices have been fetched.",
          });
        }
      }

      isInitialLoad.current = false;
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message);

      addNotification({
        type: 'error',
        title: 'Error Fetching Data',
        message: apiError.message,
        read: false,
      });

      if (preferences.enableNotifications) {
        toast({
          title: "Error",
          description: apiError.message,
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [coinIds, setCryptoData, setLoading, setError, setLastUpdate, addNotification, toast, preferences.enableNotifications]);

  const startAutoRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      fetchData();
    }, preferences.refreshInterval);
  }, [fetchData, preferences.refreshInterval]);

  const stopAutoRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = undefined;
    }
  }, []);

  const refreshData = useCallback(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchData();
    startAutoRefresh();

    return () => {
      stopAutoRefresh();
    };
  }, [fetchData, startAutoRefresh, stopAutoRefresh]);

  // Update interval when preferences change
  useEffect(() => {
    if (!loading) {
      startAutoRefresh();
    }
  }, [preferences.refreshInterval, startAutoRefresh, loading]);

  return {
    cryptoData,
    loading,
    error,
    lastUpdate,
    refreshData,
    startAutoRefresh,
    stopAutoRefresh,
  };
};
