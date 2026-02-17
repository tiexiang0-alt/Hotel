
export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  DIRTY = 'DIRTY',
  RESERVED = 'RESERVED',
  MAINTENANCE = 'MAINTENANCE' // Added Maintenance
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
  checkInDate: string; // ISO String YYYY-MM-DD
  checkOutDate?: string; // ISO String YYYY-MM-DD
}

export interface Reservation {
  id: string;
  guestName: string;
  phone: string;
  checkInDate: string; // ISO String YYYY-MM-DD
  checkOutDate: string; // ISO String YYYY-MM-DD
  source: BookingSource;
  notes?: string;
}

export interface Room {
  id: string;
  number: string;
  type: string;
  floor: number;
  price: number;
  status: RoomStatus;
  currentGuest?: Guest;
  reservations?: Reservation[]; // Future reservations
  source?: BookingSource;
  notes?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  action: 'CHECK_IN' | 'CHECK_OUT' | 'RESERVE' | 'CLEAN' | 'PRICE_UPDATE' | 'MAINTENANCE';
  roomNumber: string;
  details: string;
}

export interface BookingHistoryItem {
  id: string;
  roomNumber: string;
  type: string;
  source: BookingSource;
  price: number;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
}

export interface HolidayMap {
  [dateString: string]: string; // e.g., "2024-05-01": "劳动节"
}