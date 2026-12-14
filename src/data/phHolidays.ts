export interface PhHoliday {
  day: string; // YYYY-MM-DD
  reason: string;
  year: number;
}

const fixedHolidays = (year: number): PhHoliday[] => [
  { day: `${year}-01-01`, reason: "New Year's Day", year },
  { day: `${year}-02-25`, reason: 'EDSA People Power Revolution Anniversary', year },
  { day: `${year}-04-09`, reason: 'Araw ng Kagitingan', year },
  { day: `${year}-05-01`, reason: 'Labor Day', year },
  { day: `${year}-06-12`, reason: 'Independence Day', year },
  { day: `${year}-08-21`, reason: 'Ninoy Aquino Day', year },
  { day: `${year}-11-01`, reason: "All Saints' Day", year },
  { day: `${year}-11-02`, reason: "All Souls' Day", year },
  { day: `${year}-11-30`, reason: 'Bonifacio Day', year },
  { day: `${year}-12-08`, reason: 'Feast of the Immaculate Conception', year },
  { day: `${year}-12-24`, reason: 'Christmas Eve', year },
  { day: `${year}-12-25`, reason: 'Christmas Day', year },
  { day: `${year}-12-30`, reason: 'Rizal Day', year },
  { day: `${year}-12-31`, reason: 'Last Day of the Year', year },
];

const movableByYear: Record<number, PhHoliday[]> = {
  2026: [
    { day: '2026-02-17', reason: 'Chinese New Year', year: 2026 },
    { day: '2026-04-02', reason: 'Maundy Thursday', year: 2026 },
    { day: '2026-04-03', reason: 'Good Friday', year: 2026 },
    { day: '2026-04-04', reason: 'Black Saturday', year: 2026 },
    { day: '2026-08-31', reason: 'National Heroes Day', year: 2026 },
  ],
  2027: [
    { day: '2027-02-06', reason: 'Chinese New Year', year: 2027 },
    { day: '2027-03-25', reason: 'Maundy Thursday', year: 2027 },
    { day: '2027-03-26', reason: 'Good Friday', year: 2027 },
    { day: '2027-03-27', reason: 'Black Saturday', year: 2027 },
    { day: '2027-08-30', reason: 'National Heroes Day', year: 2027 },
  ],
  2028: [
    { day: '2028-01-26', reason: 'Chinese New Year', year: 2028 },
    { day: '2028-04-13', reason: 'Maundy Thursday', year: 2028 },
    { day: '2028-04-14', reason: 'Good Friday', year: 2028 },
    { day: '2028-04-15', reason: 'Black Saturday', year: 2028 },
    { day: '2028-08-28', reason: 'National Heroes Day', year: 2028 },
  ],
  2029: [
    { day: '2029-02-13', reason: 'Chinese New Year', year: 2029 },
    { day: '2029-03-29', reason: 'Maundy Thursday', year: 2029 },
    { day: '2029-03-30', reason: 'Good Friday', year: 2029 },
    { day: '2029-03-31', reason: 'Black Saturday', year: 2029 },
    { day: '2029-08-27', reason: 'National Heroes Day', year: 2029 },
  ],
  2030: [
    { day: '2030-02-03', reason: 'Chinese New Year', year: 2030 },
    { day: '2030-04-18', reason: 'Maundy Thursday', year: 2030 },
    { day: '2030-04-19', reason: 'Good Friday', year: 2030 },
    { day: '2030-04-20', reason: 'Black Saturday', year: 2030 },
    { day: '2030-08-26', reason: 'National Heroes Day', year: 2030 },
  ],
};

export const HOLIDAY_YEARS = [2026, 2027, 2028, 2029, 2030] as const;

export const PH_HOLIDAYS_2026_2030: PhHoliday[] = HOLIDAY_YEARS.flatMap((y) =>
  [...fixedHolidays(y), ...(movableByYear[y] ?? [])].sort((a, b) => a.day.localeCompare(b.day))
);
