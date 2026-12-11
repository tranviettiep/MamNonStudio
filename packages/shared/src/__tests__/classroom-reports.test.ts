import { describe, expect, it } from "vitest";
import {
  buildAttendanceCsv,
  summarizeAttendanceForDiary,
} from "../classroom-reports.js";
import type { AttendanceRecord, Student } from "../types.js";

describe("classroom-reports (Điểm danh -> Nhật ký ngày & xuất Excel CSV)", () => {
  const students: Student[] = [
    { id: "s1", fullName: "Nguyễn Minh An", nickname: "Bông", gender: "nu", parentName: "", parentPhone: "", notes: "", isActive: true, sortOrder: 1 },
    { id: "s2", fullName: "Trần Gia Bảo", nickname: "Ken", gender: "nam", parentName: "", parentPhone: "", notes: "", isActive: true, sortOrder: 2 },
    { id: "s3", fullName: "Lê Hà Chi", nickname: "", gender: "nu", parentName: "", parentPhone: "", notes: "", isActive: true, sortOrder: 3 },
  ];

  const records: AttendanceRecord[] = [
    { id: "r1", studentId: "s1", attendanceDate: "2026-09-07", status: "present", reason: "", healthNote: "Ăn ngon miệng" },
    { id: "r2", studentId: "s2", attendanceDate: "2026-09-07", status: "absent_excused", reason: "Sốt nhẹ", healthNote: "" },
    { id: "r3", studentId: "s3", attendanceDate: "2026-09-07", status: "absent_unexcused", reason: "", healthNote: "" },
  ];

  it("tổng hợp chính xác Sĩ số, Vắng, Lý do và Sức khỏe để đổ vào mục VI. Nhật ký ngày", () => {
    const summary = summarizeAttendanceForDiary(students, records);
    expect(summary.totalActive).toBe(3);
    expect(summary.presentCount).toBe(1);
    expect(summary.absentCount).toBe(2);
    expect(summary.diaryPatch.attendance).toBe("1/3");
    expect(summary.diaryPatch.absentCount).toBe("2");
    expect(summary.diaryPatch.absentReason).toContain("Trần Gia Bảo (Ken): Sốt nhẹ");
    expect(summary.diaryPatch.absentReason).toContain("Lê Hà Chi: Không phép");
    expect(summary.diaryPatch.healthStatus).toContain("Nguyễn Minh An (Bông): Ăn ngon miệng");
  });

  it("xuất CSV điểm danh có UTF-8 BOM mở chuẩn tiếng Việt trong Excel", () => {
    const csv = buildAttendanceCsv("2026-09-07", students, records);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Nguyễn Minh An");
    expect(csv).toContain("Vắng có phép");
    expect(csv).toContain("Sốt nhẹ");
  });
});
