import React, { useState, useMemo } from 'react';
import { INITIAL_ROOMS, ROOM_TYPES, BASE_PRICES } from './constants';
import { Room, RoomStatus, BookingSource, LogEntry } from './types';
import { RoomCard } from './components/RoomCard';
import { RoomActionModal } from './components/RoomActionModal';
import { QuickCheckInModal } from './components/QuickCheckInModal';
import { PriceManagementModal } from './components/PriceManagementModal';
import { StatsBoard } from './components/StatsBoard';
import { LayoutGrid, List, RotateCcw, Search, Zap, BedDouble, DollarSign } from 'lucide-react';

export default function App() {
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [currentPrices, setCurrentPrices] = useState(BASE_PRICES);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isQuickCheckInOpen, setIsQuickCheckInOpen] = useState(false);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [filter, setFilter] = useState<'ALL' | RoomStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Derived state for filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter(room => {
      const matchesFilter = filter === 'ALL' || room.status === filter;
      const matchesSearch = room.number.includes(searchQuery) || 
                            room.currentGuest?.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [rooms, filter, searchQuery]);

  // Actions
  const handleCheckIn = (roomId: string, guestName: string, source: BookingSource, notes: string) => {
    setRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        return {
          ...room,
          status: RoomStatus.OCCUPIED,
          source: source,
          notes: notes,
          currentGuest: {
            name: guestName,
            phone: '',
            checkInDate: new Date().toISOString(),
          }
        };
      }
      return room;
    }));
    
    addLog(roomId, 'CHECK_IN', `客人入住: ${guestName} (${source})`);
  };

  const handleCheckOut = (roomId: string) => {
    setRooms(prev => prev.map(room => {
      if (room.id === roomId) {
        return {
          ...room,
          status: RoomStatus.DIRTY, // Moves to Dirty status first usually
          currentGuest: undefined,
          source: undefined,
          notes: undefined,
        };
      }
      return room;
    }));
    addLog(roomId, 'CHECK_OUT', '客人已退房');
  };

  const handleClean = (roomId: string) => {
    setRooms(prev => prev.map(room => {
        if (room.id === roomId) {
            return { ...room, status: RoomStatus.AVAILABLE };
        }
        return room;
    }));
    addLog(roomId, 'CLEAN', '房间已打扫 (净房)');
  }

  const handlePriceUpdate = (type: string, newPrice: number) => {
    setCurrentPrices(prev => ({
        ...prev,
        [type]: newPrice
    }));
    // Also update existing rooms of that type to reflect new daily price
    setRooms(prev => prev.map(room => {
        if (room.type === type) {
            return { ...room, price: newPrice };
        }
        return room;
    }));
    addLog('', 'PRICE_UPDATE', `更新 ${type} 基础价为 ¥${newPrice}`);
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
    setLogs(prev => [newLog, ...prev].slice(0, 50)); // Keep last 50 logs
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row font-sans text-slate-800">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col h-auto md:h-screen sticky top-0 overflow-hidden">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <LayoutGrid className="text-blue-400" />
            <span>HotelMaster</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">酒店管理系统 (PMS)</p>
        </div>

        <div className="p-4 space-y-2 flex-1 overflow-y-auto custom-scrollbar">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">房态筛选</div>
          <button 
            onClick={() => setFilter('ALL')}
            className={`w-full text-left px-4 py-3 rounded-lg flex items-center justify-between transition-colors ${filter === 'ALL' ? 'bg-blue-600 text-white shadow-md shadow-blue-900/20' : 'hover:bg-slate-800 text-slate-300'}`}
          >
            <span>全部房间</span>
            <span className="bg-slate-700/50 px-2 py-0.5 rounded text-xs">{rooms.length}</span>
          </button>
          
          <button 
            onClick={() => setFilter(RoomStatus.AVAILABLE)}
            className={`w-full text-left px-4 py-3 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.AVAILABLE ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20' : 'hover:bg-slate-800 text-slate-300'}`}
          >
            <span>空闲 (净房)</span>
            <span className="bg-slate-700/50 px-2 py-0.5 rounded text-xs">{rooms.filter(r => r.status === RoomStatus.AVAILABLE).length}</span>
          </button>

          <button 
            onClick={() => setFilter(RoomStatus.OCCUPIED)}
            className={`w-full text-left px-4 py-3 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.OCCUPIED ? 'bg-rose-600 text-white shadow-md shadow-rose-900/20' : 'hover:bg-slate-800 text-slate-300'}`}
          >
            <span>在住</span>
            <span className="bg-slate-700/50 px-2 py-0.5 rounded text-xs">{rooms.filter(r => r.status === RoomStatus.OCCUPIED).length}</span>
          </button>

           <button 
            onClick={() => setFilter(RoomStatus.DIRTY)}
            className={`w-full text-left px-4 py-3 rounded-lg flex items-center justify-between transition-colors ${filter === RoomStatus.DIRTY ? 'bg-amber-600 text-white shadow-md shadow-amber-900/20' : 'hover:bg-slate-800 text-slate-300'}`}
          >
            <span>脏房/打扫</span>
            <span className="bg-slate-700/50 px-2 py-0.5 rounded text-xs">{rooms.filter(r => r.status === RoomStatus.DIRTY).length}</span>
          </button>

          {/* Room Type Inventory Section */}
          <div className="pt-6 mt-2 border-t border-slate-800">
            <div className="flex items-center gap-2 mb-3 px-1">
                <BedDouble size={14} className="text-slate-500" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">实时剩余房量</span>
            </div>
            <div className="space-y-3">
                {ROOM_TYPES.map(type => {
                    const available = rooms.filter(r => r.type === type && r.status === RoomStatus.AVAILABLE).length;
                    const total = rooms.filter(r => r.type === type).length;
                    const percentage = total > 0 ? (available / total) * 100 : 0;
                    
                    return (
                        <div key={type} className="group px-3 py-2 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-700">
                            <div className="flex justify-between items-center mb-1.5">
                                <span className="text-xs text-slate-300 truncate pr-2">{type}</span>
                                <span className={`text-xs font-bold font-mono ${available === 0 ? 'text-rose-500' : available < 3 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                    {available} <span className="text-slate-600 font-normal">/ {total}</span>
                                </span>
                            </div>
                            {/* Mini progress bar */}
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

        {/* Mini Log Feed in Sidebar */}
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
                <div className={`mt-0.5 ${log.action === 'CHECK_IN' ? 'text-blue-400' : log.action === 'CHECK_OUT' ? 'text-rose-400' : 'text-slate-300'}`}>
                    {log.details}
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 bg-slate-50 h-auto md:h-screen overflow-y-auto">
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
          
          {/* Header & Search */}
          <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
            <div>
                <h2 className="text-2xl font-bold text-gray-800">前台看板</h2>
                <p className="text-gray-500 text-sm">今日: {new Date().toLocaleDateString()}</p>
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
                    onClick={() => setRooms(INITIAL_ROOMS)}
                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600"
                    title="重置演示数据"
                >
                    <RotateCcw size={20} />
                </button>
            </div>
          </div>

          {/* Stats Dashboard */}
          <StatsBoard rooms={rooms} />

          {/* Room Grid */}
          <div className="mb-4">
             <h3 className="text-gray-700 font-semibold mb-4 flex items-center gap-2">
                房间概览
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
      </main>

      {/* Modals */}
      <RoomActionModal 
        room={selectedRoom} 
        onClose={() => setSelectedRoom(null)}
        onCheckIn={handleCheckIn}
        onCheckOut={handleCheckOut}
        onClean={handleClean}
      />
      
      <QuickCheckInModal
        isOpen={isQuickCheckInOpen}
        onClose={() => setIsQuickCheckInOpen(false)}
        rooms={rooms}
        onCheckIn={handleCheckIn}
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