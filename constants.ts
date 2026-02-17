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

// Mock Holidays for the current year (Generic example)
// You can expand this list dynamically or fetch from an API in a real app
const getYear = new Date().getFullYear();
export const HOLIDAYS: HolidayMap = {
  [`${getYear}-01-01`]: '元旦',
  [`${getYear}-02-10`]: '春节',
  [`${getYear}-04-04`]: '清明',
  [`${getYear}-05-01`]: '劳动节',
  [`${getYear}-05-02`]: '假期',
  [`${getYear}-05-03`]: '假期',
  [`${getYear}-06-10`]: '端午',
  [`${getYear}-09-17`]: '中秋',
  [`${getYear}-10-01`]: '国庆',
  [`${getYear}-10-02`]: '假期',
  [`${getYear}-10-03`]: '假期',
};

// Helper to define raw data based on screenshots
const RAW_DATA = [
    // Floor 2
    { number: '201', type: '雅致标准间', status: RoomStatus.AVAILABLE },
    { number: '202', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '203', type: '雅致标准间', status: RoomStatus.AVAILABLE },
    { number: '205', type: '豪华双床房', status: RoomStatus.DIRTY },
    { number: '206', type: '舒适大床房', status: RoomStatus.DIRTY },
    { number: '207', type: '温馨家庭套房', status: RoomStatus.OCCUPIED, guest: '张伟', source: BookingSource.MEITUAN },
    { number: '208', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '209', type: '温馨家庭套房', status: RoomStatus.AVAILABLE },
    { number: '210', type: '豪华双床房', status: RoomStatus.DIRTY },
    
    // Floor 3
    { number: '301', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '302', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '303', type: '雅致标准间', status: RoomStatus.AVAILABLE },
    { number: '305', type: '雅致标准间', status: RoomStatus.DIRTY },
    { number: '306', type: '舒适大床房', status: RoomStatus.OCCUPIED, guest: '丹敏娜', source: BookingSource.OFFLINE },
    { number: '307', type: '豪华双床房', status: RoomStatus.AVAILABLE },
    { number: '308', type: '舒适大床房', status: RoomStatus.DIRTY, guest: '丹敏娜' },
    { number: '309', type: '温馨家庭套房', status: RoomStatus.OCCUPIED, guest: '刘洋', source: BookingSource.CTRIP },
    { number: '310', type: '豪华双床房', status: RoomStatus.AVAILABLE },
    { number: '311', type: '温馨家庭套房', status: RoomStatus.OCCUPIED, guest: '王芳', source: BookingSource.MEITUAN },

    // Floor 4
    { number: '401', type: '舒适大床房', status: RoomStatus.RESERVED, guest: '李宏友' },
    { number: '402', type: '舒适大床房', status: RoomStatus.DIRTY },
    { number: '403', type: '雅致标准间', status: RoomStatus.OCCUPIED, guest: '陈明', source: BookingSource.OFFLINE },
    { number: '405', type: '雅致标准间', status: RoomStatus.AVAILABLE },
    { number: '406', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '407', type: '豪华双床房', status: RoomStatus.AVAILABLE },
    { number: '408', type: '舒适大床房', status: RoomStatus.AVAILABLE },
    { number: '409', type: '特惠房', status: RoomStatus.OCCUPIED, guest: '赵强', source: BookingSource.CTRIP },
    { number: '410', type: '豪华双床房', status: RoomStatus.AVAILABLE },

    // Floor 5
    { number: '501', type: '豪华双床房', status: RoomStatus.OCCUPIED, guest: '孙丽', source: BookingSource.MEITUAN },
    { number: '502', type: '豪华双床房', status: RoomStatus.OCCUPIED, guest: '周涛', source: BookingSource.OFFLINE },
    { number: '503', type: '特惠房', status: RoomStatus.OCCUPIED, guest: '吴杰', source: BookingSource.CTRIP },
    { number: '505', type: '豪华双床房', status: RoomStatus.OCCUPIED, guest: '郑华', source: BookingSource.MEITUAN },
];

const createRooms = (): Room[] => {
  return RAW_DATA.map((data, index) => {
    const floor = parseInt(data.number.charAt(0));
    // Default to constant price, can be overridden by state later
    const price = BASE_PRICES[data.type] || 200;

    return {
        id: `room-${data.number}`,
        number: data.number,
        floor: floor,
        type: data.type,
        price: price,
        status: data.status,
        source: data.source,
        currentGuest: data.guest ? {
            name: data.guest,
            phone: '138****' + Math.floor(Math.random() * 9000 + 1000),
            checkInDate: new Date().toISOString()
        } : undefined
    };
  });
};

export const INITIAL_ROOMS = createRooms();
