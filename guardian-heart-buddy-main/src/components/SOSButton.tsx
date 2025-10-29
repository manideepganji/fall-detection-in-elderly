import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export const SOSButton = () => {
  const handleSOS = () => {
    // In production, this would trigger SMS sending
    const phoneNumber = "1234567890"; // Emergency contact number
    const message = "SOS! Fall detected or emergency button pressed. Please check on me immediately.";
    
    // For web, we'll show a toast. On mobile with Capacitor, this would trigger SMS
    toast({
      title: "SOS Alert Sent",
      description: `Emergency message would be sent to ${phoneNumber}`,
      variant: "destructive",
    });

    // For future mobile implementation:
    // window.location.href = `sms:${phoneNumber}?body=${encodeURIComponent(message)}`;
  };

  return (
    <Button
      onClick={handleSOS}
      size="lg"
      variant="destructive"
      className="w-full h-24 text-3xl font-bold"
    >
      <Phone className="w-12 h-12 mr-4" />
      SOS EMERGENCY
    </Button>
  );
};
