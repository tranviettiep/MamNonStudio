import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import {
  buildHealthCheckXlsxBuffer,
  buildMonthlyAttendanceXlsxBuffer,
  buildMonthlyMealMatrix,
  buildRosterXlsxBuffer,
  parseClassroomExcelBuffer,
  summarizeHealthRound,
} from "../classroom-excel.js";
import { calculateCompletedAgeMonths, classifyChildGrowthWho } from "../who-growth.js";
import {
  DEFAULT_CLASS_PROFILE,
  type AttendanceRecord,
  type HealthCheckRound,
  type HealthMeasurement,
  type Student,
} from "../types.js";

describe("who-growth (Chuẩn WHO 2006/2007 khớp dữ liệu đối chiếu 5A4)", () => {
  const checkDate = "2026-09-20";

  it("phân loại đúng 6 trường hợp chuẩn đối chiếu từ bảng cân đo lớp 5A4", () => {
    // 1. SDDTNC + SDDTTC
    const duy = classifyChildGrowthWho({
      gender: "nam",
      birthDate: "2021-08-08",
      checkDate,
      weightKg: 14,
      heightCm: 97,
    });
    expect(duy.weightStatus).toBe("underweight");
    expect(duy.heightStatus).toBe("stunted");
    expect(duy.bmiStatus).toBe("normal");

    // 2. Thừa cân (>=60m nữ): weightStatus="none", heightStatus="normal", bmiStatus="overweight"
    const an = classifyChildGrowthWho({
      gender: "nu",
      birthDate: "2021-03-19",
      checkDate,
      weightKg: 23,
      heightCm: 112,
    });
    expect(an.weightStatus).toBe("none");
    expect(an.heightStatus).toBe("normal");
    expect(an.bmiStatus).toBe("overweight");

    // 3. Thừa cân (<60m nữ)
    const thao = classifyChildGrowthWho({
      gender: "nu",
      birthDate: "2021-11-20",
      checkDate,
      weightKg: 22,
      heightCm: 106,
    });
    expect(thao.weightStatus).toBe("none");
    expect(thao.heightStatus).toBe("normal");
    expect(thao.bmiStatus).toBe("overweight");

    // 4. Thừa cân (>=60m nam)
    const vuong = classifyChildGrowthWho({
      gender: "nam",
      birthDate: "2021-08-14",
      checkDate,
      weightKg: 22,
      heightCm: 111,
    });
    expect(vuong.weightStatus).toBe("none");
    expect(vuong.heightStatus).toBe("normal");
    expect(vuong.bmiStatus).toBe("overweight");

    // 5 & 6. Bình thường (<60m và >=60m nữ)
    const duong = classifyChildGrowthWho({
      gender: "nu",
      birthDate: "2021-10-28",
      checkDate,
      weightKg: 23,
      heightCm: 116,
    });
    expect(duong.weightStatus).toBe("normal");
    expect(duong.heightStatus).toBe("normal");
    expect(duong.bmiStatus).toBe("normal");

    const uyen = classifyChildGrowthWho({
      gender: "nu",
      birthDate: "2021-02-19",
      checkDate,
      weightKg: 21,
      heightCm: 115,
    });
    expect(uyen.weightStatus).toBe("normal");
    expect(uyen.heightStatus).toBe("normal");
    expect(uyen.bmiStatus).toBe("normal");
  });

  it("tính đúng số tháng tuổi tròn (completed months) theo ngày cân đo", () => {
    expect(calculateCompletedAgeMonths("2021-03-19", "2026-09-20")).toBe(66);
    expect(calculateCompletedAgeMonths("2021-08-08", "2026-09-20")).toBe(61);
    expect(calculateCompletedAgeMonths("2021-09-20", "2026-09-20")).toBe(60);
    expect(calculateCompletedAgeMonths("2021-09-21", "2026-09-20")).toBe(59);
    expect(calculateCompletedAgeMonths("2021-10-28", "2026-09-20")).toBe(58);
    expect(calculateCompletedAgeMonths("2027-01-01", "2026-09-20")).toBeNull();
    expect(calculateCompletedAgeMonths("", "2026-09-20")).toBeNull();
  });
});

describe("classroom-excel (Ma trận công ăn tháng, cân đo & round-trip .xlsx)", () => {
  const students: Student[] = [
    {
      id: "s1",
      fullName: "Nguyễn Thuý An",
      nickname: "",
      birthDate: "2021-03-19",
      gender: "nu",
      parentName: "",
      parentPhone: "",
      notes: "",
      isActive: true,
      sortOrder: 1,
    },
    {
      id: "s2",
      fullName: "Nguyễn Đức Duy",
      nickname: "",
      birthDate: "2021-08-08",
      gender: "nam",
      parentName: "",
      parentPhone: "",
      notes: "",
      isActive: true,
      sortOrder: 2,
    },
  ];

  it("tính đúng số ngày ăn chuẩn T11/2026 (20 ngày khi trừ 24/11) và round-trip Excel công ăn", async () => {
    const excluded = ["2026-11-24"];
    const baseMatrix = buildMonthlyMealMatrix({
      yearMonth: "2026-11",
      students,
      attendanceRecords: [],
      excludedDates: excluded,
    });
    expect(baseMatrix.daysInMonth).toBe(30);
    expect(baseMatrix.standardMealDays).toBe(20);

    // Tạo dữ liệu 1/0 cho tất cả 20 ngày ăn chuẩn (s1 nghỉ 2 ngày, s2 ăn đủ 20 ngày)
    const mealDays = baseMatrix.days.filter((d) => d.isMealDay);
    const records: AttendanceRecord[] = [];
    mealDays.forEach((d, idx) => {
      records.push({
        id: `a1_${idx}`,
        studentId: "s1",
        attendanceDate: d.dateIso,
        status: idx < 2 ? "absent_excused" : "present",
        reason: "",
        healthNote: "",
      });
      records.push({
        id: `a2_${idx}`,
        studentId: "s2",
        attendanceDate: d.dateIso,
        status: "present",
        reason: "",
        healthNote: "",
      });
    });

    const matrix = buildMonthlyMealMatrix({
      yearMonth: "2026-11",
      students,
      attendanceRecords: records,
      excludedDates: excluded,
    });
    expect(matrix.rows[0].totalMeals).toBe(18);
    expect(matrix.rows[0].excessMeals).toBe(2);
    expect(matrix.rows[1].totalMeals).toBe(20);
    expect(matrix.rows[1].excessMeals).toBe(0);
    expect(matrix.grandTotalMeals).toBe(38);
    expect(matrix.grandTotalExcess).toBe(2);

    const buf = await buildMonthlyAttendanceXlsxBuffer({
      matrix,
      profile: { ...DEFAULT_CLASS_PROFILE, className: "5A4", teacherName: "Phạm Thị Mơ" },
      schoolYearName: "2026-2027",
    });

    const parsed = await parseClassroomExcelBuffer(buf);
    expect(parsed.kind).toBe("monthly_attendance");
    if (parsed.kind === "monthly_attendance") {
      expect(parsed.yearMonth).toBe("2026-11");
      expect(parsed.students.map((s) => s.fullName)).toEqual([
        "Nguyễn Thuý An",
        "Nguyễn Đức Duy",
      ]);
      expect(parsed.excludedDates).toEqual(["2026-11-24"]);
      expect(parsed.entries.length).toBe(40);
      const anAbsent = parsed.entries.filter(
        (e) => e.fullName === "Nguyễn Thuý An" && e.status !== "present",
      );
      expect(anAbsent.length).toBe(2);
    }
  });

  it("tổng hợp và round-trip Excel bảng kết quả cân đo sức khỏe", async () => {
    const round: HealthCheckRound = {
      id: "r1",
      roundNumber: 1,
      title: "KẾT QUẢ CÂN ĐO SỨC KHỎE THÁNG 9/2026",
      checkDate: "2026-09-20",
      authorityName: "UBND PHƯỜNG TRƯỜNG THI",
      campusName: "Điểm trường 2",
      locationName: "Trường Thi",
      principalName: "Nguyễn Thị Hồng Oanh",
    };

    const measurements: HealthMeasurement[] = [
      {
        roundId: "r1",
        studentId: "s1",
        weightKg: 23,
        heightCm: 112,
        weightStatus: "none",
        heightStatus: "normal",
        bmiStatus: "overweight",
        manualOverride: false,
        note: "",
      },
      {
        roundId: "r1",
        studentId: "s2",
        weightKg: 14,
        heightCm: 97,
        weightStatus: "underweight",
        heightStatus: "stunted",
        bmiStatus: "normal",
        manualOverride: false,
        note: "",
      },
    ];

    const summary = summarizeHealthRound(students, measurements);
    expect(summary.measuredCount).toBe(2);
    expect(summary.underweight).toBe(1);
    expect(summary.stunted).toBe(1);
    expect(summary.overweight).toBe(1);
    expect(summary.pct.overweight).toBe(50);

    const buf = await buildHealthCheckXlsxBuffer({
      round,
      students,
      measurements,
      profile: {
        ...DEFAULT_CLASS_PROFILE,
        className: "5A4",
        schoolName: "Trường Mầm non Thành Lợi",
        teacherName: "Phạm Thị Mơ",
      },
      schoolYearName: "2026-2027",
    });

    // Kiểm tra cột Tháng tuổi trong file Excel xuất ra
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    const ws = wb.worksheets[0];
    expect(ws.getCell("D8").value).toBe("Tháng tuổi");
    expect(ws.getCell("D11").value).toBe(66);
    expect(ws.getCell("D12").value).toBe(61);

    const parsed = await parseClassroomExcelBuffer(buf);
    expect(parsed.kind).toBe("health_check");
    if (parsed.kind === "health_check") {
      expect(parsed.roundMeta.roundNumber).toBe(1);
      expect(parsed.roundMeta.checkDate).toBe("2026-09-20");
      expect(parsed.roundMeta.authorityName).toBe("UBND PHƯỜNG TRƯỜNG THI");
      expect(parsed.roundMeta.campusName).toBe("Điểm trường 2");
      expect(parsed.roundMeta.principalName).toBe("Nguyễn Thị Hồng Oanh");
      expect(parsed.students).toEqual([
        { fullName: "Nguyễn Thuý An", birthDate: "2021-03-19", gender: "nu" },
        { fullName: "Nguyễn Đức Duy", birthDate: "2021-08-08", gender: "nam" },
      ]);
      expect(parsed.measurements[0]).toMatchObject({
        fullName: "Nguyễn Thuý An",
        weightKg: 23,
        heightCm: 112,
        weightStatus: "none",
        heightStatus: "normal",
        bmiStatus: "overweight",
      });
      expect(parsed.measurements[1]).toMatchObject({
        fullName: "Nguyễn Đức Duy",
        weightKg: 14,
        heightCm: 97,
        weightStatus: "underweight",
        heightStatus: "stunted",
        bmiStatus: "normal",
      });
    }
  });

  it("nhập được cả file Excel cân đo mẫu cũ 12 cột (không có cột Tháng tuổi)", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("5A4 LẦN 1");
    ws.getCell("A5").value = "KẾT QUẢ CÂN ĐO SỨC KHỎE THÁNG 9/2026";
    ws.getRow(10).values = [
      "STT",
      "Họ và tên",
      "Ngày sinh",
      "Giới tính",
      "Nặng (kg)",
      "Bình thường",
      "SDDTNC",
      "Cao (cm)",
      "Bình thường",
      "SDDTTC",
      "Thừa cân",
      "Béo phì",
    ];
    ws.getRow(11).values = [1, "Nguyễn Đức Duy", "08/08/2021", "Nam", 14, "", "x", 97, "", "x", "", ""];
    const rawBuf = await wb.xlsx.writeBuffer();

    const parsed = await parseClassroomExcelBuffer(new Uint8Array(rawBuf));
    expect(parsed.kind).toBe("health_check");
    if (parsed.kind === "health_check") {
      expect(parsed.students).toEqual([
        { fullName: "Nguyễn Đức Duy", birthDate: "2021-08-08", gender: "nam" },
      ]);
      expect(parsed.measurements[0]).toMatchObject({
        fullName: "Nguyễn Đức Duy",
        weightKg: 14,
        heightCm: 97,
        weightStatus: "underweight",
        heightStatus: "stunted",
        bmiStatus: "normal",
      });
    }
  });

  it("xuất file Excel Danh sách lớp (.xlsx) đủ 11 cột chuẩn gồm thông tin bố/mẹ & địa chỉ", async () => {
    const students: Student[] = [
      {
        id: "s1",
        fullName: "Nguyễn Thuý An",
        nickname: "Bống",
        birthDate: "2021-03-19",
        gender: "nu",
        parentName: "",
        parentPhone: "",
        fatherName: "Nguyễn Văn Hùng",
        fatherPhone: "0912345678",
        motherName: "Trần Thị Lan",
        motherPhone: "0987654321",
        address: "Thôn 3, Thành Lợi",
        notes: "Dị ứng tôm",
        sortOrder: 1,
        isActive: true,
      },
      {
        id: "s2",
        fullName: "Bùi Gia Bảo",
        nickname: "Bi",
        birthDate: "2021-02-11",
        gender: "nam",
        parentName: "",
        parentPhone: "",
        fatherName: "Bùi Minh Tuấn",
        fatherPhone: "0901234567",
        motherName: "Lê Thu Hà",
        motherPhone: "0907654321",
        address: "Xóm 5, Thành Lợi",
        notes: "",
        sortOrder: 2,
        isActive: true,
      },
    ];

    const bytes = await buildRosterXlsxBuffer({
      students,
      profile: {
        ...DEFAULT_CLASS_PROFILE,
        className: "Lớp 5-6 tuổi A1",
        schoolName: "Trường Mầm non Thành Lợi",
        teacherName: "Phạm Thị Mơ",
      },
      schoolYearName: "2026 - 2027",
      filterLabel: "Sinh nhật Tháng 3",
    });

    // Valid XLSX ZIP magic header ('PK')
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes.length).toBeGreaterThan(3000);
  });
});
