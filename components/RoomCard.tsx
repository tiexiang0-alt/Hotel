import React from 'react';
import { Room, RoomStatus, BookingSource } from '../types';
import { User, Lock, CheckCircle, Clock, AlertTriangle, Wrench, LogOut } from 'lucide-react';

interface RoomCardProps {
  room: Room;
  onClick: (room: Room) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, onClick }) => {
  
  // Check if check-out date is TODAY (and room is currently occupied)
  const isCheckingOutToday = React.useMemo(() => {
    if (room.status === RoomStatus.OCCUPIED && room.currentGuest && room.currentGuest.checkOutDate) {
        const today = new Date();
        const offset = today.getTimezoneOffset() * 60000;
        const todayStr = new Date(today.getTime() - offset).toISOString().split('T')[0];
        return room.currentGuest.checkOutDate === todayStr;
    }
    return false;
  }, [room]);

  const getStatusStyles = (status: RoomStatus) => {
    switch (status) {
      case RoomStatus.AVAILABLE:
        return 'bg-white border-l-4 border-l-hotel-available hover:border-l-[6px]';
      case RoomStatus.OCCUPIED:
        return 'bg-rose-50 border-l-4 border-l-hotel-occupied hover:border-l-[6px]';
      case RoomStatus.DIRTY:
        return 'bg-amber-50 border-l-4 border-l-hotel-dirty hover:border-l-[6px]';
      case RoomStatus.RESERVED:
        return 'bg-blue-50 border-l-4 border-l-hotel-reserved hover:border-l-[6px]';
      case RoomStatus.MAINTENANCE:
        return 'bg-slate-100 border-l-4 border-l-slate-500 hover:border-l-[6px] opacity-80';
      default:
        return 'bg-white';
    }
  };

  const getStatusIcon = (status: RoomStatus) => {
    switch (status) {
      case RoomStatus.AVAILABLE: return <CheckCircle size={16} className="text-hotel-available" />;
      case RoomStatus.OCCUPIED: return <Lock size={16} className="text-hotel-occupied" />;
      case RoomStatus.DIRTY: return <AlertTriangle size={16} className="text-hotel-dirty" />;
      case RoomStatus.RESERVED: return <Clock size={16} className="text-hotel-reserved" />;
      case RoomStatus.MAINTENANCE: return <Wrench size={16} className="text-slate-500" />;
      default: return null;
    }
  };

  const getSourceBadgeColor = (source?: BookingSource) => {
    switch (source) {
      case BookingSource.MEITUAN: return 'bg-yellow-400 text-yellow-900';
      case BookingSource.CTRIP: return 'bg-blue-500 text-white';
      default: return 'bg-gray-200 text-gray-700';
    }
  };

  const getStatusLabel = (status: RoomStatus) => {
    switch (status) {
      case RoomStatus.AVAILABLE: return '空闲';
      case RoomStatus.OCCUPIED: return '在住';
      case RoomStatus.DIRTY: return '脏房/待扫';
      case RoomStatus.RESERVED: return '已预订';
      case RoomStatus.MAINTENANCE: return '维修中';
      default: return status;
    }
  };

  const shouldShowGuestInfo = (room.status === RoomStatus.OCCUPIED || room.status === RoomStatus.RESERVED) && room.currentGuest;

  return (
    <div 
      onClick={() => onClick(room)}
      className={`relative p-3 rounded-lg shadow-sm border border-gray-200 cursor-pointer transition-all duration-200 hover:shadow-md flex flex-col justify-between h-32 ${getStatusStyles(room.status)}`}
    >
      <div className="flex justify-between items-start">
        <div>
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            {room.number}
            {room.status === RoomStatus.MAINTENANCE && <span className="text-[10px] bg-slate-200 text-slate-600 px-1 rounded">停用</span>}
            {isCheckingOutToday && (
                <span className="flex items-center gap-0.5 text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-bold animate-pulse">
                    <LogOut size={10} /> 预离
                </span>
            )}
          </h3>
          <p className="text-xs text-gray-500 truncate w-24">{room.type}</p>
        </div>
        {getStatusIcon(room.status)}
      </div>

      <div className="mt-2">
        {shouldShowGuestInfo ? (
          <>
            <div className="flex items-center space-x-1 mb-1">
              <User size={14} className="text-gray-500" />
              <span className={`text-sm font-medium truncate ${room.status === RoomStatus.RESERVED ? 'text-blue-700' : 'text-gray-800'}`}>
                {room.currentGuest?.name}
              </span>
            </div>
            {room.source && (
              <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${getSourceBadgeColor(room.source)}`}>
                {room.source}
              </span>
            )}
            {/* Show label for Reserved to distinguish from check-in */}
            {room.status === RoomStatus.RESERVED && !room.source && (
                 <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">预订</span>
            )}
          </>
        ) : (
          <div className="flex flex-col">
              <span className={`text-sm font-medium ${
                  room.status === RoomStatus.AVAILABLE ? 'text-hotel-available' : 
                  room.status === RoomStatus.DIRTY ? 'text-hotel-dirty' : 
                  room.status === RoomStatus.MAINTENANCE ? 'text-slate-500' :
                  'text-gray-500'
              }`}>
                {getStatusLabel(room.status)}
              </span>
              {/* Show price for available rooms */}
              {room.status === RoomStatus.AVAILABLE && (
                  <span className="text-xs text-gray-400 mt-0.5">¥{room.price}/晚</span>
              )}
          </div>
        )}
      </div>
    </div>
  );
};