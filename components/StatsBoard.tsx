import React from 'react';
import { Room, RoomStatus, BookingSource } from '../types';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

interface StatsBoardProps {
  rooms: Room[];
}

export const StatsBoard: React.FC<StatsBoardProps> = ({ rooms }) => {
  // Calculate Status Stats
  const total = rooms.length;
  const occupied = rooms.filter(r => r.status === RoomStatus.OCCUPIED).length;
  const available = rooms.filter(r => r.status === RoomStatus.AVAILABLE).length;
  const other = total - occupied - available;
  const occupancyRate = total > 0 ? Math.round((occupied / total) * 100) : 0;

  const statusData = [
    { name: '空闲', value: available, color: '#10b981' },
    { name: '在住', value: occupied, color: '#f43f5e' },
    { name: '其他', value: other, color: '#f59e0b' },
  ];

  // Calculate Source Stats
  const meituanCount = rooms.filter(r => r.status === RoomStatus.OCCUPIED && r.source === BookingSource.MEITUAN).length;
  const ctripCount = rooms.filter(r => r.status === RoomStatus.OCCUPIED && r.source === BookingSource.CTRIP).length;
  const offlineCount = rooms.filter(r => r.status === RoomStatus.OCCUPIED && r.source === BookingSource.OFFLINE).length;

  const sourceData = [
    { name: '美团', value: meituanCount, fill: '#fbbf24' },
    { name: '携程', value: ctripCount, fill: '#3b82f6' },
    { name: '线下', value: offlineCount, fill: '#94a3b8' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {/* Key Metrics Card */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center">
        <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">入住率 (Occupancy)</h3>
        <div className="flex items-end space-x-2">
          <span className="text-4xl font-bold text-gray-800">{occupancyRate}%</span>
          <span className="text-gray-400 text-sm mb-1">({occupied}/{total} 间)</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5 mt-4">
          <div className="bg-hotel-occupied h-2.5 rounded-full" style={{ width: `${occupancyRate}%` }}></div>
        </div>
      </div>

      {/* Room Status Chart */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">房间状态</h3>
        <div className="h-32">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={30}
                outerRadius={50}
                paddingAngle={5}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex justify-center space-x-4 text-xs text-gray-500">
            <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-hotel-available mr-1"></div> 空闲</span>
            <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-hotel-occupied mr-1"></div> 在住</span>
        </div>
      </div>

      {/* Booking Source Chart */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">当前客源分布</h3>
        {occupied === 0 ? (
            <div className="h-32 flex items-center justify-center text-gray-400 text-sm">暂无在住客人</div>
        ) : (
        <div className="h-32">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sourceData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={60} tick={{fontSize: 12}} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {sourceData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
      </div>
    </div>
  );
};