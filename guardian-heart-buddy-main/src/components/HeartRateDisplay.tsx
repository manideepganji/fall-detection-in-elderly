import { Heart } from "lucide-react";
import { Card } from "@/components/ui/card";

interface HeartRateDisplayProps {
  heartRate: number;
}

export const HeartRateDisplay = ({ heartRate }: HeartRateDisplayProps) => {
  return (
    <Card className="p-8 bg-card border-2">
      <div className="flex flex-col items-center gap-4">
        <Heart className="w-16 h-16 text-destructive animate-pulse" />
        <div className="text-center">
          <p className="text-xl font-semibold text-muted-foreground mb-2">Heart Rate</p>
          <p className="text-6xl font-bold text-foreground">{heartRate}</p>
          <p className="text-2xl text-muted-foreground mt-2">BPM</p>
        </div>
      </div>
    </Card>
  );
};
