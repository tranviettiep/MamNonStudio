import qaKeywords from "../qa-keywords.json" with { type: "json" };
import { dayOfWeekLabel, type LessonPlan, type QaFlag, type ThemePlan, type WeekPlan } from "./types.js";

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function scanThemeAndObjectIssues(
  contextText: string,
  blocks: Array<{ section: string; text: string; topicContext?: string }>,
): QaFlag[] {
  const flags: QaFlag[] = [];
  const normContext = normalize(contextText);

  for (const rule of qaKeywords.themeLeakageRules) {
    const belongsToTheme = rule.ownerPatterns.some((pattern) =>
      normContext.includes(normalize(pattern)),
    );
    if (belongsToTheme) continue;

    for (const block of blocks) {
      const normBlock = normalize(block.text);
      for (const phrase of rule.leakPhrases) {
        if (normBlock.includes(normalize(phrase))) {
          flags.push({
            code: "THEME_LEAKAGE",
            severity: "warning",
            section: block.section,
            message: `Nghi sót nội dung từ chủ đề "${rule.themeGroup}" ("${phrase}") — cần duyệt lại cho khớp chủ đề hiện tại.`,
            matchedText: phrase,
          });
          break;
        }
      }
    }
  }

  for (const block of blocks) {
    const normTopicContext = normalize(block.topicContext ?? contextText);
    const normBlock = normalize(block.text);
    for (const pair of qaKeywords.objectMismatchPairs) {
      const matchesTopic = pair.topicTerms.some((term) => normTopicContext.includes(normalize(term)));
      if (!matchesTopic) continue;

      for (const conflict of pair.conflictingTerms) {
        const normConflict = normalize(conflict);
        if (normTopicContext.includes(normConflict)) continue;
        if (normBlock.includes(normConflict)) {
          flags.push({
            code: "OBJECT_MISMATCH",
            severity: "warning",
            section: block.section,
            message: `${pair.reason} (phát hiện cụm từ "${conflict}").`,
            matchedText: conflict,
          });
          break;
        }
      }
    }
  }

  return flags;
}

function collectLessonTextBlocks(lesson: LessonPlan): Array<{ section: string; text: string }> {
  const blocks: Array<{ section: string; text: string }> = [];

  if (lesson.objectives.knowledge.length > 0) {
    blocks.push({ section: "Mục tiêu - Kiến thức", text: lesson.objectives.knowledge.join("\n") });
  }
  if (lesson.objectives.skills.length > 0) {
    blocks.push({ section: "Mục tiêu - Kỹ năng", text: lesson.objectives.skills.join("\n") });
  }
  if (lesson.objectives.attitude.length > 0) {
    blocks.push({ section: "Mục tiêu - Thái độ", text: lesson.objectives.attitude.join("\n") });
  }
  if (lesson.preparation.teacher.length > 0 || lesson.preparation.children.length > 0 || lesson.preparation.space) {
    blocks.push({
      section: "Chuẩn bị",
      text: [
        ...lesson.preparation.teacher,
        ...lesson.preparation.children,
        lesson.preparation.space ?? "",
      ].join("\n"),
    });
  }

  lesson.steps.forEach((step, idx) => {
    const label = step.stageTitle?.trim() || `Hoạt động ${idx + 1}`;
    blocks.push({
      section: `Tiến trình — ${label}`,
      text: [
        step.stageTitle,
        step.teacherActivity,
        step.childActivity,
        step.guidingQuestions ?? "",
        step.situationHandling ?? "",
      ].join("\n"),
    });
  });

  if (lesson.extensions) {
    const extText = [
      lesson.extensions.corners ?? "",
      lesson.extensions.outdoor ?? "",
      lesson.extensions.afternoon ?? "",
      lesson.extensions.parentCoordination ?? "",
      ...(lesson.extensions.resources ?? []),
    ].join("\n");
    if (extText.trim()) {
      blocks.push({ section: "Hoạt động mở rộng", text: extText });
    }
  }

  return blocks;
}

export function auditLessonPlan(lesson: LessonPlan): QaFlag[] {
  const flags: QaFlag[] = [];

  if (!lesson.topic || !lesson.topic.trim()) {
    flags.push({
      code: "MISSING_TOPIC",
      severity: "error",
      section: "Thông tin chung",
      message: "Chưa có tên đề tài bài học.",
    });
  }

  if (lesson.objectives.knowledge.filter((s) => s.trim()).length === 0) {
    flags.push({
      code: "MISSING_OBJECTIVE_KNOWLEDGE",
      severity: "error",
      section: "Mục đích - Yêu cầu",
      message: "Thiếu mục tiêu Kiến thức.",
    });
  }

  if (lesson.objectives.skills.filter((s) => s.trim()).length === 0) {
    flags.push({
      code: "MISSING_OBJECTIVE_SKILLS",
      severity: "error",
      section: "Mục đích - Yêu cầu",
      message: "Thiếu mục tiêu Kỹ năng.",
    });
  }

  if (lesson.objectives.attitude.filter((s) => s.trim()).length === 0) {
    flags.push({
      code: "MISSING_OBJECTIVE_ATTITUDE",
      severity: "error",
      section: "Mục đích - Yêu cầu",
      message: "Thiếu mục tiêu Thái độ.",
    });
  }

  if (
    lesson.preparation.teacher.filter((s) => s.trim()).length === 0 &&
    lesson.preparation.children.filter((s) => s.trim()).length === 0
  ) {
    flags.push({
      code: "MISSING_PREPARATION",
      severity: "warning",
      section: "Chuẩn bị",
      message: "Chưa ghi đồ dùng chuẩn bị của cô và của trẻ.",
    });
  }

  if (lesson.steps.length === 0) {
    flags.push({
      code: "MISSING_STEPS",
      severity: "error",
      section: "Tiến trình hoạt động",
      message: "Chưa có các bước tiến trình hoạt động.",
    });
  } else {
    let sparseChildRows = 0;
    lesson.steps.forEach((step, idx) => {
      const label = step.stageTitle?.trim() || `Bước ${idx + 1}`;
      if (!step.teacherActivity.trim()) {
        flags.push({
          code: "EMPTY_TEACHER_COLUMN",
          severity: "error",
          section: `Tiến trình — ${label}`,
          message: `Cột "Hoạt động của cô" đang để trống ở ${label}.`,
        });
      }
      if (!step.childActivity.trim()) {
        flags.push({
          code: "EMPTY_CHILD_COLUMN",
          severity: "warning",
          section: `Tiến trình — ${label}`,
          message: `Cột "Hoạt động của trẻ" đang để trống ở ${label}.`,
        });
      } else if (step.childActivity.trim().length < 15) {
        sparseChildRows += 1;
      }
    });

    if (sparseChildRows === lesson.steps.length && lesson.steps.length > 0) {
      flags.push({
        code: "SPARSE_CHILD_COLUMN",
        severity: "warning",
        section: "Tiến trình hoạt động",
        message: 'Cột "Hoạt động của trẻ" còn hơi ngắn, nên bổ sung thêm câu trả lời hoặc thao tác dự kiến của trẻ.',
      });
    }

    if (lesson.tableMode === "4col") {
      const hasCol4 = lesson.steps.some(
        (s) => Boolean(s.guidingQuestions?.trim()) || Boolean(s.situationHandling?.trim()),
      );
      if (!hasCol4) {
        flags.push({
          code: "EMPTY_4COL_GUIDANCE",
          severity: "warning",
          section: "Tiến trình hoạt động",
          message: "Đang chọn bảng 4 cột dự giờ nhưng chưa có câu hỏi gợi mở hoặc tình huống sư phạm ở cột thứ 4.",
        });
      }
    }
  }

  const contextText = `${lesson.themeName} ${lesson.branchName} ${lesson.topic}`;
  const blocks = collectLessonTextBlocks(lesson).map((b) => ({
    ...b,
    topicContext: `${lesson.topic} ${lesson.branchName}`,
  }));
  flags.push(...scanThemeAndObjectIssues(contextText, blocks));

  return flags;
}

export function auditWeekPlan(week: WeekPlan): QaFlag[] {
  const flags: QaFlag[] = [];

  if (!week.branchName.trim()) {
    flags.push({
      code: "MISSING_WEEK_BRANCH",
      severity: "error",
      section: "Thông tin tuần",
      message: "Chưa nhập tên chủ đề nhánh của tuần.",
    });
  }

  const blocks: Array<{ section: string; text: string; topicContext?: string }> = [
    { section: "Đón trẻ & Trò chuyện", text: week.greetingAndChat },
    { section: "Thể dục sáng", text: week.morningExercise },
  ];

  for (const nd of week.outdoorContents) {
    blocks.push({
      section: `Chơi ngoài trời (${nd.code})`,
      text: [nd.title, nd.activeGame, nd.freePlay, nd.goal, nd.preparation, nd.steps].join("\n"),
      topicContext: `${nd.title} ${week.branchName}`,
    });
  }

  for (const corner of week.cornerActivities) {
    blocks.push({
      section: `Hoạt động góc — ${corner.cornerName}`,
      text: [corner.content, corner.goal, corner.preparation, corner.howToPlay].join("\n"),
    });
  }

  for (const day of week.days) {
    const label = dayOfWeekLabel(day.dayOfWeek);
    if (!day.isHoliday && !day.learningActivity.topic.trim()) {
      flags.push({
        code: "MISSING_DAY_TOPIC",
        severity: "warning",
        section: `Kế hoạch ${label}`,
        message: `${label} chưa có đề tài Hoạt động học.`,
      });
    }
    blocks.push({
      section: `Kế hoạch ${label}`,
      text: [
        day.greetingAndExercise,
        day.learningActivity.topic,
        day.cornersNote,
        day.outdoorSummary,
        day.outdoorDetail,
        day.afternoonActivity,
      ].join("\n"),
      topicContext: `${day.learningActivity.topic} ${day.outdoorSummary} ${week.branchName}`,
    });
  }

  flags.push(...scanThemeAndObjectIssues(`${week.themeName} ${week.branchName}`, blocks));
  return flags;
}

export function auditThemePlan(theme: ThemePlan): QaFlag[] {
  const flags: QaFlag[] = [];

  if (!theme.themeName.trim()) {
    flags.push({
      code: "MISSING_THEME_NAME",
      severity: "error",
      section: "Thông tin chủ đề",
      message: "Chưa có tên chủ đề lớn.",
    });
  }

  if (theme.branches.length === 0) {
    flags.push({
      code: "MISSING_THEME_BRANCHES",
      severity: "warning",
      section: "Dự kiến chủ đề",
      message: "Chưa có danh sách chủ đề nhánh theo tuần.",
    });
  }

  const requiredDomains = [
    "Phát triển thể chất",
    "Phát triển nhận thức",
    "Phát triển ngôn ngữ",
    "Phát triển tình cảm và kỹ năng xã hội",
    "Phát triển thẩm mỹ",
  ];
  const presentDomains = new Set(
    theme.goals
      .filter((g) => g.objective.trim().length > 0)
      .map((g) => normalize(g.domain)),
  );
  for (const domain of requiredDomains) {
    if (!presentDomains.has(normalize(domain))) {
      flags.push({
        code: "MISSING_THEME_DOMAIN",
        severity: "warning",
        section: "I. Mục tiêu",
        message: `Chưa có mục tiêu cho lĩnh vực "${domain}".`,
      });
    }
  }

  const blocks: Array<{ section: string; text: string }> = [];
  for (const b of theme.branches) {
    blocks.push({
      section: `Dự kiến Tuần ${b.weekNumber}`,
      text: `${b.branchName}\n${b.notes ?? ""}`,
    });
  }
  for (const g of theme.goals) {
    blocks.push({
      section: `Mục tiêu (${g.domain}${g.mtCode ? ` — ${g.mtCode}` : ""})`,
      text: `${g.objective}\n${g.content}\n${g.educationalActivity}`,
    });
  }
  const prepText = [
    ...theme.preparation.inClass,
    ...theme.preparation.outOfClass,
    ...theme.preparation.classroomDecoration,
    ...theme.preparation.parentCoordination,
  ].join("\n");
  if (prepText.trim()) {
    blocks.push({ section: "II. Yêu cầu, chuẩn bị", text: prepText });
  }

  const contextText = `${theme.themeName} ${theme.branches.map((b) => b.branchName).join(" ")}`;
  flags.push(...scanThemeAndObjectIssues(contextText, blocks));
  return flags;
}
