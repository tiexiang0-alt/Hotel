
export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  DIRTY = 'DIRTY',
  RESERVED = 'RESERVED'
}

export enum BookingSource {
  OFFLINE = '线下/散客',
  MEITUAN = '美团',
  CTRIP = '携程',
  OTHER = '其他'
}

export interface Guest {
  name: string;
  phone: string;
  idCard?: string;
  checkInDate: string; // ISO String
}

export interface Room {
  id: string;
  number: string;
  type: string;
  floor: number;
  price: number;
  status: RoomStatus;
  currentGuest?: Guest;
  source?: BookingSource;
  notes?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  action: 'CHECK_IN' | 'CHECK_OUT' | 'RESERVE' | 'CLEAN' | 'PRICE_UPDATE';
  roomNumber: string;
  details: string;
}

export interface HolidayMap {
  [dateString: string]: string; // e.g., "2024-05-01": "劳动节"
}
