import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface FallDetectionAlertProps {
  isVisible: boolean;
}

export const FallDetectionAlert = ({ isVisible }: FallDetectionAlertProps) => {
  if (!isVisible) return null;

  return (
    <Alert variant="destructive" className="border-2 animate-pulse">
      <AlertTriangle className="h-8 w-8" />
      <AlertTitle className="text-2xl font-bold ml-2">Fall Detected!</AlertTitle>
      <AlertDescription className="text-xl ml-2 mt-2">
        Emergency services may be needed. Please check on the user.
      </AlertDescription>
    </Alert>
  );
};
