import { describe, expect, it } from "vitest";
import { auditLessonPlan, auditThemePlan, auditWeekPlan } from "../qa-audit.js";
import { LessonPlanSchema, ThemePlanSchema, WeekPlanSchema } from "../types.js";

function makeCleanLesson(overrides: Record<string, unknown> = {}) {
  return LessonPlanSchema.parse({
    id: "lesson-1",
    themeName: "Những con vật yêu thích",
    branchName: "Những con vật nuôi trong gia đình",
    topic: "Vẽ đàn gà trong sân",
    domain: "Phát triển thẩm mỹ",
    lessonFormat: "traditional_art",
    objectives: {
      knowledge: ["Trẻ biết đặc điểm nổi bật của con gà."],
      skills: ["Trẻ biết phối hợp các nét cong, nét tròn để vẽ đàn gà cân đối."],
      attitude: ["Trẻ yêu quý các con vật nuôi trong gia đình."],
    },
    preparation: {
      teacher: ["Tranh mẫu đàn gà trong sân, nhạc bài hát Đàn gà trong sân."],
      children: ["Giấy A4, bút sáp màu."],
      space: "Trong lớp, bàn ghế xếp theo nhóm.",
    },
    steps: [
      {
        stageTitle: "1. Ổn định, gây hứng thú",
        teacherActivity: "Cô cho trẻ hát bài Đàn gà trong sân và trò chuyện về gia đình nhà gà.",
        childActivity: "Trẻ hát vui vẻ và kể tên gà trống, gà mái, gà con.",
      },
      {
        stageTitle: "2. Quan sát, đàm thoại và thực hiện",
        teacherActivity: "Cô cho trẻ quan sát tranh mẫu, gợi ý cách vẽ và bao quát hỗ trợ trẻ vẽ.",
        childActivity: "Trẻ nêu ý tưởng bố cục, tự chọn màu và vẽ đàn gà theo sáng tạo của mình.",
      },
    ],
    updatedAt: "2026-12-12T00:00:00.000Z",
    ...overrides,
  });
}

describe("qa-audit unified template checks", () => {
  it("passes a clean lesson with zero QA flags", () => {
    const flags = auditLessonPlan(makeCleanLesson());
    expect(flags).toEqual([]);
  });

  it("flags placeholder asterisks, TCVN3 mojibake, and blank cm measurement", () => {
    const lesson = makeCleanLesson({
      preparation: {
        teacher: ["Một băng giấy màu xanh =   cm"],
        children: ["Giấy A4"],
      },
      steps: [
        {
          stageTitle: "1. Khởi động",
          teacherActivity: "Dưới mặt đất có gì***********",
          childActivity: "Trẻ trả lời theo hiểu biết của mình về đàn gà.",
        },
      ],
    });
    const codes = auditLessonPlan(lesson).map((f) => f.code);
    expect(codes).toContain("PLACEHOLDER_OR_ENCODING_ERROR");
    expect(codes.filter((c) => c === "PLACEHOLDER_OR_ENCODING_ERROR").length).toBe(2);
  });

  it("flags empty STEAM elements and hardcoded external school names", () => {
    const lesson = makeCleanLesson({
      lessonFormat: "steam_5e",
      objectives: {
        knowledge: ["Trẻ biết đặc điểm con gà."],
        skills: ["Trẻ biết quan sát và so sánh."],
        attitude: ["Trẻ tích cực tham gia."],
        steamTags: ["S: Khoa học: Quan sát con vật", "- E: Kỹ thuật :"],
      },
      steps: [
        {
          stageTitle: "E1: Gắn kết",
          teacherActivity: "Chào đón các cô giáo Trường Mầm Non Tiên Sơn về dự giờ lớp 5B4.",
          childActivity: "Trẻ vỗ tay chào đón các cô và quan sát mô hình.",
        },
      ],
    });
    const codes = auditLessonPlan(lesson).map((f) => f.code);
    expect(codes).toContain("EMPTY_STEAM_ELEMENT");
    expect(codes).toContain("HARDCODED_EXTERNAL_REF");
  });

  it("flags teacher actions accidentally pasted into childActivity", () => {
    const lesson = makeCleanLesson({
      steps: [
        {
          stageTitle: "1. Ổn định",
          teacherActivity: "Cô trò chuyện cùng trẻ về đàn gà trong sân.",
          childActivity: "- Cô mở bài nhạc Đàn gà trong sân và cho trẻ vận động.",
        },
      ],
    });
    const codes = auditLessonPlan(lesson).map((f) => f.code);
    expect(codes).toContain("TEACHER_ACTION_IN_CHILD_COLUMN");
  });

  it("flags missing target letter in traditional_letters lessons and passes when all letters are taught", () => {
    const missingLetterLesson = makeCleanLesson({
      topic: "Làm quen chữ cái i, t, c",
      domain: "Phát triển ngôn ngữ",
      lessonFormat: "traditional_letters",
      steps: [
        {
          stageTitle: "1. Làm quen chữ i và chữ t",
          teacherActivity:
            "Cô giới thiệu chữ i, phân tích nét chữ i. Sau đó cô giới thiệu chữ t và so sánh chữ i với chữ t.",
          childActivity: "Trẻ phát âm chữ i, chữ t theo lớp, tổ, nhóm và cá nhân.",
        },
        {
          stageTitle: "2. Trò chơi củng cố",
          teacherActivity: "Cho trẻ tìm thẻ chữ cái i, t, c xung quanh lớp.",
          childActivity: "Trẻ hào hứng tham gia trò chơi tìm đúng thẻ chữ theo yêu cầu.",
        },
      ],
    });
    const missingFlags = auditLessonPlan(missingLetterLesson).filter(
      (f) => f.code === "MISSING_TARGET_LETTER",
    );
    expect(missingFlags.map((f) => f.matchedText)).toEqual(["c"]);

    const completeLetterLesson = makeCleanLesson({
      topic: "Làm quen chữ cái i, t, c",
      domain: "Phát triển ngôn ngữ",
      lessonFormat: "traditional_letters",
      steps: [
        {
          stageTitle: "1. Làm quen chữ i, t, c",
          teacherActivity:
            'Cô giới thiệu chữ "i", phân tích cấu tạo chữ i. Tiếp theo làm quen chữ "t". Cuối cùng cô giới thiệu chữ "c" gồm 1 nét cong hở phải.',
          childActivity: "Trẻ phát âm rõ ràng từng chữ cái i, t, c và nêu cấu tạo nét.",
        },
      ],
    });
    const completeFlags = auditLessonPlan(completeLetterLesson).filter(
      (f) => f.code === "MISSING_TARGET_LETTER",
    );
    expect(completeFlags).toEqual([]);

    const missingDiacriticLesson = makeCleanLesson({
      topic: "LQCC: b - d - đ",
      domain: "Phát triển ngôn ngữ",
      lessonFormat: "traditional_letters",
      steps: [
        {
          stageTitle: "1. Làm quen chữ b và d",
          teacherActivity: "Cô giới thiệu chữ b gồm 2 nét. Sau đó giới thiệu chữ d và so sánh b với d.",
          childActivity: "Trẻ phát âm chữ b, chữ d theo cô và so sánh hai chữ.",
        },
      ],
    });
    const diacriticFlags = auditLessonPlan(missingDiacriticLesson).filter(
      (f) => f.code === "MISSING_TARGET_LETTER",
    );
    expect(diacriticFlags.map((f) => f.matchedText)).toEqual(["đ"]);
  });

  it("flags math lesson leaking letter terminology and Tet/Spring leakage in Animal theme", () => {
    const lesson = makeCleanLesson({
      topic: "Thêm bớt trong phạm vi 8",
      domain: "Phát triển nhận thức",
      lessonFormat: "math_4step",
      steps: [
        {
          stageTitle: "1. Trải nghiệm",
          teacherActivity:
            "Chào mừng các bé đến với Hội xuân! Khi mảnh ghép mở ra số 8, cô khai thác hiểu biết của trẻ về chữ cái đó.",
          childActivity: "Trẻ hào hứng trả lời câu hỏi của cô về số 8.",
        },
      ],
    });
    const codes = auditLessonPlan(lesson).map((f) => f.code);
    expect(codes).toContain("OBJECT_MISMATCH");
    expect(codes).toContain("THEME_LEAKAGE");
  });

  it("flags missing and duplicate outdoor ND codes in WeekPlan", () => {
    const week = WeekPlanSchema.parse({
      id: "week-1",
      themeName: "Những con vật yêu thích",
      branchName: "Những con vật nuôi trong gia đình",
      templateStyle: "mau_2",
      outdoorContents: [
        { code: "ND1", title: "Quan sát con gà" },
        { code: "ND2", title: "Quan sát con mèo" },
        { code: "ND2", title: "Quan sát con vịt" },
      ],
      days: [
        {
          id: "d1",
          dayOfWeek: 2,
          learningActivity: { topic: "Dạy hát Đàn gà trong sân" },
          outdoorRefCode: "ND1",
        },
        {
          id: "d2",
          dayOfWeek: 3,
          learningActivity: { topic: "Khám phá con gà, con vịt" },
          outdoorRefCode: "ND4",
        },
      ],
      updatedAt: "2026-12-12T00:00:00.000Z",
    });
    const codes = auditWeekPlan(week).map((f) => f.code);
    expect(codes).toContain("DUPLICATE_OUTDOOR_CODE");
    expect(codes).toContain("MISSING_OUTDOOR_REF_CODE");
  });

  it("flags TCVN3 encoding error in ThemePlan", () => {
    const theme = ThemePlanSchema.parse({
      id: "theme-1",
      themeName: "Những con vật yêu thích",
      branches: [{ id: "b1", weekNumber: 1, branchName: "Con vật nuôi trong gia đình" }],
      goals: [
        { id: "g1", domain: "Phát triển thể chất", objective: "MT4", content: "TiÕn hµnh vận động" },
        { id: "g2", domain: "Phát triển nhận thức", objective: "MT49" },
        { id: "g3", domain: "Phát triển ngôn ngữ", objective: "MT81" },
        { id: "g4", domain: "Phát triển tình cảm và kỹ năng xã hội", objective: "MT114" },
        { id: "g5", domain: "Phát triển thẩm mỹ", objective: "MT143" },
      ],
      updatedAt: "2026-12-12T00:00:00.000Z",
    });
    const codes = auditThemePlan(theme).map((f) => f.code);
    expect(codes).toContain("PLACEHOLDER_OR_ENCODING_ERROR");
  });
});
