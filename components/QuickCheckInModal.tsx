import React, { useState, useMemo, useEffect } from 'react';
import { Room, RoomStatus, BookingSource } from '../types';
import { ROOM_TYPES, HOLIDAYS } from '../constants';
import { X, Zap, CheckCircle, AlertCircle, Calendar, FileText, Clock, Bed, Sparkles, LogOut } from 'lucide-react';

interface QuickCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: Room[];
  onCheckIn: (roomId: string, guestName: string, source: BookingSource, notes: string, checkOutDate?: string, checkInDate?: string) => void;
  initialDate?: string;
}

export const QuickCheckInModal: React.FC<QuickCheckInModalProps> = ({ isOpen, onClose, rooms, onCheckIn, initialDate }) => {
  const [guestName, setGuestName] = useState('');
  const [selectedType, setSelectedType] = useState(ROOM_TYPES[0]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [source, setSource] = useState<BookingSource>(BookingSource.OFFLINE);
  const [notes, setNotes] = useState('');
  
  // Date State - Use local time ISO string to avoid UTC offset issues
  const getLocalISOString = (d: Date) => {
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
  };

  // Initialize with initialDate or Today
  const [checkInDate, setCheckInDate] = useState(initialDate || getLocalISOString(new Date()));
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const start = initialDate ? new Date(initialDate) : new Date();
    start.setDate(start.getDate() + 1); // Default to next day
    return getLocalISOString(start);
  });

  // Sync with prop when it changes (and modal is open)
  useEffect(() => {
      if (isOpen && initialDate) {
          setCheckInDate(initialDate);
          const d = new Date(initialDate);
          d.setDate(d.getDate() + 1);
          setCheckOutDate(getLocalISOString(d));
      } else if (isOpen && !initialDate) {
          // Reset to today if no specific date passed
          const today = getLocalISOString(new Date());
          setCheckInDate(today);
          const d = new Date();
          d.setDate(d.getDate() + 1);
          setCheckOutDate(getLocalISOString(d));
      }
  }, [isOpen, initialDate]);

  const [activeTab, setActiveTab] = useState<'form' | 'forecast'>('form');

  // Filter available rooms of the selected type based on Date Overlaps
  const availableRooms = useMemo(() => {
    return rooms.filter(r => {
        // 1. Must match selected type
        if (r.type !== selectedType) return false;

        // 2. Must not be in Maintenance
        if (r.status === RoomStatus.MAINTENANCE) return false;

        // 3. Time-based Availability Check
        // Interval A (Target): [checkInDate, checkOutDate)
        const targetStart = checkInDate;
        const targetEnd = checkOutDate;

        // Check conflict with Current Guest (Interval B)
        if (r.currentGuest && r.currentGuest.checkInDate && r.currentGuest.checkOutDate) {
            const guestStart = r.currentGuest.checkInDate;
            const guestEnd = r.currentGuest.checkOutDate;
            
            // Overlap Condition: StartA < EndB && StartB < EndA
            // Overlap means the room is BUSY. We want rooms that are NOT busy.
            if (targetStart < guestEnd && guestStart < targetEnd) {
                return false; // Conflict found
            }
        }

        // Check conflict with Reservations (Interval C...)
        if (r.reservations && r.reservations.length > 0) {
            const hasConflict = r.reservations.some(res => {
                const resStart = res.checkInDate;
                const resEnd = res.checkOutDate;
                return targetStart < resEnd && resStart < targetEnd;
            });
            if (hasConflict) return false; // Conflict found
        }

        return true;
    });
  }, [rooms, selectedType, checkInDate, checkOutDate]);

  // Effect to default to first available room when type or list changes
  useEffect(() => {
    if (availableRooms.length > 0) {
        // Only auto-select if current selection is not in the new available list
        if (!selectedRoomId || !availableRooms.find(r => r.id === selectedRoomId)) {
            setSelectedRoomId(availableRooms[0].id);
        }
    } else {
        setSelectedRoomId(null);
    }
  }, [availableRooms, selectedRoomId]);

  // Calculate nights
  const nights = useMemo(() => {
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    return diffDays > 0 ? diffDays : 0;
  }, [checkInDate, checkOutDate]);

  // Generate next 7 days for forecast
  const next7Days = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        
        // Use local date string for holiday lookup
        const offset = d.getTimezoneOffset() * 60000;
        const dateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
        
        days.push({
            label: `${d.getMonth() + 1}/${d.getDate()}`,
            dateObj: d,
            isWeekend: d.getDay() === 0 || d.getDay() === 6,
            holiday: HOLIDAYS[dateStr]
        });
    }
    return days;
  }, []);

  // Calculate availability for the table
  const getAvailabilityCount = (type: string, dayIndex: number) => {
    // Determine the date for this column
    const d = new Date();
    d.setDate(d.getDate() + dayIndex);
    const offset = d.getTimezoneOffset() * 60000;
    const dateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
    const nextDateStr = new Date(d.getTime() - offset + 86400000).toISOString().split('T')[0];

    // Count rooms available on this specific date
    return rooms.filter(r => {
        if (r.type !== type) return false;
        if (r.status === RoomStatus.MAINTENANCE) return false;
        
        // Check occupation for this specific 24h slot
        const targetStart = dateStr;
        const targetEnd = nextDateStr;

        if (r.currentGuest && r.currentGuest.checkInDate && r.currentGuest.checkOutDate) {
             if (targetStart < r.currentGuest.checkOutDate && r.currentGuest.checkInDate < targetEnd) return false;
        }

        if (r.reservations) {
            if (r.reservations.some(res => targetStart < res.checkOutDate && res.checkInDate < targetEnd)) return false;
        }

        return true;
    }).length;
  };

  const handleCheckInDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = e.target.value;
    setCheckInDate(newDate);
    
    // Auto-adjust checkout if it becomes invalid (<= new checkin)
    if (newDate >= checkOutDate) {
        const d = new Date(newDate);
        d.setDate(d.getDate() + 1);
        setCheckOutDate(getLocalISOString(d));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId) return;

    // Pass explicit checkInDate and checkOutDate
    onCheckIn(selectedRoomId, guestName, source, notes, checkOutDate, checkInDate);
    
    // Close and reset basic fields
    onClose();
    setGuestName('');
    setNotes('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4">
      <div className="bg-white w-full max-w-5xl h-[92vh] md:h-auto md:max-h-[90vh] rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row animate-in slide-in-from-bottom-10 md:slide-in-from-bottom-0 md:zoom-in duration-200">
        
        {/* MOBILE HEADER & TABS */}
        <div className="md:hidden bg-gradient-to-r from-blue-600 to-blue-500 p-4 shrink-0">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Zap className="fill-yellow-400 text-yellow-400" size={20} />
                    快速入住
                </h2>
                <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10">
                    <X size={24} />
                </button>
            </div>
            <div className="flex p-1 bg-black/20 rounded-lg backdrop-blur-sm">
                <button onClick={() => setActiveTab('form')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 ${activeTab === 'form' ? 'bg-white text-blue-700 shadow-sm' : 'text-blue-100 hover:bg-white/10'}`}>
                    <FileText size={16} /> 填写信息
                </button>
                <button onClick={() => setActiveTab('forecast')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 ${activeTab === 'forecast' ? 'bg-white text-blue-700 shadow-sm' : 'text-blue-100 hover:bg-white/10'}`}>
                    <Calendar size={16} /> 房态预测
                </button>
            </div>
        </div>

        {/* LEFT PANEL: FORM */}
        <div className={`${activeTab === 'form' ? 'flex' : 'hidden'} md:flex w-full md:w-2/5 bg-slate-50 md:border-r border-gray-200 flex-col h-full overflow-hidden`}>
            <div className="hidden md:block bg-gradient-to-r from-blue-600 to-blue-500 p-6 shrink-0">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Zap className="fill-yellow-400 text-yellow-400" size={24} />
                    快速入住
                </h2>
                <p className="text-blue-100 text-xs mt-1">Quick Check-in</p>
            </div>

            <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-5 flex-1 overflow-y-auto">
                {/* Room Type Selection */}
                <div className="space-y-3">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">选择房型</label>
                        <select 
                            value={selectedType} 
                            onChange={e => setSelectedType(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base"
                        >
                            {ROOM_TYPES.map(type => (
                                <option key={type} value={type}>{type}</option>
                            ))}
                        </select>
                    </div>

                    {/* Manual Room Picker */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <label className="text-sm font-medium text-gray-700">选择房间号</label>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${availableRooms.length > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                {availableRooms.length > 0 ? `可选 ${availableRooms.length} 间` : '无可用房间'}
                            </span>
                        </div>
                        
                        {availableRooms.length > 0 ? (
                            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-1 bg-white border border-gray-200 rounded-xl">
                                {availableRooms.map(room => {
                                    // Visual hints for room state even if available
                                    const isDirty = room.status === RoomStatus.DIRTY;
                                    const isCheckingOut = room.status === RoomStatus.OCCUPIED; // If it appears here, it means checkin >= guestEnd (available)
                                    
                                    return (
                                        <button
                                            key={room.id}
                                            type="button"
                                            onClick={() => setSelectedRoomId(room.id)}
                                            className={`relative py-2 text-sm font-bold rounded-lg border transition-all flex flex-col items-center justify-center ${
                                                selectedRoomId === room.id 
                                                ? 'bg-blue-600 border-blue-600 text-white shadow-md' 
                                                : 'bg-white border-gray-200 text-gray-600 hover:border-blue-400 hover:text-blue-500'
                                            }`}
                                        >
                                            {room.number}
                                            {/* Status indicators */}
                                            {isDirty && (
                                                <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 ${selectedRoomId === room.id ? 'border-blue-600' : 'border-white'}`} title="脏房"></span>
                                            )}
                                            {isCheckingOut && (
                                                 <span className={`absolute -top-1 -right-1 flex h-2.5 w-2.5`}>
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                                    <span className={`relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border-2 ${selectedRoomId === room.id ? 'border-blue-600' : 'border-white'}`} title="今日预离"></span>
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="py-4 text-center border-2 border-dashed border-gray-200 rounded-xl bg-white">
                                <AlertCircle size={20} className="mx-auto text-rose-400 mb-1" />
                                <p className="text-xs text-gray-400">该时段无空闲房间</p>
                            </div>
                        )}
                        <div className="flex gap-4 mt-2 justify-end">
                            <div className="flex items-center gap-1 text-[10px] text-gray-400">
                                <span className="w-2 h-2 rounded-full bg-amber-500"></span> 待打扫
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-gray-400">
                                <span className="w-2 h-2 rounded-full bg-rose-500"></span> 今日预离
                            </div>
                        </div>
                    </div>
                </div>

                {/* Dates Section */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">入住日期</label>
                        <input type="date" value={checkInDate} onChange={handleCheckInDateChange} className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">退房日期</label>
                        <input type="date" min={checkInDate} value={checkOutDate} onChange={e => setCheckOutDate(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base" />
                    </div>
                </div>

                {/* Nights Indicator */}
                <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 p-3 rounded-lg border border-blue-100">
                    <Clock size={16} />
                    <span className="font-bold">共 {nights} 晚</span>
                    <span className="text-blue-400 text-[10px] ml-auto">计算规则：按自然日计算</span>
                </div>

                {/* Guest Info */}
                <div className="space-y-3 pt-1">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">客人姓名</label>
                        <input type="text" required value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="输入客人姓名" className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">平台渠道 (来源)</label>
                        <select value={source} onChange={e => setSource(e.target.value as BookingSource)} className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base">
                            <option value={BookingSource.OFFLINE}>线下/散客</option>
                            <option value={BookingSource.MEITUAN}>美团</option>
                            <option value={BookingSource.CTRIP}>携程</option>
                            <option value={BookingSource.OTHER}>其他</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">备注 / 说明</label>
                        <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="支付详情、特殊要求..." rows={1} className="w-full border border-gray-300 rounded-lg px-3 py-3 md:py-2 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-base" />
                    </div>
                </div>

                {/* Footer Button */}
                <div className="pt-2 sticky bottom-0 bg-slate-50 md:static pb-safe">
                    <button 
                        type="submit" 
                        disabled={!selectedRoomId || nights <= 0}
                        className="w-full bg-blue-600 text-white py-3.5 md:py-3 rounded-xl md:rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex justify-center items-center gap-2 shadow-lg md:shadow-none"
                    >
                        <Zap size={18} />
                        确认入住
                    </button>
                </div>
            </form>
        </div>

        {/* RIGHT PANEL: FORECAST TABLE */}
        <div className={`${activeTab === 'forecast' ? 'flex' : 'hidden'} md:flex w-full md:w-3/5 bg-white flex-col h-full overflow-hidden`}>
            <div className="hidden md:flex p-4 border-b border-gray-100 justify-between items-center shrink-0">
                 <h3 className="font-bold text-gray-800 flex items-center gap-2">
                    <Calendar className="text-blue-500" size={20} />
                    房态库存预测 (未来7天)
                 </h3>
                 <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={24} /></button>
            </div>
            
            <div className="p-0 md:p-4 overflow-auto flex-1 bg-white">
                <table className="w-full text-sm border-collapse">
                    <thead className="sticky top-0 bg-white shadow-sm z-10">
                        <tr className="bg-gray-50 border-b border-gray-200">
                            <th className="p-3 text-left text-gray-500 font-medium whitespace-nowrap">房型</th>
                            <th className="p-3 text-center text-gray-500 font-medium w-16 whitespace-nowrap">总房</th>
                            {next7Days.map((d, i) => (
                                <th key={i} className={`p-3 text-center font-medium min-w-[60px] ${i===0 ? 'text-blue-600 bg-blue-50' : 'text-gray-600'}`}>
                                    <div className="flex flex-col items-center">
                                        <div className="text-xs uppercase">{d.label}</div>
                                        {d.holiday ? (
                                             <div className="text-[10px] text-white bg-red-500 px-1 rounded mt-0.5 scale-90">{d.holiday}</div>
                                        ) : d.isWeekend ? (
                                            <div className="text-[10px] text-rose-400 mt-0.5">周末</div>
                                        ) : null}
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {ROOM_TYPES.map(type => {
                             const total = rooms.filter(r => r.type === type).length;
                             return (
                                <tr key={type} className={`hover:bg-gray-50 transition-colors ${selectedType === type ? 'bg-blue-50/30' : ''}`}>
                                    <td className="p-3 font-medium text-gray-800 whitespace-nowrap">{type}</td>
                                    <td className="p-3 text-center text-gray-500">{total}</td>
                                    {next7Days.map((d, i) => {
                                        const count = getAvailabilityCount(type, i);
                                        let colorClass = "bg-emerald-100 text-emerald-800";
                                        if (count === 0) colorClass = "bg-rose-100 text-rose-800";
                                        else if (count < 3) colorClass = "bg-amber-100 text-amber-800";
                                        return (
                                            <td key={i} className={`p-2 text-center ${i===0 ? 'bg-blue-50/50' : ''}`}>
                                                <div className={`w-8 h-8 mx-auto flex items-center justify-center rounded-lg font-bold text-xs ${colorClass}`}>
                                                    {count}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                             );
                        })}
                    </tbody>
                </table>
                <div className="p-4 bg-blue-50/50 border-t border-blue-100 text-xs text-blue-600 flex items-start gap-2 m-4 rounded-xl">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <p>提示：房量预测仅基于当前系统预订。左侧手动选择房间已根据选择的日期范围过滤，仅显示该时段可用的房间。</p>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};