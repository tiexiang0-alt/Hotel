import React from 'react';
import { Room, RoomStatus, BookingSource, BookingHistoryItem } from '../types';
import { ROOM_TYPES } from '../constants';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Coins, TrendingUp } from 'lucide-react';

interface StatsBoardProps {
  rooms: Room[];
  date: string; // YYYY-MM-DD
  history: BookingHistoryItem[];
}

export const StatsBoard: React.FC<StatsBoardProps> = ({ rooms, date, history }) => {
  // Calculate Status Stats
  const total = rooms.length;
  const occupied = rooms.filter(r => r.status === RoomStatus.OCCUPIED).length;
  const available = rooms.filter(r => r.status === RoomStatus.AVAILABLE).length;
  const maintenance = rooms.filter(r => r.status === RoomStatus.MAINTENANCE).length;
  const other = total - occupied - available - maintenance;
  const occupancyRate = total > 0 ? Math.round((occupied / (total - maintenance)) * 100) : 0; // Exclude maintenance from capacity

  const statusData = [
    { name: '空闲', value: available, color: '#10b981' },
    { name: '在住', value: occupied, color: '#f43f5e' },
    { name: '维修', value: maintenance, color: '#64748b' },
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

  // Revenue Calculation
  // Sum of prices of all OCCUPIED rooms
  const totalRevenue = rooms
    .filter(r => r.status === RoomStatus.OCCUPIED)
    .reduce((sum, r) => sum + r.price, 0);

  const avgPrice = occupied > 0 ? Math.round(totalRevenue / occupied) : 0;

  const meituanRooms = rooms.filter(r => r.status === RoomStatus.OCCUPIED && r.source === BookingSource.MEITUAN).map(r => r.number);
  const ctripRooms = rooms.filter(r => r.status === RoomStatus.OCCUPIED && r.source === BookingSource.CTRIP).map(r => r.number);
  
  // Checkout Logic: Combined Actual + Expected
  // 1. Pending Checkouts (Currently Occupied and due out today)
  const pendingCheckouts = rooms.filter(r => 
      r.status === RoomStatus.OCCUPIED && 
      r.currentGuest && 
      r.currentGuest.checkOutDate === date
  ).map(r => r.number);

  // 2. Completed Checkouts (From History, matching today's date)
  const completedCheckouts = history
      .filter(h => h.checkOutDate === date)
      .map(h => h.roomNumber);

  // Merge unique room numbers for "Checkout" list
  const allCheckoutRooms = Array.from(new Set([...pendingCheckouts, ...completedCheckouts])).sort();

  // Occupied Rooms Logic (Refined)
  // Exclude rooms that are due to check out today (pendingCheckouts) to avoid duplication
  // Shows only Stayover/Continuing rooms (checkOutDate !== today)
  const occupiedRooms = rooms.filter(r => 
      r.status === RoomStatus.OCCUPIED && 
      r.currentGuest?.checkOutDate !== date
  ).map(r => r.number);
  
  // Available Rooms By Type Logic
  const availableByType = ROOM_TYPES.map(type => ({
    type,
    rooms: rooms.filter(r => r.type === type && r.status === RoomStatus.AVAILABLE).map(r => r.number)
  }));


  const StatRow = ({ label, count, numbers, colorClass, bgClass }: { label: string, count: number, numbers: string[], colorClass: string, bgClass: string }) => (
      <div className={`flex items-start p-3 rounded-lg ${bgClass} border border-transparent hover:border-gray-200 transition-colors`}>
          <div className="w-32 shrink-0 font-bold text-gray-700 flex flex-col">
              <span>{label}</span>
              <span className={`text-xs font-normal ${colorClass}`}>共 {count} 间</span>
          </div>
          <div className="flex-1 flex flex-wrap gap-1.5 ml-4">
              {numbers.length > 0 ? numbers.map(num => (
                  <span key={num} className="bg-white px-2 py-0.5 rounded text-sm font-mono font-medium text-gray-600 shadow-sm border border-gray-100">
                      {num}
                  </span>
              )) : (
                  <span className="text-gray-400 text-sm italic py-0.5">无</span>
              )}
          </div>
      </div>
  );

  return (
    <div className="mb-6 space-y-4">
        {/* Charts Section */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Key Metrics Card - Occupancy */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center">
                <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">入住率 (Occupancy)</h3>
                <div className="flex items-end space-x-2">
                    <span className="text-4xl font-bold text-gray-800">{occupancyRate}%</span>
                    <span className="text-gray-400 text-sm mb-1">({occupied}/{total} 间)</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5 mt-4">
                    <div className="bg-hotel-occupied h-2.5 rounded-full" style={{ width: `${occupancyRate}%` }}></div>
                </div>
                {maintenance > 0 && <p className="text-xs text-slate-400 mt-2">* {maintenance} 间房维修中 (不计入总房数)</p>}
            </div>

            {/* NEW: Revenue Card */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center relative overflow-hidden">
                <div className="absolute right-0 top-0 opacity-5 -rotate-12 transform translate-x-4 -translate-y-2">
                    <Coins size={100} className="text-yellow-600" />
                </div>
                <h3 className="text-gray-500 text-sm font-medium uppercase mb-2 flex items-center gap-2">
                    <TrendingUp size={16} className="text-yellow-500" /> 
                    今日预估营收
                </h3>
                <div className="flex items-end space-x-2">
                    <span className="text-3xl font-bold text-gray-800 tracking-tight">¥{totalRevenue.toLocaleString()}</span>
                </div>
                <div className="mt-4 flex items-center gap-2">
                    <div className="bg-yellow-50 px-2 py-1 rounded-lg text-xs font-medium text-yellow-700 border border-yellow-100">
                        均价: ¥{avgPrice}
                    </div>
                    <div className="text-xs text-gray-400">基于今日入住房价统计</div>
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
            </div>

            {/* Booking Source Chart */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">当前客源</h3>
                {occupied === 0 ? (
                    <div className="h-32 flex items-center justify-center text-gray-400 text-sm">暂无在住客人</div>
                ) : (
                <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sourceData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={40} tick={{fontSize: 10}} />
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

        {/* Detailed Room Lists Section */}
        <div className="space-y-4">
            {/* Occupancy Details */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-2">
                <h3 className="text-gray-800 font-bold mb-3 flex items-center gap-2">
                    <span className="w-1 h-4 bg-blue-600 rounded-full"></span>
                    房务详情 ({date})
                </h3>
                
                <StatRow 
                    label="美团预订" 
                    count={meituanRooms.length} 
                    numbers={meituanRooms} 
                    bgClass="bg-yellow-50"
                    colorClass="text-yellow-700"
                />
                
                <StatRow 
                    label="携程预订" 
                    count={ctripRooms.length} 
                    numbers={ctripRooms} 
                    bgClass="bg-blue-50"
                    colorClass="text-blue-700"
                />
                
                <StatRow 
                    label="退房 (已退+预离)" 
                    count={allCheckoutRooms.length} 
                    numbers={allCheckoutRooms} 
                    bgClass="bg-red-50"
                    colorClass="text-red-700"
                />

                {/* Restored: Occupied Rooms */}
                <StatRow 
                    label="在住房间 (续住)" 
                    count={occupiedRooms.length} 
                    numbers={occupiedRooms} 
                    bgClass="bg-gray-100"
                    colorClass="text-gray-600"
                />
            </div>

            {/* Availability Details by Type */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-2">
                <h3 className="text-gray-800 font-bold mb-3 flex items-center gap-2">
                    <span className="w-1 h-4 bg-emerald-500 rounded-full"></span>
                    各房型空闲 (净房) 详情
                </h3>
                
                {availableByType.map(item => (
                    <StatRow 
                        key={item.type}
                        label={item.type}
                        count={item.rooms.length} 
                        numbers={item.rooms} 
                        bgClass="bg-emerald-50"
                        colorClass="text-emerald-700"
                    />
                ))}
            </div>
        </div>
    </div>
  );
};