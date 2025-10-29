import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface EcgDataPoint {
  time: number;
  value: number;
}

interface EcgScanChartProps {
  data: EcgDataPoint[];
}

export const EcgScanChart = ({ data }: EcgScanChartProps) => {
  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>ECG Scan</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64">
            <p>No ECG data available to display.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>ECG Scan</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#444" />
            <XAxis dataKey="time" unit="s" />
            <YAxis />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div
                      className="custom-tooltip"
                      style={{
                        backgroundColor: "#222",
                        border: "1px solid #444",
                        padding: "10px",
                        borderRadius: "5px",
                      }}
                    >
                      <p
                        className="label"
                        style={{ color: "#fff" }}
                      >{`Time : ${label}s`}</p>
                      <p className="intro" style={{ color: payload[0].stroke }}>
                        {`Value : ${(payload[0].value as number).toFixed(2)}`}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Line type="monotone" dataKey="value" stroke="#82ca9d" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};