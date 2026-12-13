import { describe, expect, it } from "vitest";
import {
  buildFullThemeDocxUint8Array,
  buildThemeDocxUint8Array,
  DEFAULT_CLASS_PROFILE,
  LessonPlanSchema,
  ThemePlanSchema,
  WeekPlanSchema,
} from "../index.js";

describe("full theme DOCX export", () => {
  it("bundles theme overview, all weeks, days, and detailed lessons into one DOCX", async () => {
    const profile = {
      ...DEFAULT_CLASS_PROFILE,
      schoolName: "Trường Mầm non Thành Lợi",
      className: "Lớp 5-6 tuổi A1",
      teacherName: "Phạm Thị Mơ",
      templateStyle: "mau_2" as const,
    };

    const lesson = LessonPlanSchema.parse({
      id: "lesson-1",
      dayId: "day-1",
      updatedAt: "2026-09-07T00:00:00.000Z",
      themeName: "Trường mầm non",
      branchName: "Trường mầm non của bé",
      topic: "Vẽ trường mầm non của bé",
      domain: "Phát triển thẩm mỹ",
      lessonFormat: "traditional_art",
      objectives: {
        knowledge: ["Trẻ biết đặc điểm ngôi trường mầm non"],
        skills: ["Kỹ năng vẽ bố cục cân đối, tô màu đều"],
        attitude: ["Yêu quý trường lớp và giữ gìn sản phẩm"],
      },
      preparation: {
        teacher: ["Tranh mẫu vẽ trường mầm non"],
        children: ["Giấy A4, bút sáp màu"],
      },
      steps: [
        {
          stageTitle: "1. Ổn định tổ chức, gây hứng thú",
          teacherActivity: "Cô cùng trẻ hát bài Trường chúng cháu là trường mầm non.",
          childActivity: "Trẻ hát vui vẻ và trò chuyện cùng cô về ngôi trường.",
        },
      ],
    });

    const week = WeekPlanSchema.parse({
      id: "week-1",
      themeId: "theme-1",
      updatedAt: "2026-09-07T00:00:00.000Z",
      themeName: "Trường mầm non",
      branchName: "Trường mầm non của bé",
      weekNumber: 1,
      weekInTheme: 1,
      startDate: "2026-09-07",
      endDate: "2026-09-11",
      morningExercise: "Tập theo nhạc bài Trường chúng cháu là trường mầm non.",
      outdoorContents: [
        {
          code: "ND1",
          title: "Quan sát sân trường mầm non",
          appliedDays: "Thứ 2, Thứ 4",
          activeGame: "Mèo đuổi chuột",
          freePlay: "Chơi đồ chơi ngoài trời",
          goal: "Trẻ nhận biết khu vực sân trường",
          preparation: "Sân sạch, an toàn",
          steps: "Khởi động -> Quan sát -> Trò chơi -> Chơi tự do",
        },
      ],
      cornerActivities: [
        {
          cornerName: "Góc xây dựng",
          content: "Xây trường mầm non",
          goal: "Phối hợp xây khu vui chơi",
          preparation: "Khối gỗ, cây xanh",
          howToPlay: "Thỏa thuận vai chơi và lắp ghép",
        },
      ],
      days: [
        {
          id: "day-1",
          dayOfWeek: 2,
          date: "2026-09-07",
          outdoorRefCode: "ND1",
          learningActivity: {
            domain: "Phát triển thẩm mỹ",
            topic: "Vẽ trường mầm non của bé",
            lessonId: "lesson-1",
          },
          afternoonActivity: "Hoàn thiện tranh vẽ",
        },
      ],
    });

    const theme = ThemePlanSchema.parse({
      id: "theme-1",
      themeName: "Trường mầm non",
      updatedAt: "2026-09-07T00:00:00.000Z",
      weekCount: 1,
      orderIndex: 1,
      startDate: "2026-09-07",
      endDate: "2026-09-11",
      branches: [
        {
          id: "branch-1",
          weekNumber: 1,
          branchName: "Trường mầm non của bé",
          startDate: "2026-09-07",
          endDate: "2026-09-11",
          notes: "Khai giảng",
        },
      ],
      goals: [
        {
          id: "g-1",
          domain: "Phát triển thẩm mỹ",
          mtCode: "MT105",
          objective: "Trẻ thể hiện cảm xúc về trường mầm non qua hoạt động tạo hình",
          content: "Vẽ trường mầm non",
          educationalActivity: "Tạo hình: Vẽ trường mầm non của bé",
        },
      ],
      preparation: {
        inClass: ["Tranh ảnh trường lớp"],
        outOfClass: ["Sân chơi ngoài trời"],
        classroomDecoration: ["Trang trí góc chủ đề Trường mầm non"],
        parentCoordination: ["Phối hợp sưu tầm học liệu"],
      },
    });

    const summaryBytes = await buildThemeDocxUint8Array(theme, [week], profile);
    const fullBytes = await buildFullThemeDocxUint8Array(
      theme,
      [week],
      { [lesson.id]: lesson },
      profile,
    );

    // Valid ZIP/DOCX magic bytes ('PK')
    expect(summaryBytes[0]).toBe(0x50);
    expect(summaryBytes[1]).toBe(0x4b);
    expect(fullBytes[0]).toBe(0x50);
    expect(fullBytes[1]).toBe(0x4b);

    // Full theme DOCX includes weekly plans, outdoor/corner blocks, day plans, and full lesson steps
    expect(fullBytes.length).toBeGreaterThan(summaryBytes.length);
  });
});
