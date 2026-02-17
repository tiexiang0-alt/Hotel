import React, { useMemo } from 'react';
import { X, TrendingUp, Calendar, DollarSign, Save } from 'lucide-react';
import { ROOM_TYPES, HOLIDAYS } from '../constants';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

interface PriceManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPrices: Record<string, number>;
  onUpdatePrice: (type: string, newPrice: number) => void;
}

export const PriceManagementModal: React.FC<PriceManagementModalProps> = ({ 
  isOpen, 
  onClose, 
  currentPrices, 
  onUpdatePrice 
}) => {
  if (!isOpen) return null;

  // Generate 14-day price trend data using LOCAL time to avoid timezone issues
  const trendData = useMemo(() => {
    const data = [];
    const today = new Date();

    for (let i = 0; i < 14; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      
      // Use helper to get YYYY-MM-DD in local time
      const offset = date.getTimezoneOffset() * 60000;
      const localDate = new Date(date.getTime() - offset);
      const dateStr = localDate.toISOString().split('T')[0];
      
      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 5 || dayOfWeek === 6; // Fri & Sat
      const holidayName = HOLIDAYS[dateStr];

      // Simulation logic: Weekend +20%, Holiday +50%
      let multiplier = 1;
      if (holidayName) multiplier = 1.5;
      else if (isWeekend) multiplier = 1.2;

      const dayData: any = {
        date: `${date.getMonth() + 1}/${date.getDate()}`,
        fullDate: dateStr,
        holiday: holidayName,
        isWeekend: isWeekend
      };

      ROOM_TYPES.forEach(type => {
        const base = currentPrices[type] || 0;
        dayData[type] = Math.round(base * multiplier);
      });

      data.push(dayData);
    }
    return data;
  }, [currentPrices]);

  const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#f43f5e'];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-6xl rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row h-[90vh] md:h-[800px]">
        
        {/* Sidebar: Edit Prices */}
        <div className="w-full md:w-1/3 bg-slate-50 border-r border-slate-200 flex flex-col">
          <div className="p-6 bg-white border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <DollarSign className="text-blue-600" />
              基础房价设置
            </h2>
            <p className="text-sm text-slate-500 mt-1">修改平日基础价格，趋势图将自动计算浮动。</p>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {ROOM_TYPES.map((type) => (
              <div key={type} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-center mb-2">
                  <label className="font-bold text-slate-700">{type}</label>
                  <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">平日价</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">¥</span>
                  <input
                    type="number"
                    value={currentPrices[type]}
                    onChange={(e) => onUpdatePrice(type, Number(e.target.value))}
                    className="w-full pl-8 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-lg font-semibold text-slate-800"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main: Visualization */}
        <div className="flex-1 flex flex-col bg-white">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
             <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                   <TrendingUp className="text-emerald-500" />
                   未来14天房价趋势预测 (Fluctuation)
                </h3>
                <div className="flex gap-4 mt-2 text-xs">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-100 border border-red-300 rounded-sm"></span> 节假日 (+50%)</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 bg-slate-100 border border-slate-300 rounded-sm"></span> 周末 (+20%)</span>
                </div>
             </div>
             <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <X size={24} className="text-slate-500" />
             </button>
          </div>

          <div className="flex-1 p-6 relative">
             <ResponsiveContainer width="100%" height="100%">
               <LineChart data={trendData} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                 <XAxis 
                    dataKey="date" 
                    axisLine={false}
                    tickLine={false}
                    height={60}
                    tick={(props: any) => {
                        const { x, y, payload } = props;
                        const dataItem = trendData[payload.index];
                        if (!dataItem) return null;
                        return (
                            <g transform={`translate(${x},${y})`}>
                                <text x={0} y={0} dy={16} textAnchor="middle" fill={dataItem.isWeekend ? '#f43f5e' : '#64748b'} fontSize={12}>
                                    {payload.value}
                                </text>
                                {dataItem.holiday && (
                                    <text x={0} y={0} dy={34} textAnchor="middle" fill="#dc2626" fontWeight="bold" fontSize={11}>
                                        {dataItem.holiday}
                                    </text>
                                )}
                            </g>
                        );
                    }}
                 />
                 <YAxis 
                    tick={{fontSize: 12, fill: '#64748b'}} 
                    axisLine={false}
                    tickLine={false}
                    unit="¥"
                 />
                 <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    labelStyle={{ color: '#64748b', marginBottom: '8px' }}
                    formatter={(value: number) => [`¥${value}`, '']}
                 />
                 <Legend wrapperStyle={{ paddingTop: '20px' }} iconType="circle" />
                 
                 {ROOM_TYPES.map((type, index) => (
                    <Line 
                        key={type}
                        type="monotone" 
                        dataKey={type} 
                        stroke={colors[index % colors.length]} 
                        strokeWidth={3}
                        dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                        activeDot={{ r: 6 }}
                    />
                 ))}
               </LineChart>
             </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};