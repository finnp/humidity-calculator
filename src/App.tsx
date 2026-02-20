/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Thermometer, 
  Droplets, 
  Wind, 
  CloudRain, 
  Sun, 
  Cloud, 
  RefreshCw,
  MapPin,
  Clock
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  ReferenceLine,
  Label
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Open-Meteo API coordinates for Boavista, Porto
const LAT = 41.1581;
const LON = -8.6291;

const getWeatherIcon = (code: number) => {
  if (code <= 1) return <Sun className="w-12 h-12 text-amber-400" />;
  if (code <= 3) return <Cloud className="w-12 h-12 text-slate-400" />;
  if (code >= 51) return <CloudRain className="w-12 h-12 text-blue-400" />;
  return <Cloud className="w-12 h-12 text-slate-400" />;
};

const getWeatherDescription = (code: number) => {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code >= 51 && code <= 67) return 'Rainy';
  if (code >= 71 && code <= 77) return 'Snowy';
  if (code >= 80) return 'Showers';
  return 'Cloudy';
};

// Saturation Vapor Pressure (Magnus-Tetens)
const getPs = (t: number) => 6.112 * Math.exp((17.67 * t) / (t + 243.5));

export default function App() {
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Indoor state
  const [indoorTemp, setIndoorTemp] = useState<number>(21);
  const [indoorHumidity, setIndoorHumidity] = useState<number>(55);

  const fetchWeather = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m&timezone=auto`
      );
      if (!response.ok) throw new Error('Failed to fetch weather data');
      const data = await response.json();
      setWeather(data);
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      setError('Could not load weather data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather();
    const interval = setInterval(fetchWeather, 300000); // Refresh every 5 mins
    return () => clearInterval(interval);
  }, []);

  // Ventilation Calculation Logic
  const calculateVentilation = () => {
    if (!weather) return null;

    const tOut = weather.current.temperature_2m;
    const rhOut = weather.current.relative_humidity_2m;
    const tIn = indoorTemp;
    const rhIn = indoorHumidity;

    const psOut = getPs(tOut);
    const pOut = psOut * (rhOut / 100); // Actual vapor pressure outdoor

    const psIn = getPs(tIn);
    const pIn = psIn * (rhIn / 100); // Actual vapor pressure indoor

    // Expected RH indoor if we replace indoor air with outdoor air and heat/cool it to indoor temp
    const expectedRhIn = (pOut / psIn) * 100;
    const shouldOpen = expectedRhIn < rhIn;

    return {
      expectedRhIn: Math.round(expectedRhIn),
      shouldOpen,
      difference: Math.round(rhIn - expectedRhIn)
    };
  };

  const advice = calculateVentilation();

  const chartData = weather?.hourly?.time.slice(0, 24).map((time: string, i: number) => {
    const tOut = weather.hourly.temperature_2m[i];
    const rhOut = weather.hourly.relative_humidity_2m[i];
    const psOut = getPs(tOut);
    const pOut = psOut * (rhOut / 100);
    const psIn = getPs(indoorTemp);
    const expectedIndoorHumidity = (pOut / psIn) * 100;

    return {
      time: format(new Date(time), 'HH:mm'),
      temp: tOut,
      humidity: rhOut,
      expectedIndoorHumidity: Math.round(expectedIndoorHumidity),
    };
  });

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-slate-900 font-sans p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-slate-500 mb-1">
              <MapPin size={16} />
              <span className="text-sm font-medium uppercase tracking-wider">Porto, Portugal</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-light tracking-tight text-slate-900">
              Boavista <span className="font-semibold">Weather</span>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="flex items-center justify-end gap-2 text-slate-400 text-xs uppercase tracking-widest font-semibold">
                <Clock size={12} />
                <span>Last Updated</span>
              </div>
              <p className="text-sm font-mono text-slate-600">
                {format(lastUpdated, 'HH:mm:ss')}
              </p>
            </div>
            <button 
              onClick={fetchWeather}
              disabled={loading}
              className="p-3 rounded-full bg-white shadow-sm border border-slate-200 hover:border-slate-300 transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={cn("w-5 h-5 text-slate-600", loading && "animate-spin")} />
            </button>
          </div>
        </header>

        {/* Indoor Inputs Section */}
        <section className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100">
          <div className="flex items-center gap-2 text-slate-400 mb-6">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-bold uppercase tracking-widest">Indoor Conditions</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 mb-2 block">Indoor Temperature (°C)</span>
                <input 
                  type="number" 
                  value={indoorTemp}
                  onChange={(e) => setIndoorTemp(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-slate-900/5 transition-all text-lg font-medium"
                />
              </label>
              <input 
                type="range" 
                min="10" 
                max="35" 
                step="0.5"
                value={indoorTemp}
                onChange={(e) => setIndoorTemp(Number(e.target.value))}
                className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900"
              />
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 mb-2 block">Indoor Humidity (%)</span>
                <input 
                  type="number" 
                  value={indoorHumidity}
                  onChange={(e) => setIndoorHumidity(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-slate-900/5 transition-all text-lg font-medium"
                />
              </label>
              <input 
                type="range" 
                min="20" 
                max="90" 
                value={indoorHumidity}
                onChange={(e) => setIndoorHumidity(Number(e.target.value))}
                className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900"
              />
            </div>
          </div>
        </section>

        <AnimatePresence mode="wait">
          {loading && !weather ? (
            <motion.div 
              key="loader"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              {[1, 2].map((i) => (
                <div key={i} className="h-64 bg-white rounded-[2rem] animate-pulse shadow-sm border border-slate-100" />
              ))}
            </motion.div>
          ) : error ? (
            <motion.div 
              key="error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-8 bg-red-50 border border-red-100 rounded-[2rem] text-center"
            >
              <p className="text-red-600 font-medium">{error}</p>
              <button 
                onClick={fetchWeather}
                className="mt-4 px-6 py-2 bg-red-600 text-white rounded-full text-sm font-semibold"
              >
                Retry
              </button>
            </motion.div>
          ) : (
            <motion.div 
              key="content"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Ventilation Advice Card */}
              {advice && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={cn(
                    "p-8 rounded-[2rem] border transition-all duration-500 flex flex-col md:flex-row items-center justify-between gap-6",
                    advice.shouldOpen 
                      ? "bg-emerald-50 border-emerald-100 text-emerald-900" 
                      : "bg-slate-100 border-slate-200 text-slate-900"
                  )}
                >
                  <div className="flex items-center gap-6">
                    <div className={cn(
                      "w-16 h-16 rounded-full flex items-center justify-center shadow-sm",
                      advice.shouldOpen ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-600"
                    )}>
                      {advice.shouldOpen ? <Sun size={32} /> : <CloudRain size={32} />}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight">
                        {advice.shouldOpen ? "Open the Windows" : "Keep Windows Closed"}
                      </h2>
                      <p className={cn(
                        "text-sm font-medium opacity-80",
                        advice.shouldOpen ? "text-emerald-800" : "text-slate-600"
                      )}>
                        {advice.shouldOpen 
                          ? `Opening windows will reduce indoor humidity to ~${advice.expectedRhIn}%`
                          : `Outdoor air is too humid. Opening windows would raise humidity to ~${advice.expectedRhIn}%`
                        }
                      </p>
                    </div>
                  </div>
                  <div className="text-center md:text-right">
                    <div className="text-xs font-bold uppercase tracking-widest opacity-50 mb-1">Expected Change</div>
                    <div className="text-4xl font-light tracking-tighter">
                      {advice.shouldOpen ? "-" : "+"}{Math.abs(advice.difference)}%
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Main Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Temperature Card */}
                <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
                    <Thermometer size={120} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-slate-400 mb-4">
                      <Thermometer size={18} />
                      <span className="text-xs font-bold uppercase tracking-widest">Outdoor Temp</span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-8xl font-light tracking-tighter text-slate-900">
                        {Math.round(weather.current.temperature_2m)}
                      </span>
                      <span className="text-4xl font-light text-slate-400 mt-2">°C</span>
                    </div>
                  </div>
                  <div className="mt-8 flex items-center gap-3">
                    {getWeatherIcon(weather.current.weather_code)}
                    <span className="text-lg font-medium text-slate-600">
                      {getWeatherDescription(weather.current.weather_code)}
                    </span>
                  </div>
                </div>

                {/* Humidity Card */}
                <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
                    <Droplets size={120} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-slate-400 mb-4">
                      <Droplets size={18} />
                      <span className="text-xs font-bold uppercase tracking-widest">Outdoor Humidity</span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-8xl font-light tracking-tighter text-slate-900">
                        {weather.current.relative_humidity_2m}
                      </span>
                      <span className="text-4xl font-light text-slate-400 mt-2">%</span>
                    </div>
                  </div>
                  <div className="mt-8 flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Wind size={18} className="text-slate-400" />
                      <span className="text-sm font-medium text-slate-600">
                        {weather.current.wind_speed_10m} km/h
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Forecast Chart */}
              <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">24-Hour Forecast</h3>
                  <div className="flex flex-wrap gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-blue-400" />
                      <span className="text-xs font-medium text-slate-500">Outdoor Hum</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-emerald-500" />
                      <span className="text-xs font-medium text-slate-500">Expected Indoor Hum</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-1 bg-red-400 opacity-50" />
                      <span className="text-xs font-medium text-slate-500">Target (55%)</span>
                    </div>
                  </div>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f172a" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#0f172a" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorHum" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#60a5fa" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        dataKey="time" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        interval={3}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={(val) => `${val}%`}
                        width={35}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          borderRadius: '16px', 
                          border: 'none', 
                          boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                          fontSize: '12px'
                        }} 
                      />
                      <ReferenceLine 
                        y={55} 
                        stroke="#f87171" 
                        strokeDasharray="3 3" 
                        strokeOpacity={0.5}
                      >
                        <Label 
                          value="55%" 
                          position="right" 
                          fill="#f87171" 
                          fontSize={10} 
                          fontWeight="bold"
                        />
                      </ReferenceLine>
                      <Area 
                        type="monotone" 
                        dataKey="humidity" 
                        stroke="#60a5fa" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorHum)" 
                      />
                      <Area 
                        type="monotone" 
                        dataKey="expectedIndoorHumidity" 
                        stroke="#10b981" 
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        fillOpacity={1} 
                        fill="url(#colorExp)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="text-center py-8">
          <p className="text-xs text-slate-400 font-medium uppercase tracking-widest">
            Data provided by Open-Meteo • Boavista, Porto
          </p>
        </footer>
      </div>
    </div>
  );
}
