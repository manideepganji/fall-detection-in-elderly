/// <reference types="web-bluetooth" />

import { useState, useCallback, useEffect, useRef } from 'react';

/**
 * Parses the heart rate value from the Bluetooth characteristic.
 * @param value The DataView from the characteristic.
 * @returns The heart rate as a number.
 */
const parseHeartRate = (value: DataView): number => {
  // The heart rate data format is defined by the Bluetooth GATT specification.
  // The first byte contains flags, and the subsequent bytes contain the heart rate.
  // See: https://www.bluetooth.com/specifications/gatt/viewer?attributeXmlFile=org.bluetooth.characteristic.heart_rate_measurement.xml
  const flags = value.getUint8(0);
  // Check if the heart rate is 16-bit (bit 0 of flags is 1) or 8-bit.
  const is16bit = (flags & 0x1) !== 0;
  const rate = is16bit ? value.getUint16(1, true) : value.getUint8(1);
  return rate;
};

interface UseSmartwatchReturn {
  heartRate: number | null;
  deviceName: string | null;
  error: string | null;
  isConnected: boolean;
  connect: () => void;
  disconnect: () => void;
}

export const useSmartwatch = (): UseSmartwatchReturn => {
  const [heartRate, setHeartRate] = useState<number | null>(null);
  const [device, setDevice] = useState<BluetoothDevice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [characteristic, setCharacteristic] = useState<BluetoothRemoteGATTCharacteristic | null>(null);

  const disconnectRef = useRef(() => {});
  const isConnected = !!device?.gatt?.connected;

  // Memoized handler for characteristic value changes
  const handleCharacteristicValueChanged = useCallback((event: Event) => {
    const value = (event.target as BluetoothRemoteGATTCharacteristic).value;
    if (value) {
      setHeartRate(parseHeartRate(value));
    }
  }, []);

  // Assign the disconnect logic to the ref.
  // This ensures the logic inside always has the latest state values.
  disconnectRef.current = () => {
      if (characteristic) {
        characteristic.removeEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);
      }
      if (device) {
        device.removeEventListener('gattserverdisconnected', disconnectRef.current);
        if (device.gatt?.connected) {
          device.gatt.disconnect();
        }
      }
      setDevice(null);
      setCharacteristic(null);
      setHeartRate(null);
      setError(null);
  };

  // Effect to handle disconnection when the component unmounts
  useEffect(() => {
    return () => {
      disconnectRef.current();
    };
  }, []);

  // Connect logic
  const connect = useCallback(async () => {
    try {
      setError(null);

      // Request a device with the 'heart_rate' service
      const requestedDevice = await navigator.bluetooth.requestDevice({
        filters: [{ services: ['heart_rate'] }],
        acceptAllDevices: false,
      });

      // Set up a listener for when the device disconnects
      requestedDevice.addEventListener('gattserverdisconnected', disconnectRef.current);
      setDevice(requestedDevice);

      // Connect to the GATT Server
      const server = await requestedDevice.gatt?.connect();
      if (!server) throw new Error('Could not connect to GATT server.');

      // Get the heart_rate service and characteristic
      const service = await server.getPrimaryService('heart_rate');
      const newCharacteristic = await service.getCharacteristic('heart_rate_measurement');

      // Start notifications and add our event listener
      await newCharacteristic.startNotifications();
      newCharacteristic.addEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);
      setCharacteristic(newCharacteristic);

    } catch (err) {
      console.error('Bluetooth connection error:', err);
      setError((err as Error).message);
      // Clean up on failure using the ref
      disconnectRef.current();
    }
  }, [handleCharacteristicValueChanged]);

  return {
    heartRate,
    deviceName: device?.name ?? null,
    error,
    isConnected,
    connect,
    disconnect: disconnectRef.current,
  };
};