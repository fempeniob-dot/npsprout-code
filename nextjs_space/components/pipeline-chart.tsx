'use client';

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';

interface PipelineChartProps {
  data: { to_contact: number; contacted: number; warm: number; referring: number };
}

const COLORS = ['#94a3b8', '#60a5fa', '#fbbf24', '#34d399'];
const LABELS: Record<string, string> = {
  to_contact: 'To Contact',
  contacted: 'Contacted',
  warm: 'Warm',
  referring: 'Referring',
};

export default function PipelineChart({ data }: PipelineChartProps) {
  const safeData = data ?? { to_contact: 0, contacted: 0, warm: 0, referring: 0 };
  const chartData = Object.entries(safeData).map(([key, value]: [string, number]) => ({
    name: LABELS[key] ?? key,
    value: value ?? 0,
  }));

  const total = chartData.reduce((sum: number, d: any) => sum + (d?.value ?? 0), 0);
  if (total === 0) {
    return <div className="h-full flex items-center justify-center text-sm text-muted-foreground">No contacts in pipeline yet</div>;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="55%"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={3}
          dataKey="value"
        >
          {chartData.map((entry: any, index: number) => (
            <Cell key={index} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ fontSize: 11 }} />
        <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
