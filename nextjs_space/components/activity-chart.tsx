'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

interface ActivityChartProps {
  data: Array<{ date: string; actions: number }>;
}

export default function ActivityChart({ data }: ActivityChartProps) {
  const safeData = data ?? [];
  if (safeData.length === 0) {
    return <div className="h-full flex items-center justify-center text-sm text-muted-foreground">No activity data yet</div>;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={safeData} margin={{ top: 5, right: 5, left: -10, bottom: 20 }}>
        <XAxis
          dataKey="date"
          tickLine={false}
          tick={{ fontSize: 10 }}
          interval="preserveStartEnd"
          angle={-45}
          textAnchor="end"
          height={50}
        />
        <YAxis tickLine={false} tick={{ fontSize: 10 }} allowDecimals={false} />
        <Tooltip contentStyle={{ fontSize: 11 }} />
        <Bar dataKey="actions" fill="hsl(262, 83%, 58%)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
