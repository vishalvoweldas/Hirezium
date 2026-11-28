'use client'

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

interface YearlyPlacementsChartProps {
    data: Array<{ year: number; totalPlaced: number }>
}

const COLORS = ['#0B3048', '#104464', '#155882', '#1B6C9F', '#B9F12F']

export default function YearlyPlacementsChart({ data }: YearlyPlacementsChartProps) {
    if (!data || data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
                No placement data available
            </div>
        )
    }

    return (
        <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                    dataKey="year"
                    stroke="#64748b"
                    tick={{ fill: '#334155', fontWeight: 600 }}
                    style={{ fontSize: '13px' }}
                />
                <YAxis
                    stroke="#64748b"
                    tick={{ fill: '#64748b' }}
                    style={{ fontSize: '12px' }}
                />
                <Tooltip
                    contentStyle={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                        padding: '10px 14px',
                    }}
                    labelStyle={{ fontWeight: 700, color: '#0f172a' }}
                    formatter={(value: any) => [`${Number(value).toLocaleString()} Candidates`, 'Placed Count']}
                />
                <Bar
                    dataKey="totalPlaced"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={60}
                >
                    {data.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
}
