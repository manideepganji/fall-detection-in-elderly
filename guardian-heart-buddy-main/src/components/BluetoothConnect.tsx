import { Bluetooth } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "@/hooks/use-toast";

interface BluetoothConnectProps {
  onConnect: () => void;
}

export const BluetoothConnect = ({ onConnect }: BluetoothConnectProps) => {
  const [isConnected, setIsConnected] = useState(false);

  const handleConnect = () => {
    // Mock connection for now
    // In production, this would use a Bluetooth plugin
    setIsConnected(!isConnected);
    
    if (!isConnected) {
      toast({
        title: "Connected to Device",
        description: "Running in MOCK MODE for testing",
      });
      onConnect();
    } else {
      toast({
        title: "Disconnected",
        description: "Device disconnected",
      });
    }
  };

  return (
    <Button
      onClick={handleConnect}
      size="lg"
      variant={isConnected ? "secondary" : "default"}
      className="w-full h-20 text-2xl font-bold"
    >
      <Bluetooth className="w-10 h-10 mr-3" />
      {isConnected ? "CONNECTED (MOCK)" : "CONNECT TO DEVICE"}
    </Button>
  );
};
