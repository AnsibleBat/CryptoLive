import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Bar } from 'recharts';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface CandleData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CandleChartProps {
  coinId: string;
  coinName: string;
  coinSymbol: string;
}

const CandleChart = ({ coinId, coinName, coinSymbol }: CandleChartProps) => {
  const [candleData, setCandleData] = useState<CandleData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCandleData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Get current time and 24 hours ago
      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      
      // Fetch historical data from CoinGecko
      const response = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart/range?vs_currency=usd&from=${Math.floor(twentyFourHoursAgo.getTime() / 1000)}&to=${Math.floor(now.getTime() / 1000)}`
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch candle data');
      }
      
      const data = await response.json();
      
      // Process the data to create hourly candles
      const processedData = processCandleData(data.prices, data.total_volumes);
      setCandleData(processedData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const processCandleData = (prices: number[][], volumes: number[][]) => {
    if (!prices || prices.length === 0) return [];
    
    // Group data into hourly intervals
    const candles: { [key: string]: CandleData } = {};
    
    // Sort prices by timestamp to ensure proper order
    const sortedPrices = [...prices].sort((a, b) => a[0] - b[0]);
    
    sortedPrices.forEach(([timestamp, price], index) => {
      const date = new Date(timestamp);
      // Round down to the nearest hour
      const hourKey = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()).getTime();
      
      if (!candles[hourKey]) {
        candles[hourKey] = {
          time: new Date(hourKey).toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            hour12: false 
          }),
          open: price, // First price in the hour
          high: price,
          low: price,
          close: price,
          volume: volumes[index] ? volumes[index][1] : 0
        };
      } else {
        const candle = candles[hourKey];
        candle.high = Math.max(candle.high, price);
        candle.low = Math.min(candle.low, price);
        candle.close = price; // Last price in the hour becomes close
        candle.volume += volumes[index] ? volumes[index][1] : 0;
      }
    });
    
    // Convert to array and sort by time
    const result = Object.values(candles).sort((a, b) => 
      new Date(a.time).getTime() - new Date(b.time).getTime()
    );
    
    // Ensure proper open prices by using previous hour's close as next hour's open
    for (let i = 1; i < result.length; i++) {
      result[i].open = result[i - 1].close;
    }
    
    return result;
  };

  useEffect(() => {
    fetchCandleData();
    
    // Refresh candle data every 5 minutes
    const interval = setInterval(fetchCandleData, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [coinId]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
          <p className="font-semibold">{label}</p>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Open:</span> {formatPrice(data.open)}</p>
            <p><span className="text-muted-foreground">High:</span> {formatPrice(data.high)}</p>
            <p><span className="text-muted-foreground">Low:</span> {formatPrice(data.low)}</p>
            <p><span className="text-muted-foreground">Close:</span> {formatPrice(data.close)}</p>
            <p><span className="text-muted-foreground">Volume:</span> {data.volume.toLocaleString()}</p>
          </div>
        </div>
      );
    }
    return null;
  };

  const renderCandle = (props: any) => {
    const { payload, x, y, width, height } = props;
    if (!payload) return null;
    
    const { open, high, low, close } = payload;
    const isGreen = close >= open;
    const color = isGreen ? '#10b981' : '#ef4444';
    
    // Get the min and max values for the entire dataset to calculate proper scaling
    const allValues = candleData.flatMap(candle => [candle.high, candle.low, candle.open, candle.close]);
    const minPrice = Math.min(...allValues);
    const maxPrice = Math.max(...allValues);
    const range = maxPrice - minPrice;
    const padding = Math.max(50, range * 0.1); // 10% padding or minimum 50
    const adjustedMin = minPrice - padding;
    const adjustedMax = maxPrice + padding;
    const priceRange = adjustedMax - adjustedMin;
    
    // Calculate positions relative to the chart height with padding
    const highY = y + (height * (1 - (high - adjustedMin) / priceRange));
    const lowY = y + (height * (1 - (low - adjustedMin) / priceRange));
    const openY = y + (height * (1 - (open - adjustedMin) / priceRange));
    const closeY = y + (height * (1 - (close - adjustedMin) / priceRange));
    
    // Candle body dimensions
    const bodyTop = Math.min(openY, closeY);
    const bodyBottom = Math.max(openY, closeY);
    const bodyHeight = Math.max(1, bodyBottom - bodyTop);
    
    return (
      <g>
        {/* Upper wick (high to body) */}
        <line
          x1={x + width / 2}
          y1={highY}
          x2={x + width / 2}
          y2={bodyTop}
          stroke={color}
          strokeWidth={1}
        />
        
        {/* Lower wick (body to low) */}
        <line
          x1={x + width / 2}
          y1={bodyBottom}
          x2={x + width / 2}
          y2={lowY}
          stroke={color}
          strokeWidth={1}
        />
        
        {/* Candle body */}
        <rect
          x={x + width * 0.25}
          y={bodyTop}
          width={width * 0.5}
          height={bodyHeight}
          fill={isGreen ? color : 'transparent'}
          stroke={color}
          strokeWidth={1}
        />
      </g>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {coinSymbol.toUpperCase()} Hourly Candles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">Loading candle data...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {coinSymbol.toUpperCase()} Hourly Candles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="text-center space-y-2">
              <p className="text-destructive">Error loading data</p>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (candleData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {coinSymbol.toUpperCase()} Hourly Candles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <p className="text-muted-foreground">No candle data available</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {coinSymbol.toUpperCase()} Hourly Candles
          <span className="text-sm font-normal text-muted-foreground">
            (Past 24 Hours)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={candleData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
              <XAxis 
                dataKey="time" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                domain={['dataMin - 50', 'dataMax + 50']}
                tickFormatter={(value) => `$${value.toFixed(0)}`}
                ticks={(() => {
                  if (candleData.length === 0) return [];
                  const allValues = candleData.flatMap(candle => [candle.high, candle.low, candle.open, candle.close]);
                  const minPrice = Math.min(...allValues);
                  const maxPrice = Math.max(...allValues);
                  const range = maxPrice - minPrice;
                  const padding = Math.max(50, range * 0.1); // 10% padding or minimum 50
                  const adjustedMin = minPrice - padding;
                  const adjustedMax = maxPrice + padding;
                  
                  // Generate ticks that are multiples of 100
                  const ticks = [];
                  const startTick = Math.ceil(adjustedMin / 100) * 100;
                  const endTick = Math.floor(adjustedMax / 100) * 100;
                  
                  for (let tick = startTick; tick <= endTick; tick += 100) {
                    ticks.push(tick);
                  }
                  
                  return ticks;
                })()}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar 
                dataKey="close" 
                shape={renderCandle}
                fill="transparent"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 flex items-center justify-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-500 rounded"></div>
            <span>Bullish</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 border border-red-500 rounded"></div>
            <span>Bearish</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CandleChart;
