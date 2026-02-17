import React, { useMemo } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  ComposedChart, PieChart, Pie, Cell 
} from 'recharts';
import { TrendingUp, DollarSign, Users, CreditCard, CalendarRange, PieChart as PieIcon } from 'lucide-react';
import { Room, BookingSource, BookingHistoryItem, RoomStatus } from '../types';
import { ROOM_TYPES } from '../constants';

interface RevenueDashboardProps {
  history: BookingHistoryItem[];
  rooms: Room[]; // Current active rooms
}

export const RevenueDashboard: React.FC<RevenueDashboardProps> = ({ history, rooms }) => {
  
  // REAL DATA CALCULATION
  const dashboardData = useMemo(() => {
    const days = [];
    const today = new Date();
    
    // Config: How many days to look back
    const LOOKBACK_DAYS = 6; 
    
    let totalRevenuePeriod = 0;
    let totalOccupiedCountPeriod = 0;
    let totalCapacityPeriod = 0;

    // Track aggregate sources for the period
    const sourceCounts = {
        [BookingSource.MEITUAN]: 0,
        [BookingSource.CTRIP]: 0,
        [BookingSource.OFFLINE]: 0,
        [BookingSource.OTHER]: 0
    };
    const sourceRevenue = {
        [BookingSource.MEITUAN]: 0,
        [BookingSource.CTRIP]: 0,
        [BookingSource.OFFLINE]: 0,
        [BookingSource.OTHER]: 0
    };

    // Track aggregate room type revenue
    const typeRevenue: Record<string, number> = {};
    ROOM_TYPES.forEach(t => typeRevenue[t] = 0);

    const totalRoomsCount = rooms.length; // Assuming total room count is constant based on current config

    // Loop through past days up to today
    for (let i = LOOKBACK_DAYS; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const offset = d.getTimezoneOffset() * 60000;
      const dateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
      const dateLabel = `${d.getMonth() + 1}/${d.getDate()}`;

      let dailyRevenue = 0;
      let dailyOccupied = 0;
      
      let dailyMeituan = 0;
      let dailyCtrip = 0;
      let dailyOffline = 0;

      // Helper to process a booking
      const processBooking = (price: number, source: BookingSource = BookingSource.OFFLINE, type: string) => {
         dailyRevenue += price;
         dailyOccupied++;
         
         // Add to daily channel breakdown
         if (source === BookingSource.MEITUAN) dailyMeituan += price;
         else if (source === BookingSource.CTRIP) dailyCtrip += price;
         else dailyOffline += price;

         // Add to aggregates
         totalRevenuePeriod += price;
         totalOccupiedCountPeriod++;
         
         const srcKey = source || BookingSource.OTHER;
         sourceCounts[srcKey] = (sourceCounts[srcKey] || 0) + 1;
         sourceRevenue[srcKey] = (sourceRevenue[srcKey] || 0) + price;

         typeRevenue[type] = (typeRevenue[type] || 0) + price;
      };

      // 1. Check History (Completed Bookings)
      history.forEach(item => {
          // Logic: Was this room occupied on 'dateStr'?
          // Occupied if checkIn <= dateStr < checkOut
          if (item.checkInDate <= dateStr && item.checkOutDate > dateStr) {
             processBooking(item.price, item.source, item.type);
          }
      });

      // 2. Check Current Rooms (Active Bookings)
      rooms.forEach(room => {
          if ((room.status === RoomStatus.OCCUPIED || room.status === RoomStatus.RESERVED) && room.currentGuest) {
              const { checkInDate, checkOutDate } = room.currentGuest;
              // Ideally active rooms have future checkout dates, but check logic anyway
              // If checkOutDate is today, they stayed last night (captured by < checkOutDate logic)
              if (checkInDate <= dateStr && checkOutDate && checkOutDate > dateStr) {
                  processBooking(room.price, room.source, room.type);
              }
          }
      });

      totalCapacityPeriod += totalRoomsCount;

      const occupancyRate = totalRoomsCount > 0 ? Math.round((dailyOccupied / totalRoomsCount) * 100) : 0;

      days.push({
        name: dateLabel,
        revenue: dailyRevenue,
        occupancy: occupancyRate,
        meituan: dailyMeituan,
        ctrip: dailyCtrip,
        offline: dailyOffline
      });
    }

    const adr = totalOccupiedCountPeriod > 0 ? Math.round(totalRevenuePeriod / totalOccupiedCountPeriod) : 0;
    const revpar = totalCapacityPeriod > 0 ? Math.round(totalRevenuePeriod / (totalRoomsCount * (LOOKBACK_DAYS + 1))) : 0;
    const avgOccupancy = totalCapacityPeriod > 0 ? Math.round((totalOccupiedCountPeriod / totalCapacityPeriod) * 100) : 0;

    // Pie Chart Data
    const channelData = [
        { name: '美团', value: sourceRevenue[BookingSource.MEITUAN], color: '#fbbf24' },
        { name: '携程', value: sourceRevenue[BookingSource.CTRIP], color: '#3b82f6' },
        { name: '线下/其他', value: sourceRevenue[BookingSource.OFFLINE] + sourceRevenue[BookingSource.OTHER], color: '#94a3b8' },
    ];

    // Room Type Data
    const roomTypeData = ROOM_TYPES.map((type, index) => ({
        name: type,
        revenue: typeRevenue[type] || 0,
        fill: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#f43f5e'][index % 5]
    })).sort((a,b) => b.revenue - a.revenue);

    return {
        trend: days,
        channels: channelData,
        roomTypes: roomTypeData,
        kpi: {
            totalRevenue: totalRevenuePeriod,
            adr,
            revpar,
            avgOccupancy
        }
    };
  }, [history, rooms]);

  const KPICard = ({ title, value, subtext, icon: Icon, colorClass }: any) => (
      <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex items-start justify-between hover:shadow-md transition-shadow">
          <div>
              <p className="text-gray-500 text-sm font-medium mb-1">{title}</p>
              <h3 className="text-2xl font-bold text-gray-800">{value}</h3>
              {subtext && <p className={`text-xs mt-2 ${colorClass} font-medium`}>{subtext}</p>}
          </div>
          <div className={`p-3 rounded-lg ${colorClass} bg-opacity-10`}>
              <Icon size={24} className={colorClass.replace('text-', 'stroke-')} />
          </div>
      </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center justify-between">
            <div>
                <h2 className="text-2xl font-bold text-gray-800">经营数据报表</h2>
                <p className="text-sm text-gray-500 mt-1">基于实时入住与历史归档数据 (近7日)</p>
            </div>
            <div className="flex bg-white border border-gray-200 rounded-lg p-1">
                <button className="px-4 py-1.5 text-sm font-medium bg-blue-50 text-blue-700 rounded-md shadow-sm">近7天</button>
                <button disabled className="px-4 py-1.5 text-sm font-medium text-gray-400 cursor-not-allowed">近30天</button>
            </div>
        </div>

        {/* KPI Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard 
                title="总营收 (Revenue)" 
                value={`¥${dashboardData.kpi.totalRevenue.toLocaleString()}`} 
                subtext="周期内累计"
                icon={DollarSign}
                colorClass="text-emerald-600"
            />
             <KPICard 
                title="平均房价 (ADR)" 
                value={`¥${dashboardData.kpi.adr}`} 
                subtext="已售客房均价"
                icon={CreditCard}
                colorClass="text-blue-600"
            />
             <KPICard 
                title="平均出租率 (OCC)" 
                value={`${dashboardData.kpi.avgOccupancy}%`} 
                subtext={dashboardData.kpi.avgOccupancy > 80 ? "运营状态极佳" : "仍有提升空间"}
                icon={Users}
                colorClass="text-rose-500"
            />
             <KPICard 
                title="单房收益 (RevPAR)" 
                value={`¥${dashboardData.kpi.revpar}`} 
                subtext="每间可供房收入"
                icon={TrendingUp}
                colorClass="text-amber-500"
            />
        </div>

        {/* Main Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Trend Chart (Takes up 2 columns) */}
            <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                        <TrendingUp size={18} className="text-blue-500" />
                        营收走势 & 入住率
                    </h3>
                </div>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={dashboardData.trend} margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} />
                            <YAxis yAxisId="left" tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} unit="¥" />
                            <YAxis yAxisId="right" orientation="right" tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} unit="%" />
                            <Tooltip 
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            />
                            <Legend />
                            <Bar yAxisId="left" dataKey="revenue" name="营收(¥)" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={30} />
                            <Line yAxisId="right" type="monotone" dataKey="occupancy" name="入住率(%)" stroke="#f43f5e" strokeWidth={3} dot={{r: 4, strokeWidth: 2, fill: '#fff'}} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Channel Pie Chart */}
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <PieIcon size={18} className="text-amber-500" />
                    渠道收入占比
                </h3>
                {dashboardData.channels.every(c => c.value === 0) ? (
                     <div className="h-60 flex items-center justify-center text-gray-400 text-sm">暂无数据</div>
                ) : (
                <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={dashboardData.channels}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                            >
                                {dashboardData.channels.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(value: number) => `¥${value.toLocaleString()}`} />
                            <Legend verticalAlign="bottom" height={36}/>
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                )}
                <div className="mt-4 space-y-2">
                    {dashboardData.channels.map((channel) => (
                        <div key={channel.name} className="flex justify-between items-center text-sm">
                            <span className="flex items-center gap-2 text-gray-600">
                                <span className="w-2 h-2 rounded-full" style={{backgroundColor: channel.color}}></span>
                                {channel.name}
                            </span>
                            <span className="font-bold text-gray-800">¥{channel.value.toLocaleString()}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>

        {/* Room Type Performance */}
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                <CalendarRange size={18} className="text-emerald-500" />
                各房型收益贡献排行
            </h3>
            <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardData.roomTypes} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={80} tick={{fontSize: 12}} />
                        <Tooltip cursor={{fill: 'transparent'}} formatter={(value: number) => `¥${value.toLocaleString()}`} />
                        <Bar dataKey="revenue" radius={[0, 4, 4, 0]} barSize={20}>
                            {dashboardData.roomTypes.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    </div>
  );
};