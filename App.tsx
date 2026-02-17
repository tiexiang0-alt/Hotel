import React, { useState, useMemo, useEffect } from 'react';
import { INITIAL_ROOMS, ROOM_TYPES, BASE_PRICES, HOLIDAY_RANGES } from './constants';
import { Room, RoomStatus, BookingSource, LogEntry, BookingHistoryItem, Reservation } from './types';
import { RoomCard } from './components/RoomCard';
import { RoomActionModal } from './components/RoomActionModal';
import { QuickCheckInModal } from './components/QuickCheckInModal';
import { PriceManagementModal } from './components/PriceManagementModal';
import { StatsBoard } from './components/StatsBoard';
import { RoomMatrix } from './components/RoomMatrix';
import { RevenueDashboard } from './components/RevenueDashboard'; 
import { LayoutGrid, List, RotateCcw, Search, Zap, BedDouble, DollarSign, CalendarDays, Hotel, Calendar, BellRing, PieChart } from 'lucide-react';

export default function App() {
  // Global Date State
  const getTodayStr = () => {
    const d = new Date();
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
  };
  
  const [selectedDate, setSelectedDate] = useState(getTodayStr());

  // Initialize Rooms
  const [rooms, setRooms] = useState<Room[]>(() => {
    try {
      const saved = localStorage.getItem('hotel_rooms');
      // Use saved rooms if they exist, otherwise use the clean INITIAL_ROOMS
      const parsed = saved ? JSON.parse(saved) : INITIAL_ROOMS;
      // Ensure reservations array exists for legacy data
      return parsed.map((r: Room) => ({ ...r, reservations: r.reservations || [] }));
    } catch (e) {
      return INITIAL_ROOMS;
    }
  });

  // Initialize History (Clean start, no mocks)
  const [history, setHistory] = useState<BookingHistoryItem[]>(() => {
    try {
        const saved = localStorage.getItem('hotel_history');
        return saved ? JSON.parse(saved) : [];
    } catch (e) {
        return [];
    }
  });

  // --- Automatic Date Synchronization (Rollover) ---
  useEffect(() => {
    const today = getTodayStr();
    let hasChanges = false;
    const newHistoryItems: BookingHistoryItem[] = [];

    const updatedRooms = rooms.map(room => {
        // If room is OCCUPIED but checkout date is in the PAST
        if (room.status === RoomStatus.OCCUPIED && room.currentGuest && room.currentGuest.checkOutDate) {
            if (room.currentGuest.checkOutDate < today) {
                hasChanges = true;
                
                // 1. Archive to History
                newHistoryItems.push({
                    id: Date.now() + Math.random().toString(),
                    roomNumber: room.number,
                    type: room.type,
                    source: room.source || BookingSource.OFFLINE,
                    price: room.price,
                    guestName: room.currentGuest.name,
                    checkInDate: room.currentGuest.checkInDate,
                    checkOutDate: room.currentGuest.checkOutDate
                });

                // 2. Auto-checkout to DIRTY
                return {
                    ...room,
                    status: RoomStatus.DIRTY,
                    currentGuest: undefined,
                    source: undefined,
                    notes: room.notes ? `[系统自动退房] ${room.notes}` : '[系统自动退房]'
                };
            }
        }
        return room;
    });

    if (hasChanges) {
        console.log("Auto-synced rooms and archived history.");
        setRooms(updatedRooms);
        setHistory(prev => [...prev, ...newHistoryItems]);
    }
  }, []); // Run on mount
  
  // Initialize Prices
  const [currentPrices, setCurrentPrices] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('hotel_base_prices');
      return saved ? JSON.parse(saved) : BASE_PRICES;
    } catch (e) {
      return BASE_PRICES;
    }
  });

  // Track Last Price Update
  const [lastPriceUpdateTime, setLastPriceUpdateTime] = useState<number>(() => {
    try {
        const saved = localStorage.getItem('hotel_last_price_update');
        return saved ? parseInt(saved) : 0;
    } catch (e) {
        return 0;
    }
  });

  // Initialize Logs
  const [logs, setLogs] = useState<LogEntry[]>(() => {
    try {
      const saved = localStorage.getItem('hotel_logs');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isQuickCheckInOpen, setIsQuickCheckInOpen] = useState(false);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [filter, setFilter] = useState<'ALL' | RoomStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [currentView, setCurrentView] = useState<'dashboard' | 'matrix' | 'revenue'>('dashboard');

  // --- Persistence Effects ---
  useEffect(() => { localStorage.setItem('hotel_rooms', JSON.stringify(rooms)); }, [rooms]);
  useEffect(() => { localStorage.setItem('hotel_base_prices', JSON.stringify(currentPrices)); }, [currentPrices]);
  useEffect(() => { localStorage.setItem('hotel_last_price_update', lastPriceUpdateTime.toString()); }, [lastPriceUpdateTime]);
  useEffect(() => { localStorage.setItem('hotel_logs', JSON.stringify(logs)); }, [logs]);
  useEffect(() => { localStorage.setItem('hotel_history', JSON.stringify(history)); }, [history]);

  // --- Holiday Reminder Logic ---
  const activeHolidayReminder = useMemo(() => {
    const current = new Date(selectedDate);
    const timeValue = current.getTime();

    for (const h of HOLIDAY_RANGES) {
        const start = new Date(h.start);
        const end = new Date(h.end);
        const reminderStart = new Date(start);
        reminderStart.setDate(start.getDate() - 7);
        if (timeValue >= reminderStart.getTime() && timeValue <= end.getTime()) {
            if (lastPriceUpdateTime < reminderStart.getTime()) {
                return h;
            }
        }
    }
    return null;
  }, [selectedDate, lastPriceUpdateTime]);

  // --- Derived State ---
  const todayStr = getTodayStr();
  const isViewingToday = selectedDate === todayStr;

  const projectedRooms = useMemo(() => {
    return rooms.map(room => {
        const pRoom = { ...room };
        
        // 1. If viewing TODAY, respect physical status (Maintenance/Dirty/Occupied)
        if (isViewingToday) {
             if (room.status === RoomStatus.MAINTENANCE || room.status === RoomStatus.DIRTY) {
                 return pRoom; 
             }
             if (room.status === RoomStatus.OCCUPIED) {
                 return pRoom;
             }
        }

        // 2. Project status based on Dates (Guest Stays & Reservations)
        let calculatedStatus = RoomStatus.AVAILABLE;
        let calculatedGuest = undefined;
        let calculatedSource = undefined;

        // A. Check Active Stays (Occupied/Reserved in DB)
        // Only if the stay covers the selected date
        if (room.currentGuest && (room.status === RoomStatus.OCCUPIED || room.status === RoomStatus.RESERVED)) {
            const { checkInDate, checkOutDate } = room.currentGuest;
            if (checkInDate && checkOutDate) {
                if (selectedDate >= checkInDate && selectedDate < checkOutDate) {
                    calculatedStatus = RoomStatus.OCCUPIED;
                    calculatedGuest = room.currentGuest;
                    calculatedSource = room.source;
                } else if (selectedDate === checkOutDate && !isViewingToday) {
                    // Future checkout day shows as Dirty/Available
                    calculatedStatus = RoomStatus.DIRTY; 
                }
            }
        }

        // B. Check Reservations
        // Only if we haven't found an active stay for this date
        if (calculatedStatus === RoomStatus.AVAILABLE && room.reservations) {
            const res = room.reservations.find(r => 
                selectedDate >= r.checkInDate && selectedDate < r.checkOutDate
            );
            if (res) {
                calculatedStatus = RoomStatus.RESERVED;
                calculatedGuest = {
                    name: res.guestName,
                    phone: res.phone,
                    checkInDate: res.checkInDate,
                    checkOutDate: res.checkOutDate
                };
                calculatedSource = res.source;
            }
        }

        pRoom.status = calculatedStatus;
        pRoom.currentGuest = calculatedGuest;
        pRoom.source = calculatedSource;
        return pRoom;
    });
  }, [rooms, selectedDate, isViewingToday]);

  const filteredRooms = useMemo(() => {
    return projectedRooms.filter(room => {
      const matchesFilter = filter === 'ALL' || room.status === filter;
      const matchesSearch = room.number.includes(searchQuery) || 
                            room.currentGuest?.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [projectedRooms, filter, searchQuery]);

  const availableRoomsForSwap = useMemo(() => {
      // Only show available (clean) rooms for swapping
      return rooms.filter(r => r.status === RoomStatus.AVAILABLE);
  }, [rooms]);

  // --- Actions ---

  const handleReserve = (roomId: string, reservation: Reservation) => {
      setRooms(prev => prev.map(room => {
          if (room.id === roomId) {
              return {
                  ...room,
                  reservations: [...(room.reservations || []), reservation]
              };
          }
          return room;
      }));
      addLog(roomId, 'RESERVE', `新增预订: ${reservation.guestName} (${reservation.checkInDate})`);
  };

  const handleCheckIn = (roomId: string, guestName: string, source: BookingSource, notes: string, checkOutDate?: string, checkInDate?: string) => {
    if (!isViewingToday) {
        if(!confirm(`您正在查看未来日期 (${selectedDate})，确认要办理今日操作吗？`)) return;
        setSelectedDate(todayStr); 
    }

    setRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        if (guestName === "维修中") {
            return {
                ...room,
                status: RoomStatus.MAINTENANCE,
                currentGuest: undefined,
                source: undefined,
                notes: notes,
            };
        }

        let finalCheckOut = checkOutDate;
        if (!finalCheckOut) {
            const tmr = new Date();
            tmr.setDate(tmr.getDate() + 1);
            const offset = tmr.getTimezoneOffset() * 60000;
            finalCheckOut = new Date(tmr.getTime() - offset).toISOString().split('T')[0];
        }

        // Clean up any fulfilled reservations (starting today)
        const cleanReservations = (room.reservations || []).filter(r => r.checkInDate !== (checkInDate || todayStr));

        return {
          ...room,
          status: RoomStatus.OCCUPIED,
          source: source,
          notes: notes,
          currentGuest: {
            name: guestName,
            phone: '',
            checkInDate: checkInDate || todayStr,
            checkOutDate: finalCheckOut
          },
          reservations: cleanReservations
        };
      }
      return room;
    }));
    
    if (guestName === "维修中") {
        addLog(roomId, 'MAINTENANCE', `房间进入维修状态: ${notes}`);
    } else {
        addLog(roomId, 'CHECK_IN', `客人入住: ${guestName} (${source})`);
    }
  };

  const handleCheckOut = (roomId: string) => {
    if (!isViewingToday) {
        if(!confirm(`您正在查看 (${selectedDate})，确认要办理实际退房吗？`)) return;
        setSelectedDate(todayStr);
    }

    setRooms(prev => {
        const targetRoom = prev.find(r => r.id === roomId);
        
        // Save to history before clearing
        if (targetRoom && targetRoom.status === RoomStatus.OCCUPIED && targetRoom.currentGuest) {
            const historyItem: BookingHistoryItem = {
                id: Date.now().toString(),
                roomNumber: targetRoom.number,
                type: targetRoom.type,
                source: targetRoom.source || BookingSource.OFFLINE,
                price: targetRoom.price,
                guestName: targetRoom.currentGuest.name,
                checkInDate: targetRoom.currentGuest.checkInDate,
                // Use todayStr as the actual checkout date for accurate daily tracking
                checkOutDate: todayStr 
            };
            setHistory(h => [...h, historyItem]);
        }

        return prev.map(room => {
            if (room.id === roomId) {
                return {
                ...room,
                status: RoomStatus.DIRTY,
                currentGuest: undefined,
                source: undefined,
                notes: undefined,
                };
            }
            return room;
        });
    });
    addLog(roomId, 'CHECK_OUT', '客人已退房，订单归档');
  };

  const handleChangeRoom = (oldRoomId: string, newRoomId: string) => {
      setRooms(prev => {
          const oldRoom = prev.find(r => r.id === oldRoomId);
          const newRoom = prev.find(r => r.id === newRoomId);

          if (!oldRoom || !newRoom || !oldRoom.currentGuest) return prev;

          // 1. Mark old room as DIRTY
          const updatedOldRoom: Room = {
              ...oldRoom,
              status: RoomStatus.DIRTY,
              currentGuest: undefined,
              source: undefined,
              notes: '换房迁出',
          };

          // 2. Mark new room as OCCUPIED with guest info, preserving its reservations
          const updatedNewRoom: Room = {
              ...newRoom,
              status: RoomStatus.OCCUPIED,
              source: oldRoom.source,
              notes: oldRoom.notes ? `(换房自${oldRoom.number}) ${oldRoom.notes}` : `换房自${oldRoom.number}`,
              currentGuest: { ...oldRoom.currentGuest },
              reservations: newRoom.reservations // Preserve existing reservations of the new room
          };

          return prev.map(r => {
              if (r.id === oldRoomId) return updatedOldRoom;
              if (r.id === newRoomId) return updatedNewRoom;
              return r;
          });
      });
      addLog(oldRoomId, 'CHECK_IN', `客人换房至 ${rooms.find(r => r.id === newRoomId)?.number}`);
  };

  const handleUpdateGuestInfo = (roomId: string, guestName: string, checkOutDate: string, notes: string) => {
      setRooms(prev => prev.map(room => {
          if (room.id === roomId && room.currentGuest) {
              return {
                  ...room,
                  notes: notes,
                  currentGuest: {
                      ...room.currentGuest,
                      name: guestName,
                      checkOutDate: checkOutDate
                  }
              };
          }
          return room;
      }));
      addLog(roomId, 'CHECK_IN', '更新客人信息/续住');
  };

  const handleClean = (roomId: string) => {
    setRooms(prev => prev.map(room => {
        if (room.id === roomId) {
            return { ...room, status: RoomStatus.AVAILABLE, notes: undefined };
        }
        return room;
    }));
    addLog(roomId, 'CLEAN', '房间已打扫 (净房) / 维修结束');
  }

  const handlePriceUpdate = (type: string, newPrice: number) => {
    setCurrentPrices(prev => ({ ...prev, [type]: newPrice }));
    setRooms(prev => prev.map(room => {
        if (room.type === type) return { ...room, price: newPrice };
        return room;
    }));
    addLog('', 'PRICE_UPDATE', `更新 ${type} 基础价为 ¥${newPrice}`);
    setLastPriceUpdateTime(Date.now());
  };

  const addLog = (roomId: string, action: LogEntry['action'], details: string) => {
    const roomNum = rooms.find(r => r.id === roomId)?.number || '--';
    const newLog: LogEntry = {
      id: Date.now().toString(),
      timestamp: new Date().toLocaleTimeString(),
      action,
      roomNumber: roomId ? roomNum : '系统',
      details
    };
    setLogs(prev => [newLog, ...prev].slice(0, 50)); 
  };

  const handleResetSystem = () => {
    if(confirm('确定重置所有数据吗？\n\n这将清除：入住记录、历史报表、房价设置、操作日志。\n\n无法恢复！')) {
        setRooms(INITIAL_ROOMS); // Use the clean initial rooms
        setCurrentPrices(BASE_PRICES);
        setLogs([]);
        setHistory([]); // Clear history
        setLastPriceUpdateTime(0);
        
        localStorage.clear(); // Clear all
        setSelectedDate(todayStr);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row font-sans text-slate-800">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col h-auto md:h-screen sticky top-0 overflow-hidden z-20">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Hotel className="text-blue-400" />
            <span>HotelMaster</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">酒店管理系统 (PMS)</p>
        </div>

        <div className="p-4 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          
          {/* Main Navigation */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">系统视图</div>
            <button 
                onClick={() => setCurrentView('dashboard')}
                className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${currentView === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40' : 'hover:bg-slate-800 text-slate-300'}`}
            >
                <LayoutGrid size={18} />
                <span className="font-medium">前台看板</span>
            </button>
            <button 
                onClick={() => setCurrentView('matrix')}
                className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${currentView === 'matrix' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40' : 'hover:bg-slate-800 text-slate-300'}`}
            >
                <CalendarDays size={18} />
                <span className="font-medium">远期房态</span>
            </button>
            <button 
                onClick={() => setCurrentView('revenue')}
                className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${currentView === 'revenue' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40' : 'hover:bg-slate-800 text-slate-300'}`}
            >
                <PieChart size={18} />
                <span className="font-medium">营收报表</span>
            </button>
          </div>

          {/* Filters - Only show if in dashboard or matrix view */}
          {currentView !== 'revenue' && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">房态筛选</div>
            <button 
                onClick={() => setFilter('ALL')}
                className={`w-full text-left px-4 py-2.5 rounded-lg flex items-center justify-between transition-colors ${filter === 'ALL' ? 'bg-slate-700 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
            >
                <span className="text-sm">全部房间</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-xs opacity-70">{projectedRooms.length}</span>
            </button>
            
            <button 
                onClick={() => setFilter(RoomStatus.AVAILABLE)}
                className={`w-full text-left px-4 py-2.5 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.AVAILABLE ? 'bg-emerald-900/50 text-emerald-400 border border-emerald-800' : 'hover:bg-slate-800 text-slate-400'}`}
            >
                <span className="text-sm">空闲 (净房)</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-xs opacity-70">{projectedRooms.filter(r => r.status === RoomStatus.AVAILABLE).length}</span>
            </button>

            <button 
                onClick={() => setFilter(RoomStatus.OCCUPIED)}
                className={`w-full text-left px-4 py-2.5 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.OCCUPIED ? 'bg-rose-900/50 text-rose-400 border border-rose-800' : 'hover:bg-slate-800 text-slate-400'}`}
            >
                <span className="text-sm">在住</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-xs opacity-70">{projectedRooms.filter(r => r.status === RoomStatus.OCCUPIED).length}</span>
            </button>
            
            <button 
                onClick={() => setFilter(RoomStatus.RESERVED)}
                className={`w-full text-left px-4 py-2.5 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.RESERVED ? 'bg-blue-900/50 text-blue-400 border border-blue-800' : 'hover:bg-slate-800 text-slate-400'}`}
            >
                <span className="text-sm">已预订</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-xs opacity-70">{projectedRooms.filter(r => r.status === RoomStatus.RESERVED).length}</span>
            </button>

            <button 
                onClick={() => setFilter(RoomStatus.MAINTENANCE)}
                className={`w-full text-left px-4 py-2.5 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.MAINTENANCE ? 'bg-slate-600 text-white border border-slate-500' : 'hover:bg-slate-800 text-slate-400'}`}
            >
                <span className="text-sm">维修/停用</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-xs opacity-70">{projectedRooms.filter(r => r.status === RoomStatus.MAINTENANCE).length}</span>
            </button>
          </div>
          )}

          {/* Room Type Inventory Section */}
          <div className="pt-4 border-t border-slate-800">
            <div className="flex items-center gap-2 mb-3 px-1">
                <BedDouble size={14} className="text-slate-500" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">实时剩余 ({selectedDate.substring(5)})</span>
            </div>
            <div className="space-y-3">
                {ROOM_TYPES.map(type => {
                    const available = projectedRooms.filter(r => r.type === type && r.status === RoomStatus.AVAILABLE).length;
                    const total = projectedRooms.filter(r => r.type === type).length;
                    const percentage = total > 0 ? (available / total) * 100 : 0;
                    
                    return (
                        <div key={type} className="group px-3 py-2 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-700">
                            <div className="flex justify-between items-center mb-1.5">
                                <span className="text-xs text-slate-300 truncate pr-2">{type}</span>
                                <span className={`text-xs font-bold font-mono ${available === 0 ? 'text-rose-500' : available < 3 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                    {available} <span className="text-slate-600 font-normal">/ {total}</span>
                                </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                                <div 
                                    className={`h-full rounded-full transition-all duration-500 ${available === 0 ? 'bg-rose-500' : available < 3 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                                    style={{ width: `${percentage}%` }}
                                ></div>
                            </div>
                        </div>
                    )
                })}
            </div>
          </div>
        </div>

        {/* Mini Log Feed */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 hidden md:block">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
            <List size={12} /> 最近动态
          </div>
          <div className="space-y-3 h-48 overflow-y-auto text-xs custom-scrollbar">
            {logs.length === 0 && <p className="text-slate-600 italic">暂无动态。</p>}
            {logs.map(log => (
              <div key={log.id} className="border-l-2 border-slate-700 pl-2">
                <div className="flex justify-between text-slate-400">
                    <span>{log.roomNumber}</span>
                    <span>{log.timestamp}</span>
                </div>
                <div className={`mt-0.5 ${
                    log.action === 'CHECK_IN' ? 'text-blue-400' : 
                    log.action === 'CHECK_OUT' ? 'text-rose-400' : 
                    log.action === 'MAINTENANCE' ? 'text-gray-400' :
                    log.action === 'RESERVE' ? 'text-purple-400' :
                    'text-slate-300'
                }`}>
                    {log.details}
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 bg-slate-50 h-auto md:h-screen overflow-y-auto">
        <div className="p-4 md:p-8 max-w-7xl mx-auto min-h-full flex flex-col">
          
          {/* Header & Search */}
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4 flex-shrink-0">
            <div>
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    {currentView === 'dashboard' ? '前台看板' : currentView === 'matrix' ? '远期房态表' : '营收报表'}
                </h2>
                
                {/* Date Picker Control */}
                {currentView !== 'revenue' && (
                <div className="flex items-center gap-2 mt-1">
                    <div className="relative">
                        <input 
                            type="date" 
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="pl-8 pr-2 py-1 text-sm bg-white border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 font-medium shadow-sm cursor-pointer"
                        />
                        <Calendar size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                    {!isViewingToday && (
                        <button 
                            onClick={() => setSelectedDate(todayStr)}
                            className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 transition-colors"
                        >
                            回今天
                        </button>
                    )}
                </div>
                )}
                {currentView === 'revenue' && (
                    <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
                        统计范围: {new Date(new Date().setDate(new Date().getDate() - 6)).toLocaleDateString()} - {new Date().toLocaleDateString()}
                    </div>
                )}
            </div>
            
            <div className="flex gap-2 w-full md:w-auto items-center">
                <button
                    onClick={() => setIsPriceModalOpen(true)}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-colors"
                >
                    <DollarSign size={18} className="fill-emerald-200" />
                    <span className="hidden sm:inline">房价管理</span>
                    <span className="sm:hidden">房价</span>
                </button>
                <button
                    onClick={() => setIsQuickCheckInOpen(true)}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-colors"
                >
                    <Zap size={18} className="fill-blue-200" />
                    <span className="hidden sm:inline">快速入住</span>
                    <span className="sm:hidden">快速</span>
                </button>
                
                <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input 
                        type="text" 
                        placeholder="搜索房间或客人..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
                    />
                </div>
                <button 
                    onClick={handleResetSystem}
                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600"
                    title="重置系统数据"
                >
                    <RotateCcw size={20} />
                </button>
            </div>
          </div>

          {/* Holiday Price Reminder Banner */}
          {activeHolidayReminder && (
             <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg shadow-sm animate-in slide-in-from-top-4 flex justify-between items-center">
                <div className="flex gap-3">
                    <div className="bg-red-100 p-2 rounded-full h-fit">
                        <BellRing className="text-red-600 animate-pulse" size={24} />
                    </div>
                    <div>
                        <h3 className="font-bold text-red-800 text-lg">
                            {activeHolidayReminder.name} 即将到来 ({activeHolidayReminder.start})
                        </h3>
                        <p className="text-red-600 text-sm">
                            检测到节假日临近，请及时调整房价！提醒将在您更新价格后消失。
                        </p>
                    </div>
                </div>
                <button 
                    onClick={() => setIsPriceModalOpen(true)}
                    className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-bold shadow-md transition-colors whitespace-nowrap"
                >
                    立即改价
                </button>
             </div>
          )}

          {!isViewingToday && currentView === 'dashboard' && !activeHolidayReminder && (
              <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg flex items-center gap-3 animate-in slide-in-from-top-2">
                  <CalendarDays size={20} />
                  <div>
                      <p className="font-bold text-sm">您正在预览未来房态 ({selectedDate})</p>
                      <p className="text-xs opacity-80">当前展示的是基于预订信息的推演状态，并非今日实时状态。</p>
                  </div>
              </div>
          )}

          {/* Conditional Rendering based on View */}
          {currentView === 'dashboard' ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Stats Dashboard - Passing projected rooms and selected date */}
                <StatsBoard rooms={projectedRooms} date={selectedDate} history={history} />

                {/* Room Grid - Showing projected status */}
                <div>
                    <h3 className="text-gray-700 font-semibold mb-4 flex items-center gap-2">
                        房间概览 <span className="text-sm font-normal text-gray-400">({selectedDate})</span>
                    </h3>
                    
                    {filteredRooms.length === 0 ? (
                        <div className="text-center py-20 bg-white rounded-xl border border-gray-200 border-dashed">
                            <p className="text-gray-400">没有符合条件的房间。</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                            {filteredRooms.map(room => (
                            <RoomCard 
                                key={room.id} 
                                room={room} 
                                onClick={(r) => setSelectedRoom(r)} 
                            />
                            ))}
                        </div>
                    )}
                </div>
            </div>
          ) : currentView === 'matrix' ? (
            <div className="flex-1 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-300">
                 <RoomMatrix rooms={rooms} startDate={selectedDate} onRoomClick={(r) => setSelectedRoom(r)} />
            </div>
          ) : (
            <div className="flex-1 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Revenue View: Passed both history and current active rooms for full picture */}
                <RevenueDashboard history={history} rooms={rooms} />
            </div>
          )}

        </div>
      </main>

      {/* Modals */}
      <RoomActionModal 
        room={selectedRoom} 
        availableRooms={availableRoomsForSwap}
        onClose={() => setSelectedRoom(null)}
        onCheckIn={handleCheckIn}
        onCheckOut={handleCheckOut}
        onClean={handleClean}
        onChangeRoom={handleChangeRoom}
        onUpdateInfo={handleUpdateGuestInfo}
        onReserve={handleReserve}
      />
      
      <QuickCheckInModal
        isOpen={isQuickCheckInOpen}
        onClose={() => setIsQuickCheckInOpen(false)}
        rooms={rooms}
        onCheckIn={handleCheckIn}
        initialDate={selectedDate}
      />

      <PriceManagementModal 
        isOpen={isPriceModalOpen}
        onClose={() => setIsPriceModalOpen(false)}
        currentPrices={currentPrices}
        onUpdatePrice={handlePriceUpdate}
      />
    </div>
  );
}