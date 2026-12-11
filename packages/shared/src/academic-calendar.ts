import {
  addDaysIso,
  type BreakWeek,
  type SchoolYear,
  type ThemeColorToken,
  type ThemeIconKey,
} from "./types.js";

export interface AcademicWeekSlot {
  academicWeekNumber: number; // 1..35
  startDate: string; // Monday YYYY-MM-DD
  endDate: string; // Friday YYYY-MM-DD
  dayDates: [string, string, string, string, string]; // T2..T6
}

export interface ScheduledThemeDates {
  themeId: string;
  firstAcademicWeek: number;
  lastAcademicWeek: number;
  startDate: string;
  endDate: string;
  weekSlots: AcademicWeekSlot[];
}

export interface StandardThemeSeed {
  themeName: string;
  weekCount: number;
  colorToken: ThemeColorToken;
  iconKey: ThemeIconKey;
  branches: Array<{ branchName: string; icons: string[] }>;
}

/**
 * 11 chủ đề chuẩn năm học mầm non (tổng 35 tuần, từ tháng 9 đến hết tháng 5)
 * khớp đúng cấu trúc bảng màu và phân bổ tuần theo mẫu năm học chuẩn.
 */
export const STANDARD_35_WEEK_THEMES: StandardThemeSeed[] = [
  {
    themeName: "Trường mầm non",
    weekCount: 3,
    colorToken: "orange",
    iconKey: "school",
    branches: [
      { branchName: "Trường mầm non của bé", icons: ["school", "flag", "music"] },
      { branchName: "Lớp học của bé", icons: ["book", "palette", "blocks"] },
      { branchName: "Bé vui Tết Trung thu", icons: ["lantern", "moon", "star"] },
    ],
  },
  {
    themeName: "Bản thân",
    weekCount: 4,
    colorToken: "sky",
    iconKey: "child",
    branches: [
      { branchName: "Tôi là ai?", icons: ["smile", "heart", "user"] },
      { branchName: "Cơ thể kỳ diệu của bé", icons: ["hand", "eye", "activity"] },
      { branchName: "Bé cần gì để lớn lên và khỏe mạnh?", icons: ["apple", "milk", "sun"] },
      { branchName: "Cảm xúc và kỹ năng tự phục vụ", icons: ["heart", "shirt", "sparkles"] },
    ],
  },
  {
    themeName: "Gia đình",
    weekCount: 4,
    colorToken: "pink",
    iconKey: "home",
    branches: [
      { branchName: "Gia đình thân yêu của bé", icons: ["home", "users", "heart"] },
      { branchName: "Ngôi nhà bé ở", icons: ["home", "door", "tree"] },
      { branchName: "Đồ dùng trong gia đình", icons: ["lamp", "cup", "sofa"] },
      { branchName: "Ngày hội của bà và mẹ", icons: ["flower", "gift", "heart"] },
    ],
  },
  {
    themeName: "Nghề nghiệp",
    weekCount: 4,
    colorToken: "violet",
    iconKey: "briefcase",
    branches: [
      { branchName: "Nghề giáo viên (Chào mừng 20/11)", icons: ["book", "flower", "award"] },
      { branchName: "Nghề nông và sản xuất", icons: ["wheat", "tractor", "sprout"] },
      { branchName: "Nghề y tế và xây dựng", icons: ["stethoscope", "hammer", "shield"] },
      { branchName: "Chú bộ đội Việt Nam (22/12)", icons: ["star", "shield", "flag"] },
    ],
  },
  {
    themeName: "Thế giới động vật",
    weekCount: 4,
    colorToken: "emerald",
    iconKey: "paw",
    branches: [
      { branchName: "Những con vật nuôi trong gia đình", icons: ["cat", "dog", "bird"] },
      { branchName: "Động vật sống trong rừng", icons: ["paw", "trees", "leaf"] },
      { branchName: "Động vật sống dưới nước", icons: ["fish", "waves", "shell"] },
      { branchName: "Côn trùng và các loài chim", icons: ["bug", "bird", "flower"] },
    ],
  },
  {
    themeName: "Tết và mùa xuân",
    weekCount: 3,
    colorToken: "red",
    iconKey: "sparkles",
    branches: [
      { branchName: "Mùa xuân đến rồi", icons: ["flower", "sun", "sprout"] },
      { branchName: "Bé vui đón Tết cổ truyền", icons: ["sparkles", "gift", "lantern"] },
      { branchName: "Lễ hội mùa xuân quê em", icons: ["music", "flag", "flower"] },
    ],
  },
  {
    themeName: "Thế giới thực vật",
    weekCount: 4,
    colorToken: "green",
    iconKey: "trees",
    branches: [
      { branchName: "Một số loại hoa đẹp", icons: ["flower", "sun", "sparkles"] },
      { branchName: "Một số loại quả ngon", icons: ["apple", "cherry", "leaf"] },
      { branchName: "Một số loại rau củ", icons: ["carrot", "leaf", "basket"] },
      { branchName: "Cây xanh và môi trường sống", icons: ["trees", "sprout", "droplet"] },
    ],
  },
  {
    themeName: "Giao thông",
    weekCount: 3,
    colorToken: "amber",
    iconKey: "traffic",
    branches: [
      { branchName: "Phương tiện giao thông đường bộ", icons: ["car", "bus", "bike"] },
      { branchName: "Phương tiện đường thủy, hàng không, đường sắt", icons: ["ship", "plane", "train"] },
      { branchName: "Bé với an toàn giao thông", icons: ["traffic", "shield", "check"] },
    ],
  },
  {
    themeName: "Nước và hiện tượng tự nhiên",
    weekCount: 2,
    colorToken: "cyan",
    iconKey: "droplet",
    branches: [
      { branchName: "Nước rất cần cho cuộc sống", icons: ["droplet", "waves", "glass"] },
      { branchName: "Một số hiện tượng tự nhiên (Nắng, mưa, gió)", icons: ["sun", "cloud-rain", "wind"] },
    ],
  },
  {
    themeName: "Quê hương – Đất nước – Bác Hồ",
    weekCount: 2,
    colorToken: "rose",
    iconKey: "flower",
    branches: [
      { branchName: "Quê hương và Thủ đô Hà Nội", icons: ["flag", "map", "landmark"] },
      { branchName: "Bác Hồ kính yêu (19/5)", icons: ["flower", "star", "heart"] },
    ],
  },
  {
    themeName: "Trường tiểu học",
    weekCount: 2,
    colorToken: "teal",
    iconKey: "backpack",
    branches: [
      { branchName: "Trường tiểu học của bé", icons: ["backpack", "school", "book"] },
      { branchName: "Bé chuẩn bị vào lớp 1", icons: ["pencil", "graduation", "star"] },
    ],
  },
];

/**
 * Chuẩn hóa một ngày bất kỳ về Thứ Hai của tuần đó (theo UTC).
 */
export function normalizeToMondayIso(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDaysIso(isoDate, diffToMonday);
}

/**
 * Sinh danh sách 35 (hoặc totalWeeks) slot tuần thực học từ ngày bắt đầu Tuần 1,
 * tự động nhảy qua các tuần nghỉ (vd: 2 tuần nghỉ Tết Nguyên Đán).
 */
export function buildAcademicWeekSlots(
  schoolYearStartDate: string,
  totalWeeks = 35,
  breakWeeks: BreakWeek[] = [],
): AcademicWeekSlot[] {
  const firstMonday = normalizeToMondayIso(schoolYearStartDate);
  const breakMondaySet = new Set(breakWeeks.map((b) => normalizeToMondayIso(b.startDate)));

  const slots: AcademicWeekSlot[] = [];
  let calendarWeekOffset = 0;
  let guard = 0;

  while (slots.length < totalWeeks && guard < 100) {
    guard += 1;
    const monday = addDaysIso(firstMonday, calendarWeekOffset * 7);
    calendarWeekOffset += 1;

    if (breakMondaySet.has(monday)) {
      continue;
    }

    const dayDates: [string, string, string, string, string] = [
      monday,
      addDaysIso(monday, 1),
      addDaysIso(monday, 2),
      addDaysIso(monday, 3),
      addDaysIso(monday, 4),
    ];

    slots.push({
      academicWeekNumber: slots.length + 1,
      startDate: monday,
      endDate: dayDates[4],
      dayDates,
    });
  }

  return slots;
}

/**
 * Tính lịch tự động cho danh sách chủ đề đã xếp lịch (orderIndex !== null).
 * Nếu chủ đề có overrideStartDate, tuần của chủ đề đó tính từ ngày ghi đè đó;
 * ngược lại tự động nối tiếp theo dòng thời gian 35 tuần (nhảy tuần nghỉ Tết).
 */
export function computeScheduledThemeDates(
  schoolYear: Pick<SchoolYear, "startDate" | "totalWeeks" | "breakWeeks">,
  themes: Array<{
    id: string;
    weekCount: number;
    orderIndex: number | null;
    overrideStartDate?: string | null;
  }>,
): Map<string, ScheduledThemeDates> {
  const scheduled = themes
    .filter((t) => t.orderIndex !== null && t.orderIndex !== undefined)
    .sort((a, b) => (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999));

  const totalNeeded = Math.max(
    schoolYear.totalWeeks || 35,
    scheduled.reduce((sum, t) => sum + Math.max(1, t.weekCount || 1), 0),
  );
  const allSlots = buildAcademicWeekSlots(
    schoolYear.startDate,
    totalNeeded,
    schoolYear.breakWeeks,
  );

  const breakMondaySet = new Set(
    (schoolYear.breakWeeks || []).map((b) => normalizeToMondayIso(b.startDate)),
  );

  const result = new Map<string, ScheduledThemeDates>();
  let cursor = 0;

  for (const theme of scheduled) {
    const count = Math.max(1, theme.weekCount || 1);
    let weekSlots: AcademicWeekSlot[];

    if (theme.overrideStartDate && /^\d{4}-\d{2}-\d{2}$/.test(theme.overrideStartDate)) {
      const overrideMonday = normalizeToMondayIso(theme.overrideStartDate);
      const customSlots: AcademicWeekSlot[] = [];
      let offset = 0;
      let guard = 0;
      while (customSlots.length < count && guard < 40) {
        guard += 1;
        const mon = addDaysIso(overrideMonday, offset * 7);
        offset += 1;
        if (breakMondaySet.has(mon)) continue;
        customSlots.push({
          academicWeekNumber: cursor + customSlots.length + 1,
          startDate: mon,
          endDate: addDaysIso(mon, 4),
          dayDates: [
            mon,
            addDaysIso(mon, 1),
            addDaysIso(mon, 2),
            addDaysIso(mon, 3),
            addDaysIso(mon, 4),
          ],
        });
      }
      weekSlots = customSlots;
    } else {
      weekSlots = allSlots.slice(cursor, cursor + count);
    }

    if (weekSlots.length > 0) {
      result.set(theme.id, {
        themeId: theme.id,
        firstAcademicWeek: weekSlots[0].academicWeekNumber,
        lastAcademicWeek: weekSlots[weekSlots.length - 1].academicWeekNumber,
        startDate: weekSlots[0].startDate,
        endDate: weekSlots[weekSlots.length - 1].endDate,
        weekSlots,
      });
    }
    cursor += count;
  }

  return result;
}
