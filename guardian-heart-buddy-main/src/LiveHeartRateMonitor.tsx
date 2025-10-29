import React, { useState, useEffect } from 'react';
import { useSmartwatch } from '@/hooks/useSmartwatch';
import styles from '@/MyComponent.module.css';
import { Line } from 'react-chartjs-2';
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

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const MAX_DATA_POINTS = 50;

interface LiveHeartRateMonitorProps {
  title: string;
}

const LiveHeartRateMonitor: React.FC<LiveHeartRateMonitorProps> = ({ title }) => {
  const { heartRate, deviceName, error, isConnected, connect, disconnect } = useSmartwatch();
  const [isFallDetected, setIsFallDetected] = useState(false);
  const [ecgData, setEcgData] = useState<number[]>(Array(MAX_DATA_POINTS).fill(0));

  useEffect(() => {
    const dataInterval = setInterval(() => {
      setEcgData(prevData => {
        const newDataPoint = isFallDetected ? 0 : Math.random() * 2 - 1; // Flatline if fall, else random
        const newData = [...prevData, newDataPoint];
        if (newData.length > MAX_DATA_POINTS) {
          newData.shift(); // Remove the oldest data point
        }
        return newData;
      });
    }, 100); // Update every 100ms

    return () => clearInterval(dataInterval);
  }, [isFallDetected]);

  const chartData = {
    labels: Array(MAX_DATA_POINTS).fill(''),
    datasets: [
      {
        label: 'ECG',
        data: ecgData,
        borderColor: isFallDetected ? 'rgb(255, 99, 132)' : 'rgb(75, 192, 192)',
        tension: 0.4,
        pointRadius: 0,
      },
    ],
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>{title}</h1>

      <div className={styles.smartwatchSection}>
        {isConnected ? (
          <div>
            <p>Connected to: <strong>{deviceName ?? 'Unknown Device'}</strong></p>
            <p className={styles.heartRate}>
              ❤️ Heart Rate: {heartRate !== null ? <strong>{heartRate} bpm</strong> : 'Waiting for data...'}
            </p>
            <button onClick={disconnect} className={styles.connectButton}>
              Disconnect
            </button>
          </div>
        ) : (
          <button onClick={connect} className={styles.connectButton}>
            Connect to Smartwatch
          </button>
        )}
        {error && <p className={styles.error}>Error: {error}</p>}
      </div>
    </div>
  );
};

export default LiveHeartRateMonitor;