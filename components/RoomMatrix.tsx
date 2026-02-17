import React, { useMemo } from 'react';
import { Room, RoomStatus, BookingSource } from '../types';
import { Calendar, User, LogOut, Wrench } from 'lucide-react';

interface RoomMatrixProps {
  rooms: Room[];
  startDate?: string; // Optional start date for the matrix
}

export const RoomMatrix: React.FC<RoomMatrixProps> = ({ rooms, startDate }) => {
  // Generate next 7 days based on startDate or Today
  const dates = useMemo(() => {
    const days = [];
    const baseDate = startDate ? new Date(startDate) : new Date();
    
    // Ensure we are working with clean dates (no time component issues)
    // If startDate string is YYYY-MM-DD, new Date(str) might be UTC. 
    // We adjust for timezone offset if it came from the date picker (which is local YYYY-MM-DD)
    // Actually, simpler to just use the string parts to construct the date to avoid UTC shifts
    if (startDate) {
        const [y, m, d] = startDate.split('-').map(Number);
        baseDate.setFullYear(y, m - 1, d);
    }
    
    // Helper to check if a date is "today" (real today)
    const realToday = new Date().toISOString().split('T')[0];

    for (let i = 0; i < 7; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      
      const offset = d.getTimezoneOffset() * 60000;
      const dateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
      
      const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      
      days.push({
        fullDate: dateStr,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        weekDay: weekDays[d.getDay()],
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        isToday: dateStr === realToday
      });
    }
    return days;
  }, [startDate]);

  const getCellStatus = (room: Room, dateStr: string) => {
    // 0. Maintenance active check
    if (room.status === RoomStatus.MAINTENANCE) {
        // Assume maintenance blocks all future dates until cleared manually
        // Since we don't have maintenance end dates in this simple model, we block all
        return { type: 'MAINTENANCE', note: room.notes };
    }

    // 1. If room is actively occupied/reserved with a guest
    if ((room.status === RoomStatus.OCCUPIED || room.status === RoomStatus.RESERVED) && room.currentGuest) {
        const checkIn = room.currentGuest.checkInDate;
        const checkOut = room.currentGuest.checkOutDate;

        if (checkIn && checkOut) {
            if (dateStr >= checkIn && dateStr < checkOut) {
                const isStart = dateStr === checkIn;
                const d = new Date(dateStr);
                d.setDate(d.getDate() + 1);
                const offset = d.getTimezoneOffset() * 60000;
                const nextDayStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
                const isLastNight = nextDayStr === checkOut;

                return {
                    type: 'STAY',
                    source: room.source,
                    guest: room.currentGuest.name,
                    isStart,
                    isLastNight
                };
            }
            
            // Highlight checkout day
            if (dateStr === checkOut) {
                 return { type: 'CHECKOUT', source: room.source };
            }
        }
    }

    // 2. If it's TODAY (Real Today) and the room is Dirty
    // Only show dirty status if the column corresponds to the actual current day.
    const realToday = new Date().toISOString().split('T')[0];
    if (dateStr === realToday && room.status === RoomStatus.DIRTY) {
        return { type: 'DIRTY' };
    }

    return null;
  };

  const getSourceColor = (source?: BookingSource) => {
      switch(source) {
          case BookingSource.MEITUAN: return 'bg-yellow-100 border-yellow-300 text-yellow-800';
          case BookingSource.CTRIP: return 'bg-blue-100 border-blue-300 text-blue-800';
          default: return 'bg-rose-100 border-rose-300 text-rose-800'; // Offline/Occupied
      }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col h-full">
      {/* Legend Header */}
      <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 flex-shrink-0">
        <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <Calendar className="text-indigo-500" size={20} />
            未来7天房态 ({dates[0].fullDate} 起)
        </h3>
        <div className="flex gap-4 text-sm">
            <div className="flex items-center gap-1.5"><span className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded"></span> 美团</div>
            <div className="flex items-center gap-1.5"><span className="w-4 h-4 bg-blue-100 border border-blue-300 rounded"></span> 携程</div>
            <div className="flex items-center gap-1.5"><span className="w-4 h-4 bg-rose-100 border border-rose-300 rounded"></span> 线下/在住</div>
             <div className="flex items-center gap-1.5"><span className="w-4 h-4 bg-slate-200 border border-slate-300 rounded"></span> 维修</div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative flex flex-col">
        {/* Table Header */}
        <div className="grid grid-cols-[100px_repeat(7,1fr)] bg-gray-50 border-b border-gray-200 flex-shrink-0 overflow-y-scroll scrollbar-hide" style={{ paddingRight: '10px' }}> {/* Padding compensation for scrollbar */}
            <div className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center justify-center border-r border-gray-200 bg-gray-100">
                房号
            </div>
            {dates.map(d => (
                <div key={d.fullDate} className={`p-3 text-center border-r border-gray-100 ${d.isToday ? 'bg-blue-50/50' : ''}`}>
                    <div className={`text-sm font-bold ${d.isWeekend ? 'text-rose-500' : 'text-gray-700'}`}>{d.weekDay}</div>
                    <div className="text-xs text-gray-500">{d.label}</div>
                    {d.isToday && <div className="text-[10px] text-blue-500 font-bold mt-1">今天</div>}
                </div>
            ))}
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 custom-scrollbar">
            {rooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                    <Calendar size={48} className="mb-2 opacity-20" />
                    <p>没有符合条件的房间</p>
                </div>
            ) : (
                <div className="divide-y divide-gray-100">
                    {rooms.map(room => (
                        <div key={room.id} className="grid grid-cols-[100px_repeat(7,1fr)] hover:bg-gray-50 transition-colors">
                            {/* Room Number Column */}
                            <div className="p-2 border-r border-gray-200 bg-white font-bold text-gray-700 text-sm flex flex-col items-center justify-center sticky left-0 z-10 shadow-[4px_0_10px_-5px_rgba(0,0,0,0.1)]">
                                {room.number}
                                <span className="text-[10px] text-gray-400 font-normal mt-0.5 px-2 py-0.5 bg-gray-50 rounded-full">
                                    {room.type.substring(0, 2)}
                                </span>
                            </div>

                            {/* Date Columns */}
                            {dates.map(d => {
                                const status = getCellStatus(room, d.fullDate);
                                
                                return (
                                    <div key={d.fullDate} className={`p-1.5 border-r border-gray-100 h-20 relative ${d.isToday ? 'bg-blue-50/10' : ''}`}>
                                        {status?.type === 'STAY' && (
                                            <div className={`w-full h-full rounded-lg border text-xs p-2 flex flex-col justify-center shadow-sm overflow-hidden transition-transform hover:scale-[1.02] cursor-default ${getSourceColor(status.source)}`}>
                                                <div className="font-bold truncate flex items-center gap-1.5 text-sm">
                                                    {status.isStart && <User size={12} />}
                                                    {status.guest}
                                                </div>
                                                <div className="text-[10px] opacity-80 mt-1 truncate">
                                                    {status.isStart ? '入住' : status.isLastNight ? '续住 (明退)' : '续住'}
                                                </div>
                                            </div>
                                        )}

                                        {status?.type === 'CHECKOUT' && (
                                            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100/50 rounded-lg border border-dashed border-gray-300 text-gray-400">
                                                <LogOut size={14} className="mb-1" />
                                                <span className="text-[10px]">退房日</span>
                                            </div>
                                        )}

                                        {status?.type === 'DIRTY' && (
                                            <div className="w-full h-full bg-amber-50 border border-amber-200 rounded-lg flex flex-col items-center justify-center text-amber-700">
                                                <span className="w-2 h-2 rounded-full bg-amber-500 mb-1"></span>
                                                <span className="text-xs font-bold">脏房</span>
                                            </div>
                                        )}

                                        {status?.type === 'MAINTENANCE' && (
                                            <div className="w-full h-full bg-slate-100 border border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-400 cursor-not-allowed">
                                                <Wrench size={14} className="mb-1" />
                                                <span className="text-[10px]">停用维修</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};