import React, { useState, useEffect } from 'react';
import { Room, RoomStatus, BookingSource } from '../types';
import { X, UserPlus, LogOut, Check, Trash2 } from 'lucide-react';

interface RoomActionModalProps {
  room: Room | null;
  onClose: () => void;
  onCheckIn: (roomId: string, guestName: string, source: BookingSource, notes: string) => void;
  onCheckOut: (roomId: string) => void;
  onClean: (roomId: string) => void;
}

export const RoomActionModal: React.FC<RoomActionModalProps> = ({ room, onClose, onCheckIn, onCheckOut, onClean }) => {
  const [guestName, setGuestName] = useState('');
  const [source, setSource] = useState<BookingSource>(BookingSource.OFFLINE);
  const [notes, setNotes] = useState('');
  
  useEffect(() => {
    if (room && room.status === RoomStatus.OCCUPIED && room.currentGuest) {
        setGuestName(room.currentGuest.name);
        setSource(room.source || BookingSource.OFFLINE);
        setNotes(room.notes || '');
    } else {
        setGuestName('');
        setSource(BookingSource.OFFLINE);
        setNotes('');
    }
  }, [room]);

  if (!room) return null;

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (guestName.trim()) {
      onCheckIn(room.id, guestName, source, notes);
      onClose();
    }
  };

  const getStatusLabel = (status: RoomStatus) => {
    switch (status) {
      case RoomStatus.AVAILABLE: return '空闲';
      case RoomStatus.OCCUPIED: return '在住';
      case RoomStatus.DIRTY: return '脏房';
      case RoomStatus.RESERVED: return '预订';
      default: return status;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className={`p-6 flex justify-between items-center ${room.status === RoomStatus.AVAILABLE ? 'bg-hotel-available' : room.status === RoomStatus.OCCUPIED ? 'bg-hotel-occupied' : 'bg-gray-600'}`}>
          <div>
            <h2 className="text-2xl font-bold text-white">房间 {room.number}</h2>
            <p className="text-white/80">{room.type} - {getStatusLabel(room.status)}</p>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          
          {room.status === RoomStatus.AVAILABLE || room.status === RoomStatus.DIRTY ? (
            /* Check In Form */
            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">客人姓名</label>
                <input 
                  type="text" 
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="请输入姓名"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">订单来源</label>
                <select 
                  value={source}
                  onChange={(e) => setSource(e.target.value as BookingSource)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value={BookingSource.OFFLINE}>线下/散客</option>
                  <option value={BookingSource.MEITUAN}>美团</option>
                  <option value={BookingSource.CTRIP}>携程</option>
                  <option value={BookingSource.OTHER}>其他</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                <textarea 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="押金、特殊要求等..."
                  rows={2}
                />
              </div>

              <div className="pt-4 flex space-x-3">
                 {room.status === RoomStatus.DIRTY && (
                    <button 
                        type="button" 
                        onClick={() => { onClean(room.id); onClose(); }}
                        className="flex-1 bg-amber-100 text-amber-700 py-2 rounded-lg font-medium hover:bg-amber-200"
                    >
                        标记为净房
                    </button>
                 )}
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center space-x-2">
                  <UserPlus size={18} />
                  <span>办理入住</span>
                </button>
              </div>
            </form>
          ) : (
            /* Check Out View */
            <div className="space-y-6">
              <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-500">当前客人</span>
                  <span className="font-semibold text-gray-900">{room.currentGuest?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">入住日期</span>
                  <span className="font-medium">{room.currentGuest?.checkInDate ? new Date(room.currentGuest.checkInDate).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">来源渠道</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                      room.source === BookingSource.MEITUAN ? 'bg-yellow-100 text-yellow-800' :
                      room.source === BookingSource.CTRIP ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-200 text-gray-800'
                  }`}>
                    {room.source}
                  </span>
                </div>
                 {room.notes && (
                    <div className="pt-2 border-t border-gray-200">
                        <span className="text-xs text-gray-400 uppercase">备注</span>
                        <p className="text-sm text-gray-700">{room.notes}</p>
                    </div>
                 )}
              </div>

              <div className="flex space-x-3">
                <button 
                  onClick={() => { onCheckOut(room.id); onClose(); }}
                  className="flex-1 bg-rose-600 text-white py-3 rounded-lg font-medium hover:bg-rose-700 flex items-center justify-center space-x-2 shadow-lg shadow-rose-200"
                >
                  <LogOut size={18} />
                  <span>退房结算</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};