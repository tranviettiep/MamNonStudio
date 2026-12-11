import { describe, expect, it } from "vitest";
import {
  buildAcademicWeekSlots,
  computeScheduledThemeDates,
  normalizeToMondayIso,
  STANDARD_35_WEEK_THEMES,
} from "../academic-calendar.js";

describe("academic-calendar (35 tuần năm học T9 -> hết T5)", () => {
  it("chuẩn hóa 11 chủ đề mẫu có tổng đúng 35 tuần", () => {
    const total = STANDARD_35_WEEK_THEMES.reduce((sum, t) => sum + t.weekCount, 0);
    expect(STANDARD_35_WEEK_THEMES).toHaveLength(11);
    expect(total).toBe(35);
  });

  it("chuẩn hóa ngày bất kỳ trong tuần về đúng Thứ Hai", () => {
    expect(normalizeToMondayIso("2026-09-07")).toBe("2026-09-07"); // Thứ Hai
    expect(normalizeToMondayIso("2026-09-09")).toBe("2026-09-07"); // Thứ Tư -> Thứ Hai
    expect(normalizeToMondayIso("2026-09-13")).toBe("2026-09-07"); // Chủ Nhật -> Thứ Hai trước
  });

  it("sinh đủ 35 tuần T2-T6 từ tháng 9 đến tháng 5 và tự nhảy qua 2 tuần nghỉ Tết", () => {
    const slots = buildAcademicWeekSlots("2026-09-07", 35, [
      { startDate: "2027-02-01", label: "Nghỉ Tết 1" },
      { startDate: "2027-02-08", label: "Nghỉ Tết 2" },
    ]);

    expect(slots).toHaveLength(35);
    expect(slots[0].startDate).toBe("2026-09-07");
    expect(slots[0].endDate).toBe("2026-09-11");
    expect(slots[0].dayDates).toEqual([
      "2026-09-07",
      "2026-09-08",
      "2026-09-09",
      "2026-09-10",
      "2026-09-11",
    ]);

    // Không có slot nào rơi vào 2 tuần nghỉ Tết
    expect(slots.some((s) => s.startDate === "2027-02-01")).toBe(false);
    expect(slots.some((s) => s.startDate === "2027-02-08")).toBe(false);

    // Tuần 35 kết thúc trong tháng 5 năm sau
    expect(slots[34].academicWeekNumber).toBe(35);
    expect(slots[34].endDate.startsWith("2027-05")).toBe(true);
  });

  it("tính ngày nối tiếp cho chủ đề đã xếp lịch và bỏ qua chủ đề chưa xếp lịch (orderIndex = null)", () => {
    const map = computeScheduledThemeDates(
      {
        startDate: "2026-09-07",
        totalWeeks: 35,
        breakWeeks: [],
      },
      [
        { id: "t2", weekCount: 4, orderIndex: 2 },
        { id: "draft", weekCount: 3, orderIndex: null },
        { id: "t1", weekCount: 3, orderIndex: 1 },
      ],
    );

    expect(map.has("draft")).toBe(false);
    expect(map.get("t1")?.firstAcademicWeek).toBe(1);
    expect(map.get("t1")?.lastAcademicWeek).toBe(3);
    expect(map.get("t1")?.startDate).toBe("2026-09-07");

    expect(map.get("t2")?.firstAcademicWeek).toBe(4);
    expect(map.get("t2")?.lastAcademicWeek).toBe(7);
    expect(map.get("t2")?.startDate).toBe("2026-09-28");
  });
});
