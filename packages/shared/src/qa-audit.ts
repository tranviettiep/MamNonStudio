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

const PLACEHOLDER_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /\*{4,}/, reason: "Phát hiện ký tự chờ '****' chưa xóa sạch." },
  { regex: /TiÕn\s*hµnh|Môc\s*®Ých|ChuÈn\s*bÞ/i, reason: "Phát hiện lỗi mã hóa font TCVN3." },
  { regex: /=\s+cm\b/i, reason: "Phát hiện số đo để trống ('= cm')." },
];

const EMPTY_STEAM_ELEMENT_REGEX =
  /^\s*[-•+*]?\s*(?:[STEAM]\s*[-:]\s*)?(?:Khoa học|Công nghệ|Kỹ thuật|Kĩ thuật|Nghệ thuật|Toán)\s*(?:\([STEAM]\))?\s*:\s*$/im;

const HARDCODED_EXTERNAL_REF_REGEX =
  /\b(?:trường\s+(?:mầm\s+non|mn|nm)\s+(?:tiên\s+sơn|thành\s+lợi)|lớp\s+5b[34]|cô\s+bắc\s*\(\s*ht\s*\))/i;

const TEACHER_ACTION_IN_CHILD_REGEX =
  /(?:^|\n)\s*[-•+*]?\s*Cô\s+(?:mở|cho\s+trẻ|hướng\s+dẫn|giới\s+thiệu|phát|nhận\s+xét|tuyên\s+dương)(?!\p{L})/iu;

function scanQualityArtifacts(
  blocks: Array<{ section: string; text: string }>,
): QaFlag[] {
  const flags: QaFlag[] = [];

  for (const block of blocks) {
    for (const rule of PLACEHOLDER_PATTERNS) {
      const match = block.text.match(rule.regex);
      if (match) {
        flags.push({
          code: "PLACEHOLDER_OR_ENCODING_ERROR",
          severity: "error",
          section: block.section,
          message: rule.reason,
          matchedText: match[0],
        });
        break;
      }
    }

    const emptySteamMatch = block.text.match(EMPTY_STEAM_ELEMENT_REGEX);
    if (emptySteamMatch) {
      flags.push({
        code: "EMPTY_STEAM_ELEMENT",
        severity: "warning",
        section: block.section,
        message: "Thành tố STEAM bị bỏ trống nội dung sau dấu hai chấm.",
        matchedText: emptySteamMatch[0].trim(),
      });
    }

    const externalMatch = block.text.match(HARDCODED_EXTERNAL_REF_REGEX);
    if (externalMatch) {
      flags.push({
        code: "HARDCODED_EXTERNAL_REF",
        severity: "warning",
        section: block.section,
        message: `Phát hiện tên trường/lớp/cô viết cứng từ tài liệu ngoài ("${externalMatch[0]}").`,
        matchedText: externalMatch[0],
      });
    }
  }

  return flags;
}

function extractTargetLettersFromTopic(topic: string): string[] {
  const match = topic.match(
    /(?:chữ\s*cái|lqcc)\s*:?\s*([\p{L}](?:\s*[,;\-–/]\s*[\p{L}]){1,3})(?!\p{L})/iu,
  );
  if (!match) return [];
  const raw = match[1]
    .split(/[,;\-–/]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length === 1);
  return Array.from(new Set(raw));
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isLetterTaughtIndividually(letter: string, stepsText: string): boolean {
  const esc = escapeRegex(letter);
  // Matches explicit teaching mentions of a single letter (not prefixes like "cái" and not grouped lists like "i, t, c").
  const pattern = new RegExp(
    `(?:chữ(?:\\s+cái)?|âm|kiểu\\s+chữ)\\s*["“'']?\\s*${esc}(?!\\p{L})["”'']?(?!\\s*[,;\\-–/]\\s*\\p{L})|["“']${esc}["”']`,
    "iu",
  );
  return pattern.test(stepsText);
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
  if (lesson.objectives.steamTags && lesson.objectives.steamTags.length > 0) {
    blocks.push({ section: "Mục tiêu - STEAM", text: lesson.objectives.steamTags.join("\n") });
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
      const teacherInChild = step.childActivity.match(TEACHER_ACTION_IN_CHILD_REGEX);
      if (teacherInChild) {
        flags.push({
          code: "TEACHER_ACTION_IN_CHILD_COLUMN",
          severity: "warning",
          section: `Tiến trình — ${label}`,
          message: `Cột "Hoạt động của trẻ" có chứa thao tác của cô ("${teacherInChild[0].trim()}").`,
          matchedText: teacherInChild[0].trim(),
        });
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
  flags.push(...scanQualityArtifacts(blocks));

  if (lesson.lessonFormat === "traditional_letters" || /\b(?:chữ\s*cái|lqcc)\b/i.test(lesson.topic)) {
    const targetLetters = extractTargetLettersFromTopic(lesson.topic);
    if (targetLetters.length > 0 && lesson.steps.length > 0) {
      const stepsText = lesson.steps
        .map((s) => `${s.stageTitle}\n${s.teacherActivity}`)
        .join("\n");
      for (const letter of targetLetters) {
        if (!isLetterTaughtIndividually(letter, stepsText)) {
          flags.push({
            code: "MISSING_TARGET_LETTER",
            severity: "warning",
            section: "Tiến trình hoạt động",
            message: `Đề tài có chữ cái "${letter}" nhưng chưa thấy phần giới thiệu/phân tích riêng chữ "${letter}" trong tiến trình.`,
            matchedText: letter,
          });
        }
      }
    }
  }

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

  const outdoorCodes = new Set<string>();
  const seenOutdoorCodes = new Set<string>();
  for (const nd of week.outdoorContents) {
    const normCode = normalize(nd.code);
    if (normCode) {
      if (seenOutdoorCodes.has(normCode)) {
        flags.push({
          code: "DUPLICATE_OUTDOOR_CODE",
          severity: "warning",
          section: `Chơi ngoài trời (${nd.code})`,
          message: `Mã hoạt động ngoài trời "${nd.code}" bị trùng lặp trong cùng một tuần.`,
          matchedText: nd.code,
        });
      }
      seenOutdoorCodes.add(normCode);
      outdoorCodes.add(normCode);
    }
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
    if (
      !day.isHoliday &&
      outdoorCodes.size > 0 &&
      day.outdoorRefCode?.trim() &&
      !outdoorCodes.has(normalize(day.outdoorRefCode))
    ) {
      flags.push({
        code: "MISSING_OUTDOOR_REF_CODE",
        severity: "warning",
        section: `Kế hoạch ${label}`,
        message: `${label} tham chiếu mã ngoài trời "${day.outdoorRefCode}" nhưng không tồn tại trong danh sách đầu tuần.`,
        matchedText: day.outdoorRefCode,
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
  flags.push(...scanQualityArtifacts(blocks));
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
  flags.push(...scanQualityArtifacts(blocks));
  return flags;
}
