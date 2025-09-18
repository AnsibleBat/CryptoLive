import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RefreshCw, TrendingUp, TrendingDown, ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import CandleChart from './CandleChart';

interface CryptoData {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  image: string;
}

const CryptoTracker = () => {
  const [cryptoData, setCryptoData] = useState<CryptoData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [expandedCharts, setExpandedCharts] = useState<{ [key: string]: boolean }>({});
  const { toast } = useToast();

  const fetchCryptoData = async () => {
    try {
      setRefreshing(true);
      const response = await fetch(
        'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum&order=market_cap_desc&per_page=2&page=1&sparkline=false&price_change_percentage=24h'
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch data');
      }
      
      const data = await response.json();
      setCryptoData(data);
      setLastUpdate(new Date());
      
      if (!loading) {
        toast({
          title: "Prices updated",
          description: "Latest cryptocurrency prices have been fetched.",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch cryptocurrency data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCryptoData();
    
    // Set up auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchCryptoData();
    }, 30000);
    
    // Cleanup interval on component unmount
    return () => clearInterval(interval);
  }, []);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const formatChange = (change: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      signDisplay: 'always',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(change);
  };

  const formatPercentage = (percentage: number) => {
    return `${percentage >= 0 ? '+' : ''}${percentage.toFixed(2)}%`;
  };

  const toggleChart = (coinId: string) => {
    setExpandedCharts(prev => ({
      ...prev,
      [coinId]: !prev[coinId]
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Loading cryptocurrency data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-crypto-bitcoin to-crypto-ethereum bg-clip-text text-transparent mb-2">
            Crypto Tracker
          </h1>
          <p className="text-muted-foreground">Real-time Bitcoin and Ethereum prices</p>
        </div>

        <div className="flex justify-center mb-6">
          <Button
            onClick={fetchCryptoData}
            disabled={refreshing}
            variant="outline"
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Prices'}
          </Button>
        </div>
        
        {lastUpdate && (
          <div className="text-center mb-6 text-sm text-muted-foreground">
            Last updated: {lastUpdate.toLocaleTimeString()} • Auto-refresh every 30 seconds
          </div>
        )}

        <Card className="max-w-4xl mx-auto">
          <CardHeader>
            <CardTitle>Live Prices</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-4 px-2 font-semibold">Coin</th>
                    <th className="text-right py-4 px-2 font-semibold">Price</th>
                    <th className="text-right py-4 px-2 font-semibold">24h Change</th>
                    <th className="text-right py-4 px-2 font-semibold">24h %</th>
                    <th className="text-center py-4 px-2 font-semibold">Chart</th>
                  </tr>
                </thead>
                <tbody>
                  {cryptoData.map((crypto) => {
                    const isPositive = crypto.price_change_percentage_24h >= 0;
                    const cryptoColor = crypto.id === 'bitcoin' ? 'crypto-bitcoin' : 'crypto-ethereum';
                    const isChartExpanded = expandedCharts[crypto.id];
                    
                    return (
                      <>
                        <tr key={crypto.id} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                          <td className="py-4 px-2">
                            <div className="flex items-center gap-3">
                              <img 
                                src={crypto.image} 
                                alt={crypto.name}
                                className="w-8 h-8 rounded-full"
                              />
                              <div>
                                <div className="font-medium">{crypto.name}</div>
                                <div className={`text-sm text-${cryptoColor} uppercase font-mono`}>
                                  {crypto.symbol}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="text-right py-4 px-2 font-mono text-lg font-semibold">
                            {formatPrice(crypto.current_price)}
                          </td>
                          <td className={`text-right py-4 px-2 font-mono ${isPositive ? 'text-success' : 'text-destructive'}`}>
                            {formatChange(crypto.price_change_24h)}
                          </td>
                          <td className={`text-right py-4 px-2 font-mono ${isPositive ? 'text-success' : 'text-destructive'}`}>
                            <div className="flex items-center justify-end gap-1">
                              {isPositive ? (
                                <TrendingUp className="h-4 w-4" />
                              ) : (
                                <TrendingDown className="h-4 w-4" />
                              )}
                              {formatPercentage(crypto.price_change_percentage_24h)}
                            </div>
                          </td>
                          <td className="text-center py-4 px-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleChart(crypto.id)}
                              className="gap-2"
                            >
                              {isChartExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                              {isChartExpanded ? 'Hide' : 'Show'} Chart
                            </Button>
                          </td>
                        </tr>
                        {isChartExpanded && (
                          <tr>
                            <td colSpan={5} className="p-0">
                              <div className="px-4 pb-4">
                                <CandleChart
                                  coinId={crypto.id}
                                  coinName={crypto.name}
                                  coinSymbol={crypto.symbol}
                                />
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="text-center mt-8 text-sm text-muted-foreground">
          Data provided by CoinGecko API
        </div>
      </div>
    </div>
  );
};

export default CryptoTracker;