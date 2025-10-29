import { useState, useEffect } from "react";
import { HeartRateDisplay } from "@/components/HeartRateDisplay";
import { FallDetectionAlert } from "@/components/FallDetectionAlert";
import { EcgScanChart } from "@/components/EcgScanChart";
import { SOSButton } from "@/components/SOSButton";
import { BluetoothConnect } from "@/components/BluetoothConnect";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { toast } from "@/hooks/use-toast";
import { useSmartwatch } from "@/hooks/useSmartwatch";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const MAX_ECG_POINTS = 100;

const Index = () => {
  // --- Live Data from Hook ---
  const { heartRate: liveHeartRate, deviceName, isConnected: isDeviceConnected, error, connect, disconnect } = useSmartwatch();

  // --- State for UI and Simulations ---
  const [isMockMode, setIsMockMode] = useState(false);
  const [mockHeartRate, setMockHeartRate] = useState(72);
  const [fallDetected, setFallDetected] = useState(false);
  const [ecgData, setEcgData] = useState<number[]>(Array(MAX_ECG_POINTS).fill(0));

  const isConnected = isDeviceConnected || isMockMode;
  const heartRate = isDeviceConnected ? liveHeartRate : mockHeartRate;

  // Mock mode - simulates heart rate and fall detection
  useEffect(() => {
    if (!isMockMode) return;
    const dataInterval = setInterval(() => {
      setEcgData(prevData => {
        // If a fall is detected, flatline the graph. Otherwise, generate random data.
        const newPoint = fallDetected ? 0 : Math.random() * 2 - 1;
        const newData = [...prevData, newPoint];
        if (newData.length > MAX_ECG_POINTS) {
          newData.shift(); // Remove the oldest data point to keep the graph scrolling
        }
        return newData;
      });
    }, 100); // Update graph every 100ms

    const heartRateInterval = setInterval(() => {
      // Generate realistic heart rate (60-100 bpm)
      const newRate = Math.floor(60 + Math.random() * 40);
      setMockHeartRate(newRate);
    }, 2000);

    const fallDetectionInterval = setInterval(() => {
      // Random fall detection (10% chance every 10 seconds)
      if (Math.random() < 0.1) {
        setFallDetected(true);
        
        // Trigger haptic feedback on mobile
        Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {
          // Haptics not available on web
        });

        toast({
          title: "⚠️ FALL DETECTED!",
          description: "Check on the user immediately",
          variant: "destructive",
        });

        // Auto-hide alert after 5 seconds
        setTimeout(() => setFallDetected(false), 5000);
      }
    }, 10000);

    return () => {
      clearInterval(heartRateInterval);
      clearInterval(fallDetectionInterval);
      clearInterval(dataInterval);
    };
  }, [isMockMode, fallDetected]);

  const ecgChartData = {
    labels: Array(ecgData.length).fill(''),
    datasets: [{
      label: 'ECG', data: ecgData,
      borderColor: fallDetected ? 'rgb(255, 99, 132)' : 'rgb(75, 192, 192)',
      tension: 0.4, pointRadius: 0,
    }],
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-2">
            Health Monitor
          </h1>
          <p className="text-xl text-muted-foreground">Guardian Heart Buddy</p>
        </div>

        {/* Bluetooth Connection */}
        <div className="bg-card p-4 rounded-lg shadow-md text-center">
          {isDeviceConnected ? (
            <div>
              <p className="text-green-500 font-semibold">Connected to: {deviceName ?? 'Unknown Device'}</p>
              <button onClick={() => { disconnect(); setIsMockMode(false); }} className="mt-2 bg-red-500 text-white p-2 rounded">Disconnect</button>
            </div>
          ) : (
            <div className="space-x-2">
              <button onClick={connect} className="bg-blue-500 text-white p-2 rounded">Connect to Smartwatch</button>
              <button onClick={() => setIsMockMode(true)} className="bg-gray-500 text-white p-2 rounded">Run in Mock Mode</button>
            </div>
          )}
          {error && <p className="text-red-500 mt-2">Error: {error}</p>}
        </div>

        {/* Fall Detection Alert */}
        {fallDetected && <FallDetectionAlert isVisible={fallDetected} />}

        {/* Heart Rate Display */}
        {isConnected && <HeartRateDisplay heartRate={heartRate || 0} />}

        {/* ECG Scan Chart */}
        {isConnected && (
          <div className="bg-card p-4 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-center mb-2">ECG Scan</h3>
            <Line data={ecgChartData} options={{ animation: false, scales: { y: { min: -2, max: 2 } } }} />
          </div>
        )}

        {/* SOS Button */}
        <SOSButton />

        {/* Simulation Controls */}
        <div className="bg-card p-4 rounded-lg shadow-md text-center space-x-4">
            <button
              onClick={() => setFallDetected(true)}
              className="bg-destructive text-destructive-foreground p-2 rounded"
              disabled={fallDetected}
            >
              Simulate Fall
            </button>
            <button onClick={() => setFallDetected(false)} className="bg-primary text-primary-foreground p-2 rounded">
              Reset Simulation
            </button>
        </div>

        {/* Status Info */}
        <div className="text-center text-sm text-muted-foreground mt-4">
          <p>
            {isDeviceConnected ? "✓ Connected and monitoring live data." : isMockMode ? "✓ Running in MOCK MODE - Simulated data for testing" : "Please connect to a device or run in mock mode."}
          </p>
        </div>
      </div>
    </div>
  );
};
export default Index;
