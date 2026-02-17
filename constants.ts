import { Room, RoomStatus, BookingSource, HolidayMap } from './types';

export const ROOM_TYPES = [
  '雅致标准间',
  '舒适大床房',
  '豪华双床房',
  '温馨家庭套房',
  '特惠房'
];

export const BASE_PRICES: Record<string, number> = {
  '特惠房': 100,
  '舒适大床房': 130,
  '雅致标准间': 200,
  '豪华双床房': 230,
  '温馨家庭套房': 300
};

// 2026 Holiday Definitions
export const HOLIDAY_RANGES = [
  { name: '春节', start: '2026-02-15', end: '2026-02-23' },
  { name: '清明节', start: '2026-04-04', end: '2026-04-06' },
  { name: '劳动节', start: '2026-05-01', end: '2026-05-05' },
  { name: '端午节', start: '2026-06-19', end: '2026-06-21' },
  { name: '中秋节', start: '2026-09-25', end: '2026-09-27' },
  { name: '国庆节', start: '2026-10-01', end: '2026-10-07' },
];

// Generate Holiday Map for Calendar lookup
const generateHolidays = (): HolidayMap => {
  const map: HolidayMap = {};
  HOLIDAY_RANGES.forEach(h => {
    let current = new Date(h.start);
    const end = new Date(h.end);
    
    while (current <= end) {
      const offset = current.getTimezoneOffset() * 60000;
      const dateStr = new Date(current.getTime() - offset).toISOString().split('T')[0];
      map[dateStr] = h.name;
      current.setDate(current.getDate() + 1);
    }
  });
  map['2026-01-01'] = '元旦';
  return map;
};

export const HOLIDAYS: HolidayMap = generateHolidays();

// Clean Room Definition (All Available)
const RAW_LAYOUT = [
    // Floor 2
    { number: '201', type: '雅致标准间' },
    { number: '202', type: '舒适大床房' },
    { number: '203', type: '雅致标准间' },
    { number: '205', type: '豪华双床房' },
    { number: '206', type: '舒适大床房' },
    { number: '207', type: '温馨家庭套房' },
    { number: '208', type: '舒适大床房' },
    { number: '209', type: '温馨家庭套房' },
    { number: '210', type: '豪华双床房' },
    
    // Floor 3
    { number: '301', type: '舒适大床房' },
    { number: '302', type: '舒适大床房' },
    { number: '303', type: '雅致标准间' },
    { number: '305', type: '雅致标准间' },
    { number: '306', type: '舒适大床房' },
    { number: '307', type: '豪华双床房' },
    { number: '308', type: '舒适大床房' },
    { number: '309', type: '温馨家庭套房' },
    { number: '310', type: '豪华双床房' },
    { number: '311', type: '温馨家庭套房' },

    // Floor 4
    { number: '401', type: '舒适大床房' },
    { number: '402', type: '舒适大床房' },
    { number: '403', type: '雅致标准间' },
    { number: '405', type: '雅致标准间' },
    { number: '406', type: '舒适大床房' },
    { number: '407', type: '豪华双床房' },
    { number: '408', type: '舒适大床房' },
    { number: '409', type: '特惠房' },
    { number: '410', type: '豪华双床房' },

    // Floor 5
    { number: '501', type: '豪华双床房' },
    { number: '502', type: '豪华双床房' },
    { number: '503', type: '特惠房' },
    { number: '505', type: '豪华双床房' },
];

const createRooms = (): Room[] => {
  return RAW_LAYOUT.map((data) => {
    const floor = parseInt(data.number.charAt(0));
    const price = BASE_PRICES[data.type] || 200;

    return {
        id: `room-${data.number}`,
        number: data.number,
        floor: floor,
        type: data.type,
        price: price,
        status: RoomStatus.AVAILABLE, // All start as AVAILABLE
        source: undefined,
        currentGuest: undefined,
        reservations: []
    };
  });
};

export const INITIAL_ROOMS = createRooms();