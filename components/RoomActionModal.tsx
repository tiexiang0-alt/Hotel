import React, { useState, useEffect } from 'react';
import { Room, RoomStatus, BookingSource, Reservation } from '../types';
import { X, UserPlus, LogOut, Check, Trash2, Wrench, AlertTriangle, ArrowLeftRight, Edit, Save, CalendarPlus } from 'lucide-react';

interface RoomActionModalProps {
  room: Room | null;
  availableRooms: Room[];
  onClose: () => void;
  onCheckIn: (roomId: string, guestName: string, source: BookingSource, notes: string, checkOutDate?: string) => void;
  onCheckOut: (roomId: string) => void;
  onClean: (roomId: string) => void;
  onChangeRoom: (oldRoomId: string, newRoomId: string) => void;
  onUpdateInfo: (roomId: string, guestName: string, checkOutDate: string, notes: string) => void;
  onReserve: (roomId: string, reservation: Reservation) => void;
}

export const RoomActionModal: React.FC<RoomActionModalProps> = ({ 
    room, availableRooms, onClose, onCheckIn, onCheckOut, onClean, onChangeRoom, onUpdateInfo, onReserve
}) => {
  const [guestName, setGuestName] = useState('');
  const [source, setSource] = useState<BookingSource>(BookingSource.OFFLINE);
  const [notes, setNotes] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  
  // Reservation specific
  const [resCheckInDate, setResCheckInDate] = useState('');
  const [resCheckOutDate, setResCheckOutDate] = useState('');

  const [targetRoomId, setTargetRoomId] = useState('');

  // Modes: 'view', 'edit', 'change-room', 'reserve'
  const [mode, setMode] = useState<'view' | 'edit' | 'change-room' | 'reserve'>('view');
  
  // Local state to handle Maintenance toggle
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);

  useEffect(() => {
    if (room) {
        setMode('view');
        setIsMaintenanceMode(false);
        setTargetRoomId('');
        setResCheckInDate('');
        setResCheckOutDate('');

        if (room.status === RoomStatus.OCCUPIED && room.currentGuest) {
            setGuestName(room.currentGuest.name);
            setSource(room.source || BookingSource.OFFLINE);
            setNotes(room.notes || '');
            setCheckOutDate(room.currentGuest.checkOutDate || '');
        } else if (room.status === RoomStatus.MAINTENANCE) {
             setNotes(room.notes || '设备维修中');
             setIsMaintenanceMode(true);
        } else {
            setGuestName('');
            setSource(BookingSource.OFFLINE);
            setNotes('');
            
            // Default tomorrow for new check-in
            const today = new Date();
            const offset = today.getTimezoneOffset() * 60000;
            const todayStr = new Date(today.getTime() - offset).toISOString().split('T')[0];
            
            const tmr = new Date();
            tmr.setDate(tmr.getDate() + 1);
            const tmrStr = new Date(tmr.getTime() - offset).toISOString().split('T')[0];
            
            setCheckOutDate(tmrStr);
            setResCheckInDate(todayStr);
            setResCheckOutDate(tmrStr);
        }
    }
  }, [room]);

  if (!room) return null;

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMaintenanceMode) {
        onCheckIn(room.id, "维修中", BookingSource.OTHER, notes || "设备故障", "2099-12-31");
        onClose();
    } else {
        if (guestName.trim()) {
            onCheckIn(room.id, guestName, source, notes, checkOutDate);
            onClose();
        }
    }
  };

  const handleUpdateSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      onUpdateInfo(room.id, guestName, checkOutDate, notes);
      setMode('view');
  };

  const handleChangeRoomSubmit = () => {
      if (targetRoomId) {
          onChangeRoom(room.id, targetRoomId);
          onClose();
      }
  };

  const handleReserveSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      
      // Basic Conflict Check
      const start = resCheckInDate;
      const end = resCheckOutDate;
      
      if (start >= end) {
          alert('退房日期必须晚于入住日期');
          return;
      }

      // Check against current guest
      if (room.currentGuest && room.currentGuest.checkInDate && room.currentGuest.checkOutDate) {
          const guestStart = room.currentGuest.checkInDate;
          const guestEnd = room.currentGuest.checkOutDate;
          if (start < guestEnd && guestStart < end) {
              alert(`预订时间与当前在住客人冲突 (${guestStart} - ${guestEnd})`);
              return;
          }
      }

      // Check against existing reservations
      if (room.reservations) {
          for (const res of room.reservations) {
              if (start < res.checkOutDate && res.checkInDate < end) {
                  alert(`预订时间与已有预订冲突 (${res.checkInDate} - ${res.checkOutDate}, ${res.guestName})`);
                  return;
              }
          }
      }

      const newRes: Reservation = {
          id: Date.now().toString(),
          guestName,
          phone: '',
          checkInDate: resCheckInDate,
          checkOutDate: resCheckOutDate,
          source,
          notes
      };

      onReserve(room.id, newRes);
      onClose();
  };

  const getStatusLabel = (status: RoomStatus) => {
    switch (status) {
      case RoomStatus.AVAILABLE: return '空闲';
      case RoomStatus.OCCUPIED: return '在住';
      case RoomStatus.DIRTY: return '脏房';
      case RoomStatus.RESERVED: return '预订';
      case RoomStatus.MAINTENANCE: return '维修中';
      default: return status;
    }
  };

  const isRoomFree = room.status === RoomStatus.AVAILABLE || room.status === RoomStatus.DIRTY;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className={`p-6 flex justify-between items-center ${
            room.status === RoomStatus.AVAILABLE ? 'bg-hotel-available' : 
            room.status === RoomStatus.OCCUPIED ? 'bg-hotel-occupied' : 
            room.status === RoomStatus.MAINTENANCE ? 'bg-slate-600' :
            'bg-gray-600'
        }`}>
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                房间 {room.number}
                {room.status === RoomStatus.MAINTENANCE && <Wrench size={20} />}
                {mode === 'edit' && <span className="text-sm font-normal bg-white/20 px-2 rounded">编辑信息</span>}
                {mode === 'change-room' && <span className="text-sm font-normal bg-white/20 px-2 rounded">换房操作</span>}
                {mode === 'reserve' && <span className="text-sm font-normal bg-white/20 px-2 rounded">新增预订</span>}
            </h2>
            <p className="text-white/80">{room.type} - {getStatusLabel(room.status)}</p>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          
          {mode === 'reserve' ? (
              /* RESERVATION FORM */
              <form onSubmit={handleReserveSubmit} className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                  <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-sm text-blue-800 mb-2">
                      <p className="font-bold flex items-center gap-2"><CalendarPlus size={16} /> 添加未来预订</p>
                      <p className="mt-1 opacity-80 text-xs">即使房间在住，也可添加不冲突的未来订单。</p>
                  </div>
                  <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">预订人姓名</label>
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
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">入住日期</label>
                            <input 
                            type="date"
                            required
                            value={resCheckInDate}
                            onChange={(e) => setResCheckInDate(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">退房日期</label>
                            <input 
                            type="date"
                            required
                            value={resCheckOutDate}
                            onChange={(e) => setResCheckOutDate(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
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
                        rows={1}
                        />
                    </div>
                    <div className="flex gap-3 pt-2">
                          <button 
                              type="button"
                              onClick={() => setMode('view')} 
                              className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg font-medium hover:bg-gray-200"
                          >
                              取消
                          </button>
                          <button 
                              type="submit"
                              className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
                          >
                              确认预订
                          </button>
                    </div>
              </form>
          ) : isRoomFree ? (
            /* Check In / Maintenance Form */
            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              
              {/* Toggle Maintenance Mode */}
              <div className="flex justify-between items-center">
                <button 
                    type="button"
                    onClick={() => setMode('reserve')}
                    className="text-xs flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 font-medium"
                >
                    <CalendarPlus size={12} /> 添加预订
                </button>
                <button 
                    type="button" 
                    onClick={() => setIsMaintenanceMode(!isMaintenanceMode)}
                    className={`text-xs flex items-center gap-1 px-2 py-1 rounded border ${isMaintenanceMode ? 'bg-slate-200 border-slate-300 text-slate-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                >
                    <Wrench size={12} />
                    {isMaintenanceMode ? '切换回入住模式' : '标记为维修房'}
                </button>
              </div>

              {isMaintenanceMode ? (
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-center space-y-3">
                      <AlertTriangle size={32} className="mx-auto text-slate-400" />
                      <p className="text-sm text-slate-600 font-medium">即将将此房间标记为不可售卖</p>
                      <input 
                        type="text" 
                        placeholder="请输入维修原因 (如: 空调故障)" 
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
                        autoFocus
                      />
                  </div>
              ) : (
                  <>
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
                        <label className="block text-sm font-medium text-gray-700 mb-1">预计退房</label>
                        <input 
                        type="date"
                        required
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        />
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
                  </>
              )}

              <div className="pt-4 flex space-x-3">
                 {!isMaintenanceMode && room.status === RoomStatus.DIRTY && (
                    <button 
                        type="button" 
                        onClick={() => { onClean(room.id); onClose(); }}
                        className="flex-1 bg-amber-100 text-amber-700 py-2 rounded-lg font-medium hover:bg-amber-200"
                    >
                        标记为净房
                    </button>
                 )}
                <button type="submit" className={`flex-1 text-white py-2 rounded-lg font-medium flex items-center justify-center space-x-2 ${isMaintenanceMode ? 'bg-slate-600 hover:bg-slate-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
                  {isMaintenanceMode ? <Wrench size={18} /> : <UserPlus size={18} />}
                  <span>{isMaintenanceMode ? '确认维修' : '办理入住'}</span>
                </button>
              </div>
            </form>
          ) : (
            /* Check Out / Restore / Edit View */
            <div className="space-y-6">
              
              {room.status === RoomStatus.MAINTENANCE ? (
                  <div className="bg-slate-50 p-6 rounded-lg text-center space-y-4 border border-slate-200">
                      <Wrench size={48} className="mx-auto text-slate-400" />
                      <div>
                          <h3 className="font-bold text-slate-700 text-lg">房间维修中</h3>
                          <p className="text-slate-500 mt-1">{room.notes || '未说明原因'}</p>
                      </div>
                      <button 
                        onClick={() => { onClean(room.id); onClose(); }} 
                        className="w-full bg-emerald-600 text-white py-2 rounded-lg font-medium hover:bg-emerald-700"
                      >
                          维修完成 (转为净房)
                      </button>
                  </div>
              ) : mode === 'change-room' ? (
                  /* Change Room Sub-view */
                  <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                      <div className="bg-orange-50 p-4 rounded-lg border border-orange-200 text-sm text-orange-800">
                          <p className="font-bold flex items-center gap-2"><ArrowLeftRight size={16} /> 正在办理换房</p>
                          <p className="mt-1 opacity-80">当前房间将变为“脏房”，客人信息将转移至新房间。</p>
                      </div>
                      
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">选择新房间</label>
                          <select 
                              value={targetRoomId}
                              onChange={(e) => setTargetRoomId(e.target.value)}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                              size={5}
                          >
                              {availableRooms.length === 0 && <option disabled>无可用房间</option>}
                              {availableRooms.map(r => (
                                  <option key={r.id} value={r.id}>
                                      {r.number} ({r.type}) - ¥{r.price}
                                  </option>
                              ))}
                          </select>
                      </div>

                      <div className="flex gap-3 pt-2">
                          <button 
                              onClick={() => setMode('view')} 
                              className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg font-medium hover:bg-gray-200"
                          >
                              取消
                          </button>
                          <button 
                              onClick={handleChangeRoomSubmit}
                              disabled={!targetRoomId}
                              className="flex-1 bg-orange-500 text-white py-2 rounded-lg font-medium hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                              确认换房
                          </button>
                      </div>
                  </div>
              ) : mode === 'edit' ? (
                  /* Edit Info Sub-view */
                  <form onSubmit={handleUpdateSubmit} className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                       <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">客人姓名</label>
                        <input 
                        type="text" 
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">退房日期</label>
                        <input 
                        type="date"
                        required
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                        <textarea 
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        rows={2}
                        />
                    </div>
                    <div className="flex gap-3 pt-2">
                          <button 
                              type="button"
                              onClick={() => setMode('view')} 
                              className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg font-medium hover:bg-gray-200"
                          >
                              取消
                          </button>
                          <button 
                              type="submit"
                              className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
                          >
                              保存修改
                          </button>
                      </div>
                  </form>
              ) : (
                  /* Standard Info View */
                  <>
                    <div className="bg-gray-50 p-4 rounded-lg space-y-2 relative group">
                        <div className="flex justify-between">
                        <span className="text-gray-500">当前客人</span>
                        <span className="font-semibold text-gray-900">{room.currentGuest?.name}</span>
                        </div>
                        <div className="flex justify-between">
                        <span className="text-gray-500">入住日期</span>
                        <span className="font-medium">{room.currentGuest?.checkInDate ? new Date(room.currentGuest.checkInDate).toLocaleDateString() : 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500">预计退房</span>
                            <div className="flex items-center gap-2">
                                <span className={`font-bold ${new Date().toISOString().split('T')[0] >= (room.currentGuest?.checkOutDate || '') ? 'text-rose-600' : 'text-gray-800'}`}>
                                    {room.currentGuest?.checkOutDate ? new Date(room.currentGuest.checkOutDate).toLocaleDateString() : 'N/A'}
                                </span>
                            </div>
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
                        {room.reservations && room.reservations.length > 0 && (
                            <div className="pt-2 border-t border-gray-200">
                                <span className="text-xs text-blue-600 font-bold flex items-center gap-1"><CalendarPlus size={12}/> 已有 {room.reservations.length} 个未来预订</span>
                            </div>
                        )}
                        {room.notes && (
                            <div className="pt-2 border-t border-gray-200">
                                <span className="text-xs text-gray-400 uppercase">备注</span>
                                <p className="text-sm text-gray-700">{room.notes}</p>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <button 
                            onClick={() => setMode('edit')}
                            className="flex items-center justify-center gap-2 py-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium transition-colors border border-blue-100"
                        >
                            <Edit size={16} /> 修改信息
                        </button>
                        <button 
                            onClick={() => setMode('change-room')}
                            className="flex items-center justify-center gap-2 py-2 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 font-medium transition-colors border border-orange-100"
                        >
                            <ArrowLeftRight size={16} /> 换房
                        </button>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button 
                            onClick={() => setMode('reserve')}
                            className="flex-1 flex items-center justify-center gap-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 py-3 rounded-lg font-medium transition-colors border border-indigo-100"
                        >
                            <CalendarPlus size={18} /> 
                            <span>预订</span>
                        </button>
                        <button 
                            onClick={() => { onCheckOut(room.id); onClose(); }}
                            className="flex-1 bg-rose-600 text-white py-3 rounded-lg font-medium hover:bg-rose-700 flex items-center justify-center space-x-2 shadow-lg shadow-rose-200"
                        >
                            <LogOut size={18} />
                            <span>退房结算</span>
                        </button>
                    </div>
                  </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};