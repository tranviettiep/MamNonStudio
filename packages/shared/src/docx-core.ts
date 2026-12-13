import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  dayOfWeekLabel,
  formatShortVnDate,
  formatVietnameseDate,
  type ClassProfile,
  type DayPlan,
  type LessonPlan,
  type ThemePlan,
  type WeekPlan,
} from "./types.js";

// A4 dimensions & margins in twips (1 cm = 566.929 twips)
const A4_WIDTH_TWIPS = 11906;
const A4_HEIGHT_TWIPS = 16838;
const MARGIN_TOP_TWIPS = 1134; // 2.0 cm
const MARGIN_BOTTOM_TWIPS = 1134; // 2.0 cm
const MARGIN_LEFT_TWIPS = 1417; // 2.5 cm
const MARGIN_RIGHT_TWIPS = 1134; // 2.0 cm
const CONTENT_WIDTH_TWIPS = A4_WIDTH_TWIPS - MARGIN_LEFT_TWIPS - MARGIN_RIGHT_TWIPS; // 9355 twips

const FONT_NAME = "Times New Roman";
const BODY_SIZE_HP = 26; // 13pt
const SMALL_SIZE_HP = 22; // 11pt (used for dense 6-column week summary grid)
const TITLE_SIZE_HP = 28; // 14pt

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
};

const CELL_MARGINS = {
  top: 90,
  bottom: 90,
  left: 120,
  right: 120,
};

const COMPACT_CELL_MARGINS = {
  top: 60,
  bottom: 60,
  left: 80,
  right: 80,
};

const DOTTED_LINE =
  "................................................................................................................................................";

function normalizeNewlines(text: string): string {
  return text.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
}

function formatClassLabel(className: string): string {
  const cleaned = className.trim().replace(/^lớp\s*:?\s*/i, "");
  return cleaned ? `Lớp: ${cleaned}` : "";
}

function makeRun(
  text: string,
  opts?: { bold?: boolean; italics?: boolean; size?: number },
): TextRun {
  return new TextRun({
    text,
    font: FONT_NAME,
    size: opts?.size ?? BODY_SIZE_HP,
    bold: opts?.bold,
    italics: opts?.italics,
  });
}

function parseFormattedRuns(
  text: string,
  opts?: { bold?: boolean; italics?: boolean; size?: number },
): TextRun[] {
  const normalized = normalizeNewlines(text).replace(/\n+/g, " ");
  const runs: TextRun[] = [];
  const pattern = /\*\*([^*\n]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      runs.push(makeRun(normalized.slice(lastIndex, match.index), opts));
    }
    runs.push(makeRun(match[1], { ...opts, bold: true }));
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < normalized.length) {
    runs.push(makeRun(normalized.slice(lastIndex), opts));
  }

  return runs.length > 0 ? runs : [makeRun("", opts)];
}

function makeParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
    indentLeft?: number;
  },
): Paragraph {
  return new Paragraph({
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spaceBefore ?? 40,
      after: opts?.spaceAfter ?? 60,
      line: 276, // 1.15 line spacing
    },
    indent: opts?.indentLeft ? { left: opts.indentLeft } : undefined,
    children: parseFormattedRuns(text, opts),
  });
}

function multilineToParagraphs(text: string, size?: number): Paragraph[] {
  const lines = normalizeNewlines(text)
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l, idx, arr) => l.length > 0 || (idx > 0 && idx < arr.length - 1));

  if (lines.length === 0) {
    return [makeParagraph("", { size })];
  }

  return lines.map((line) => {
    const isHeadingLine =
      /^(Hoạt động \d+|Bước \d+|E\d+|Phần \d+|\*\s|Trò chơi|Cách chơi|Luật chơi|Cô làm mẫu|Trẻ thực hiện)/i.test(
        line.trim(),
      );
    return makeParagraph(line, {
      bold: isHeadingLine,
      size,
      spaceBefore: 20,
      spaceAfter: 40,
    });
  });
}

function makeBulletList(items: string[], opts?: { indentLeft?: number; bullet?: string }): Paragraph[] {
  const indentLeft = opts?.indentLeft ?? 240;
  const bullet = opts?.bullet ?? "-";
  return items
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const text = /^[-•+*]/.test(item) ? item : `${bullet} ${item}`;
      return makeParagraph(text, { indentLeft, spaceBefore: 20, spaceAfter: 40 });
    });
}

function buildProcedureTable(lesson: LessonPlan): Table {
  const is4Col = lesson.tableMode === "4col";

  if (!is4Col) {
    const col1Width = Math.round(CONTENT_WIDTH_TWIPS * 0.62); // 5800
    const col2Width = CONTENT_WIDTH_TWIPS - col1Width; // 3555

    const headerRow = new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: col1Width, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: [
            makeParagraph("Hoạt động của cô", {
              bold: true,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          width: { size: col2Width, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: [
            makeParagraph("Hoạt động của trẻ", {
              bold: true,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      ],
    });

    const bodyRows = lesson.steps.map((step) => {
      const stageHeader = step.duration
        ? `${step.stageTitle} (${step.duration})`
        : step.stageTitle;

      const teacherParagraphs: Paragraph[] = [
        makeParagraph(stageHeader, { bold: true, spaceBefore: 40, spaceAfter: 40 }),
        ...multilineToParagraphs(step.teacherActivity),
      ];

      if (step.guidingQuestions?.trim()) {
        teacherParagraphs.push(
          makeParagraph("Câu hỏi gợi mở:", { bold: true, italics: true, spaceBefore: 40 }),
          ...multilineToParagraphs(step.guidingQuestions),
        );
      }

      if (step.situationHandling?.trim()) {
        teacherParagraphs.push(
          makeParagraph("Tình huống & xử lý:", { bold: true, italics: true, spaceBefore: 40 }),
          ...multilineToParagraphs(step.situationHandling),
        );
      }

      return new TableRow({
        children: [
          new TableCell({
            width: { size: col1Width, type: WidthType.DXA },
            margins: CELL_MARGINS,
            children: teacherParagraphs,
          }),
          new TableCell({
            width: { size: col2Width, type: WidthType.DXA },
            margins: CELL_MARGINS,
            children: multilineToParagraphs(step.childActivity),
          }),
        ],
      });
    });

    return new Table({
      width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [col1Width, col2Width],
      borders: TABLE_BORDERS,
      rows: [headerRow, ...bodyRows],
    });
  }

  // 4-column table for observation / demo lessons (dự giờ / thao giảng)
  const w1 = Math.round(CONTENT_WIDTH_TWIPS * 0.16);
  const w2 = Math.round(CONTENT_WIDTH_TWIPS * 0.36);
  const w3 = Math.round(CONTENT_WIDTH_TWIPS * 0.22);
  const w4 = CONTENT_WIDTH_TWIPS - w1 - w2 - w3;

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      { label: "Hoạt động & thời gian", width: w1 },
      { label: "Hoạt động của cô", width: w2 },
      { label: "Hoạt động của trẻ", width: w3 },
      { label: "Câu hỏi gợi mở & Tình huống xử lý", width: w4 },
    ].map(
      (col) =>
        new TableCell({
          width: { size: col.width, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: [
            makeParagraph(col.label, {
              bold: true,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
    ),
  });

  const bodyRows = lesson.steps.map((step) => {
    const col1Paragraphs: Paragraph[] = [makeParagraph(step.stageTitle, { bold: true })];
    if (step.duration?.trim()) {
      col1Paragraphs.push(makeParagraph(`(${step.duration.trim()})`, { italics: true }));
    }

    const col4Paragraphs: Paragraph[] = [];
    if (step.guidingQuestions?.trim()) {
      col4Paragraphs.push(
        makeParagraph("Câu hỏi gợi mở:", { bold: true }),
        ...multilineToParagraphs(step.guidingQuestions),
      );
    }
    if (step.situationHandling?.trim()) {
      col4Paragraphs.push(
        makeParagraph("Tình huống / Xử lý:", { bold: true, spaceBefore: 60 }),
        ...multilineToParagraphs(step.situationHandling),
      );
    }
    if (col4Paragraphs.length === 0) {
      col4Paragraphs.push(makeParagraph("-"));
    }

    return new TableRow({
      children: [
        new TableCell({
          width: { size: w1, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: col1Paragraphs,
        }),
        new TableCell({
          width: { size: w2, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: multilineToParagraphs(step.teacherActivity),
        }),
        new TableCell({
          width: { size: w3, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: multilineToParagraphs(step.childActivity),
        }),
        new TableCell({
          width: { size: w4, type: WidthType.DXA },
          margins: CELL_MARGINS,
          children: col4Paragraphs,
        }),
      ],
    });
  });

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [w1, w2, w3, w4],
    borders: TABLE_BORDERS,
    rows: [headerRow, ...bodyRows],
  });
}

function buildLessonBodyBlocks(lesson: LessonPlan): Array<Paragraph | Table> {
  const blocks: Array<Paragraph | Table> = [];

  blocks.push(
    makeParagraph(`Lĩnh vực: ${lesson.domain}`, {
      bold: true,
      alignment: AlignmentType.CENTER,
      spaceAfter: 30,
    }),
  );

  const mtSuffix = lesson.mtCodes && lesson.mtCodes.length > 0 ? ` (${lesson.mtCodes.join(", ")})` : "";
  blocks.push(
    makeParagraph(`Đề tài: ${lesson.topic}${mtSuffix}`, {
      bold: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
      spaceAfter: 60,
    }),
  );

  blocks.push(makeParagraph("1. Mục đích – Yêu cầu:", { bold: true, spaceBefore: 80 }));
  blocks.push(makeParagraph("a) Kiến thức:", { bold: true, italics: true, indentLeft: 120 }));
  blocks.push(...makeBulletList(lesson.objectives.knowledge));

  blocks.push(makeParagraph("b) Kỹ năng:", { bold: true, italics: true, indentLeft: 120 }));
  blocks.push(...makeBulletList(lesson.objectives.skills));

  blocks.push(makeParagraph("c) Thái độ:", { bold: true, italics: true, indentLeft: 120 }));
  blocks.push(...makeBulletList(lesson.objectives.attitude));

  if (lesson.objectives.steamTags && lesson.objectives.steamTags.length > 0) {
    blocks.push(
      makeParagraph("d) Yếu tố STEAM / Năng lực hình thành:", {
        bold: true,
        italics: true,
        indentLeft: 120,
      }),
    );
    blocks.push(...makeBulletList(lesson.objectives.steamTags));
  }

  blocks.push(makeParagraph("2. Chuẩn bị:", { bold: true, spaceBefore: 80 }));
  if (lesson.preparation.teacher.length > 0) {
    blocks.push(makeParagraph("* Đồ dùng của cô:", { bold: true, italics: true, indentLeft: 120 }));
    blocks.push(...makeBulletList(lesson.preparation.teacher));
  }
  if (lesson.preparation.children.length > 0) {
    blocks.push(makeParagraph("* Đồ dùng của trẻ:", { bold: true, italics: true, indentLeft: 120 }));
    blocks.push(...makeBulletList(lesson.preparation.children));
  }
  if (lesson.preparation.space?.trim()) {
    blocks.push(
      new Paragraph({
        spacing: { before: 40, after: 60, line: 276 },
        indent: { left: 120 },
        children: [
          makeRun("* Môi trường / Không gian tổ chức: ", { bold: true, italics: true }),
          ...parseFormattedRuns(lesson.preparation.space),
        ],
      }),
    );
  }

  blocks.push(
    makeParagraph("3. Tiến trình hoạt động:", {
      bold: true,
      spaceBefore: 80,
      spaceAfter: 70,
    }),
  );
  blocks.push(buildProcedureTable(lesson));

  if (
    lesson.extensions &&
    (lesson.extensions.corners ||
      lesson.extensions.outdoor ||
      lesson.extensions.afternoon ||
      lesson.extensions.parentCoordination ||
      (lesson.extensions.resources && lesson.extensions.resources.length > 0))
  ) {
    blocks.push(makeParagraph("4. Hoạt động mở rộng & Phối hợp:", { bold: true, spaceBefore: 120 }));
    if (lesson.extensions.corners?.trim()) {
      blocks.push(makeParagraph(`- **Góc chơi:** ${lesson.extensions.corners}`, { indentLeft: 180 }));
    }
    if (lesson.extensions.outdoor?.trim()) {
      blocks.push(makeParagraph(`- **Chơi ngoài trời:** ${lesson.extensions.outdoor}`, { indentLeft: 180 }));
    }
    if (lesson.extensions.afternoon?.trim()) {
      blocks.push(makeParagraph(`- **Hoạt động chiều:** ${lesson.extensions.afternoon}`, { indentLeft: 180 }));
    }
    if (lesson.extensions.parentCoordination?.trim()) {
      blocks.push(
        makeParagraph(`- **Phối hợp phụ huynh:** ${lesson.extensions.parentCoordination}`, {
          indentLeft: 180,
        }),
      );
    }
    if (lesson.extensions.resources && lesson.extensions.resources.length > 0) {
      blocks.push(makeParagraph("- **Học liệu gợi ý:**", { indentLeft: 180 }));
      blocks.push(...makeBulletList(lesson.extensions.resources, { indentLeft: 360, bullet: "+" }));
    }
  }

  return blocks;
}

function wrapA4Document(children: Array<Paragraph | Table>): Document {
  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIPS,
              height: A4_HEIGHT_TWIPS,
            },
            margin: {
              top: MARGIN_TOP_TWIPS,
              bottom: MARGIN_BOTTOM_TWIPS,
              left: MARGIN_LEFT_TWIPS,
              right: MARGIN_RIGHT_TWIPS,
            },
          },
        },
        children,
      },
    ],
  });
}

function buildPrincipalFooter(profile: ClassProfile): Paragraph[] {
  return [
    makeParagraph("Ban giám hiệu ký duyệt:", { bold: true, spaceBefore: 200 }),
    makeParagraph(DOTTED_LINE),
    makeParagraph(DOTTED_LINE),
    makeParagraph("Ngày ...... tháng ...... năm 202...", {
      italics: true,
      alignment: AlignmentType.RIGHT,
      spaceBefore: 120,
    }),
    makeParagraph(profile.principalSignatureTitle || "TM. BAN GIÁM HIỆU", {
      bold: true,
      alignment: AlignmentType.RIGHT,
      spaceAfter: 500,
    }),
  ];
}

export function buildLessonDocument(
  lesson: LessonPlan,
  profile: ClassProfile,
): Document {
  const children: Array<Paragraph | Table> = [];

  if (profile.schoolName?.trim()) {
    children.push(
      makeParagraph(profile.schoolName.toUpperCase(), {
        bold: true,
        alignment: AlignmentType.LEFT,
        spaceAfter: 20,
      }),
    );
  }

  const metaParts: string[] = [];
  if (profile.className?.trim()) metaParts.push(formatClassLabel(profile.className));
  metaParts.push(`Độ tuổi: ${lesson.ageGroup || profile.ageGroup}`);
  if (profile.schoolYear?.trim()) metaParts.push(`Năm học: ${profile.schoolYear}`);
  children.push(makeParagraph(metaParts.join("  |  "), { italics: true, spaceAfter: 80 }));

  children.push(
    makeParagraph("KẾ HOẠCH TỔ CHỨC HOẠT ĐỘNG", {
      bold: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
      spaceBefore: 80,
      spaceAfter: 40,
    }),
  );

  if (lesson.themeName?.trim()) {
    const branchSuffix = lesson.branchName?.trim() ? ` — Nhánh: ${lesson.branchName}` : "";
    children.push(
      makeParagraph(`Chủ đề: ${lesson.themeName}${branchSuffix}`, {
        italics: true,
        alignment: AlignmentType.CENTER,
        spaceAfter: 40,
      }),
    );
  }

  const infoLines: string[] = [];
  const vnDate = formatVietnameseDate(lesson.date);
  if (vnDate) infoLines.push(`Ngày dạy: ${vnDate}`);
  infoLines.push(`Thời lượng: ${lesson.durationMinutes} phút`);
  if (lesson.location?.trim()) infoLines.push(`Địa điểm: ${lesson.location}`);
  if (profile.teacherName?.trim()) infoLines.push(`Giáo viên: ${profile.teacherName}`);

  children.push(
    makeParagraph(infoLines.join("   •   "), {
      italics: true,
      alignment: AlignmentType.CENTER,
      spaceAfter: 100,
    }),
  );

  children.push(...buildLessonBodyBlocks(lesson));

  const noBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };
  const halfWidth = Math.floor(CONTENT_WIDTH_TWIPS / 2);
  const leftSigTitle =
    profile.templateStyle === "mau_2"
      ? profile.principalSignatureTitle || "TM. BAN GIÁM HIỆU"
      : "DUYỆT CỦA BAN GIÁM HIỆU";

  children.push(makeParagraph("", { spaceBefore: 160, spaceAfter: 0 }));
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [halfWidth, CONTENT_WIDTH_TWIPS - halfWidth],
      borders: noBorders,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: halfWidth, type: WidthType.DXA },
              children: [
                makeParagraph("", { alignment: AlignmentType.CENTER, spaceAfter: 20 }),
                makeParagraph(leftSigTitle, { bold: true, alignment: AlignmentType.CENTER, spaceAfter: 20 }),
                makeParagraph("(Ký, ghi rõ họ tên)", { italics: true, alignment: AlignmentType.CENTER, spaceAfter: 480 }),
              ],
            }),
            new TableCell({
              width: { size: CONTENT_WIDTH_TWIPS - halfWidth, type: WidthType.DXA },
              children: [
                makeParagraph("Ngày ...... tháng ...... năm 202...", {
                  italics: true,
                  alignment: AlignmentType.CENTER,
                  spaceAfter: 20,
                }),
                makeParagraph("GIÁO VIÊN SOẠN", { bold: true, alignment: AlignmentType.CENTER, spaceAfter: 20 }),
                makeParagraph("(Ký, ghi rõ họ tên)", { italics: true, alignment: AlignmentType.CENTER, spaceAfter: 360 }),
                ...(profile.teacherName?.trim()
                  ? [makeParagraph(profile.teacherName.trim(), { bold: true, alignment: AlignmentType.CENTER })]
                  : []),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  return wrapA4Document(children);
}

export async function buildLessonDocxBlob(lesson: LessonPlan, profile: ClassProfile): Promise<Blob> {
  return Packer.toBlob(buildLessonDocument(lesson, profile));
}

export async function buildLessonDocxUint8Array(
  lesson: LessonPlan,
  profile: ClassProfile,
): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(buildLessonDocument(lesson, profile)));
}

function buildDayBlocks(
  day: DayPlan,
  week: WeekPlan,
  linkedLesson: LessonPlan | null,
  style: "mau_1" | "mau_2",
): Array<Paragraph | Table> {
  const blocks: Array<Paragraph | Table> = [];

  const vnDate = formatVietnameseDate(day.date);
  const eventNote = day.eventLabel?.trim()
    ? ` (${day.isHoliday ? "Nghỉ lễ: " : ""}${day.eventLabel.trim()})`
    : "";

  blocks.push(
    makeParagraph(`${vnDate}${eventNote}`, {
      bold: true,
      italics: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
      spaceBefore: 120,
      spaceAfter: 80,
    }),
  );

  if (day.isHoliday) {
    blocks.push(
      makeParagraph(`Ngày nghỉ / Sự kiện đặc biệt: ${day.eventLabel || "Nghỉ theo lịch nhà trường"}`, {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceAfter: 140,
      }),
    );
    return blocks;
  }

  // I. Đón trẻ, chơi, thể dục sáng
  blocks.push(makeParagraph("I. Đón trẻ, chơi, thể dục sáng:", { bold: true, spaceBefore: 80 }));
  if (day.useWeeklyGreetingExercise) {
    if (week.greetingAndChat?.trim()) {
      blocks.push(...multilineToParagraphs(week.greetingAndChat));
    }
    blocks.push(makeParagraph("- Thể dục sáng (Theo tuần)", { indentLeft: 180 }));
  } else if (day.greetingAndExercise?.trim()) {
    blocks.push(...multilineToParagraphs(day.greetingAndExercise));
  } else {
    blocks.push(makeParagraph("- Đón trẻ, trò chuyện, thể dục sáng (Theo tuần).", { indentLeft: 180 }));
  }

  // II. Hoạt động học (chèn đầy đủ giáo án nếu đã liên kết)
  blocks.push(makeParagraph("II. Hoạt động học:", { bold: true, spaceBefore: 100 }));
  if (linkedLesson) {
    blocks.push(...buildLessonBodyBlocks(linkedLesson));
  } else {
    blocks.push(
      makeParagraph(`Lĩnh vực: ${day.learningActivity.domain}`, {
        bold: true,
        alignment: AlignmentType.CENTER,
      }),
    );
    blocks.push(
      makeParagraph(`Đề tài: ${day.learningActivity.topic || "(Chưa soạn giáo án chi tiết)"}`, {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceAfter: 80,
      }),
    );
  }

  // III. Chơi, hoạt động ở các góc
  blocks.push(makeParagraph("III. Chơi, hoạt động ở các góc:", { bold: true, spaceBefore: 100 }));
  if (day.useWeeklyCorners) {
    blocks.push(makeParagraph("- Thực hiện theo kế hoạch hoạt động góc của tuần.", { indentLeft: 180 }));
  } else {
    blocks.push(...multilineToParagraphs(day.cornersNote || "Theo tuần"));
  }

  // IV. Chơi ngoài trời
  blocks.push(makeParagraph("IV. Chơi ngoài trời:", { bold: true, spaceBefore: 100 }));
  if (style === "mau_2" && day.outdoorRefCode?.trim()) {
    const matchedNd = week.outdoorContents.find((n) => n.code === day.outdoorRefCode);
    const summary = matchedNd ? `${day.outdoorRefCode} — ${matchedNd.title}` : day.outdoorRefCode;
    blocks.push(makeParagraph(`- Thực hiện theo ${summary}.`, { indentLeft: 180 }));
    if (day.outdoorDetail?.trim()) {
      blocks.push(...multilineToParagraphs(day.outdoorDetail));
    }
  } else {
    if (day.outdoorSummary?.trim()) {
      blocks.push(...multilineToParagraphs(day.outdoorSummary));
    }
    if (day.outdoorDetail?.trim()) {
      blocks.push(...multilineToParagraphs(day.outdoorDetail));
    } else if (day.outdoorRefCode?.trim()) {
      const matchedNd = week.outdoorContents.find((n) => n.code === day.outdoorRefCode);
      if (matchedNd) {
        blocks.push(makeParagraph(`- ${matchedNd.title}`, { bold: true, indentLeft: 180 }));
        if (matchedNd.activeGame) blocks.push(makeParagraph(`- Trò chơi vận động: ${matchedNd.activeGame}`, { indentLeft: 180 }));
        if (matchedNd.freePlay) blocks.push(makeParagraph(`- Chơi tự do: ${matchedNd.freePlay}`, { indentLeft: 180 }));
        if (matchedNd.steps) blocks.push(...multilineToParagraphs(matchedNd.steps));
      }
    }
  }

  // V. Chơi, hoạt động theo ý thích
  blocks.push(makeParagraph("V. Chơi, hoạt động theo ý thích:", { bold: true, spaceBefore: 100 }));
  if (day.afternoonActivity?.trim()) {
    blocks.push(...multilineToParagraphs(day.afternoonActivity));
  } else {
    blocks.push(makeParagraph("- Ôn kiến thức đã học, chơi tự do theo ý thích.", { indentLeft: 180 }));
  }

  if (day.includeWeekendReview && week.weekendReviewTemplate?.trim()) {
    blocks.push(
      makeParagraph("NHẬN XÉT TUYÊN DƯƠNG CUỐI TUẦN", {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceBefore: 100,
      }),
    );
    blocks.push(...multilineToParagraphs(week.weekendReviewTemplate));
  }

  // VI. Nhật ký ngày (để dòng chấm khi trống)
  blocks.push(makeParagraph("VI. Nhật ký ngày:", { bold: true, spaceBefore: 120 }));
  if (style === "mau_2") {
    const att = day.diary.attendance?.trim() || "...........";
    const abs = day.diary.absentCount?.trim() || "........";
    const reason = day.diary.absentReason?.trim() || "......................................................";
    blocks.push(makeParagraph(`Sĩ số lớp: ${att}    Vắng: ${abs}    Lý do: ${reason}`));
  }

  blocks.push(makeParagraph("Tình trạng sức khỏe của trẻ:", { bold: true, italics: true }));
  blocks.push(makeParagraph(day.diary.healthStatus?.trim() || DOTTED_LINE));

  blocks.push(
    makeParagraph("Trạng thái cảm xúc, thái độ và hành vi của trẻ:", {
      bold: true,
      italics: true,
    }),
  );
  blocks.push(makeParagraph(day.diary.emotionBehavior?.trim() || DOTTED_LINE));

  blocks.push(makeParagraph("Kiến thức, kỹ năng của trẻ:", { bold: true, italics: true }));
  if (day.diary.knowledgeSkills?.trim()) {
    blocks.push(...multilineToParagraphs(day.diary.knowledgeSkills));
  } else {
    blocks.push(makeParagraph(DOTTED_LINE));
    blocks.push(makeParagraph(DOTTED_LINE));
  }

  blocks.push(
    makeParagraph("*****************************************************************", {
      alignment: AlignmentType.CENTER,
      spaceBefore: 100,
      spaceAfter: 100,
    }),
  );

  return blocks;
}

function buildWeekSummaryTable(week: WeekPlan): Table {
  const col0 = Math.round(CONTENT_WIDTH_TWIPS * 0.15); // Hoạt động
  const dayWidth = Math.floor((CONTENT_WIDTH_TWIPS - col0) / 5);
  const lastDayWidth = CONTENT_WIDTH_TWIPS - col0 - dayWidth * 4;
  const colWidths = [col0, dayWidth, dayWidth, dayWidth, dayWidth, lastDayWidth];

  const daysSorted = [...week.days].sort((a, b) => a.dayOfWeek - b.dayOfWeek).slice(0, 5);

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        margins: COMPACT_CELL_MARGINS,
        children: [makeParagraph("Hoạt động", { bold: true, size: SMALL_SIZE_HP, alignment: AlignmentType.CENTER })],
      }),
      ...daysSorted.map((day, idx) =>
        new TableCell({
          width: { size: colWidths[idx + 1], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: [
            makeParagraph(dayOfWeekLabel(day.dayOfWeek), {
              bold: true,
              size: SMALL_SIZE_HP,
              alignment: AlignmentType.CENTER,
              spaceAfter: 20,
            }),
            makeParagraph(`(${formatShortVnDate(day.date)})`, {
              italics: true,
              size: SMALL_SIZE_HP,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      ),
    ],
  });

  const makeSpanRow = (label: string, content: string): TableRow =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: colWidths[0], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: [makeParagraph(label, { bold: true, size: SMALL_SIZE_HP })],
        }),
        new TableCell({
          columnSpan: 5,
          width: { size: CONTENT_WIDTH_TWIPS - colWidths[0], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: multilineToParagraphs(content || "-", SMALL_SIZE_HP),
        }),
      ],
    });

  const learningRow = new TableRow({
    children: [
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        margins: COMPACT_CELL_MARGINS,
        children: [makeParagraph("Hoạt động học", { bold: true, size: SMALL_SIZE_HP })],
      }),
      ...daysSorted.map((day, idx) => {
        const text = day.isHoliday
          ? `[Nghỉ lễ] ${day.eventLabel || ""}`
          : `${day.learningActivity.domain}\n${day.learningActivity.topic || "(Chưa nhập)"}${
              day.eventLabel ? `\n(${day.eventLabel})` : ""
            }`;
        return new TableCell({
          width: { size: colWidths[idx + 1], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: multilineToParagraphs(text, SMALL_SIZE_HP),
        });
      }),
    ],
  });

  const outdoorRow = new TableRow({
    children: [
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        margins: COMPACT_CELL_MARGINS,
        children: [makeParagraph("Chơi ngoài trời", { bold: true, size: SMALL_SIZE_HP })],
      }),
      ...daysSorted.map((day, idx) => {
        const nd = week.outdoorContents.find((n) => n.code === day.outdoorRefCode);
        const text = day.isHoliday
          ? "-"
          : day.outdoorSummary?.trim() ||
            (nd ? `${nd.code}: ${nd.title}${nd.activeGame ? `\n- TCVĐ: ${nd.activeGame}` : ""}` : day.outdoorRefCode || "-");
        return new TableCell({
          width: { size: colWidths[idx + 1], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: multilineToParagraphs(text, SMALL_SIZE_HP),
        });
      }),
    ],
  });

  const afternoonRow = new TableRow({
    children: [
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        margins: COMPACT_CELL_MARGINS,
        children: [makeParagraph("Chơi, hoạt động theo ý thích", { bold: true, size: SMALL_SIZE_HP })],
      }),
      ...daysSorted.map((day, idx) =>
        new TableCell({
          width: { size: colWidths[idx + 1], type: WidthType.DXA },
          margins: COMPACT_CELL_MARGINS,
          children: multilineToParagraphs(
            day.isHoliday ? "-" : day.afternoonActivity || "-",
            SMALL_SIZE_HP,
          ),
        }),
      ),
    ],
  });

  const cornersSummary = week.cornerActivities
    .map((c) => `- ${c.cornerName}: ${c.content || "(Theo chủ đề nhánh)"}`)
    .join("\n");

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    borders: TABLE_BORDERS,
    rows: [
      headerRow,
      makeSpanRow("Đón trẻ, chơi, TD sáng", `${week.greetingAndChat}\n- Thể dục sáng (Theo tuần)`),
      learningRow,
      outdoorRow,
      makeSpanRow("Chơi, hoạt động ở các góc", cornersSummary),
      makeSpanRow("Ăn, ngủ, vệ sinh", week.mealSleepHygiene),
      afternoonRow,
      makeSpanRow("Chuẩn bị ra về và trả trẻ", week.dismissalNote),
    ],
  });
}

export function buildDayDocument(
  day: DayPlan,
  week: WeekPlan,
  linkedLesson: LessonPlan | null,
  profile: ClassProfile,
): Document {
  const style = week.templateStyle || profile.templateStyle;
  const children: Array<Paragraph | Table> = [
    makeParagraph(profile.schoolName.toUpperCase(), { bold: true, spaceAfter: 20 }),
    makeParagraph(
      `${formatClassLabel(profile.className)}  |  Độ tuổi: ${week.ageGroup || profile.ageGroup}  |  Năm học: ${profile.schoolYear}`,
      { italics: true, spaceAfter: 60 },
    ),
    makeParagraph(`KẾ HOẠCH GIÁO DỤC NGÀY — CHỦ ĐỀ: ${week.themeName.toUpperCase()}`, {
      bold: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
    }),
    makeParagraph(
      `Chủ đề nhánh: ${week.branchName} (Tuần ${week.weekNumber}: ${formatShortVnDate(week.startDate)} – ${formatShortVnDate(week.endDate)})`,
      { italics: true, alignment: AlignmentType.CENTER, spaceAfter: 80 },
    ),
    ...buildDayBlocks(day, week, linkedLesson, style),
  ];

  if (style === "mau_2") {
    children.push(...buildPrincipalFooter(profile));
  }

  return wrapA4Document(children);
}

export async function buildDayDocxBlob(
  day: DayPlan,
  week: WeekPlan,
  linkedLesson: LessonPlan | null,
  profile: ClassProfile,
): Promise<Blob> {
  return Packer.toBlob(buildDayDocument(day, week, linkedLesson, profile));
}

export async function buildDayDocxUint8Array(
  day: DayPlan,
  week: WeekPlan,
  linkedLesson: LessonPlan | null,
  profile: ClassProfile,
): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(buildDayDocument(day, week, linkedLesson, profile)));
}

function buildWeekBlocks(
  week: WeekPlan,
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
  includePrincipalFooter = true,
): Array<Paragraph | Table> {
  const style = week.templateStyle || profile.templateStyle;
  const children: Array<Paragraph | Table> = [];

  children.push(makeParagraph(profile.schoolName.toUpperCase(), { bold: true, spaceAfter: 20 }));
  children.push(
    makeParagraph(
      `${formatClassLabel(profile.className)}  |  Độ tuổi: ${week.ageGroup || profile.ageGroup}  |  GV: ${profile.teacherName || "..................."}  |  Năm học: ${profile.schoolYear}`,
      { italics: true, spaceAfter: 80 },
    ),
  );

  children.push(
    makeParagraph(`KẾ HOẠCH GIÁO DỤC CHỦ ĐỀ: ${week.themeName.toUpperCase()}`, {
      bold: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
    }),
  );
  children.push(
    makeParagraph(`CHỦ ĐỀ NHÁNH (TUẦN ${week.weekNumber}): ${week.branchName.toUpperCase()}`, {
      bold: true,
      alignment: AlignmentType.CENTER,
    }),
  );
  children.push(
    makeParagraph(
      `(Thực hiện 1 tuần từ ngày ${formatShortVnDate(week.startDate)} đến ngày ${formatShortVnDate(week.endDate)})`,
      { italics: true, alignment: AlignmentType.CENTER, spaceAfter: 100 },
    ),
  );

  // A. KẾ HOẠCH TUẦN
  children.push(makeParagraph("A. KẾ HOẠCH TUẦN", { bold: true, size: TITLE_SIZE_HP, spaceAfter: 80 }));
  children.push(buildWeekSummaryTable(week));

  // Shared weekly blocks (Thể dục sáng, Chơi ngoài trời ND1-ND5, Chơi hoạt động ở các góc)
  if (week.morningExercise?.trim()) {
    children.push(
      makeParagraph("THỂ DỤC SÁNG (Dùng chung trong tuần)", {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceBefore: 160,
      }),
    );
    children.push(...multilineToParagraphs(week.morningExercise));
  }

  if (week.outdoorContents.length > 0) {
    children.push(
      makeParagraph("CHƠI NGOÀI TRỜI (Nội dung dùng chung trong tuần)", {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceBefore: 160,
      }),
    );
    for (const nd of week.outdoorContents) {
      const daysTag = nd.appliedDays ? ` (${nd.appliedDays})` : "";
      children.push(makeParagraph(`${nd.code}: ${nd.title}${daysTag}`, { bold: true, spaceBefore: 100 }));
      if (nd.activeGame) children.push(makeParagraph(`- Trò chơi vận động: ${nd.activeGame}`, { indentLeft: 180 }));
      if (nd.freePlay) children.push(makeParagraph(`- Chơi tự do: ${nd.freePlay}`, { indentLeft: 180 }));
      if (nd.goal) {
        children.push(makeParagraph("a. Mục tiêu / Yêu cầu:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(nd.goal));
      }
      if (nd.preparation) {
        children.push(makeParagraph("b. Chuẩn bị:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(nd.preparation));
      }
      if (nd.steps) {
        children.push(makeParagraph("c. Cách tiến hành:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(nd.steps));
      }
    }
  }

  if (week.cornerActivities.length > 0) {
    children.push(
      makeParagraph("CHƠI, HOẠT ĐỘNG Ở CÁC GÓC", {
        bold: true,
        alignment: AlignmentType.CENTER,
        spaceBefore: 160,
      }),
    );
    for (const c of week.cornerActivities) {
      children.push(makeParagraph(c.cornerName, { bold: true, spaceBefore: 100 }));
      if (c.content) children.push(makeParagraph(`- Nội dung chơi: ${c.content}`, { indentLeft: 180 }));
      if (c.goal) {
        children.push(makeParagraph("a. Mục đích, yêu cầu:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(c.goal));
      }
      if (c.preparation) {
        children.push(makeParagraph("b. Chuẩn bị:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(c.preparation));
      }
      if (c.howToPlay) {
        children.push(makeParagraph("c. Cách tổ chức chơi:", { bold: true, italics: true, indentLeft: 120 }));
        children.push(...multilineToParagraphs(c.howToPlay));
      }
    }
  }

  // B. KẾ HOẠCH NGÀY (5 days, each linked with its full LessonPlan if available)
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(makeParagraph("B. KẾ HOẠCH NGÀY", { bold: true, size: TITLE_SIZE_HP, spaceAfter: 80 }));

  const daysSorted = [...week.days].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  for (const day of daysSorted) {
    const linkedLesson = day.learningActivity.lessonId
      ? lessonsById[day.learningActivity.lessonId] ?? null
      : null;
    children.push(...buildDayBlocks(day, week, linkedLesson, style));
  }

  if (includePrincipalFooter && style === "mau_2") {
    children.push(...buildPrincipalFooter(profile));
  }

  return children;
}

export function buildWeekDocument(
  week: WeekPlan,
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Document {
  return wrapA4Document(buildWeekBlocks(week, lessonsById, profile, true));
}

export async function buildWeekDocxBlob(
  week: WeekPlan,
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Promise<Blob> {
  return Packer.toBlob(buildWeekDocument(week, lessonsById, profile));
}

export async function buildWeekDocxUint8Array(
  week: WeekPlan,
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(buildWeekDocument(week, lessonsById, profile)));
}

function makePercentCell(paragraphs: Paragraph[], pct: number): TableCell {
  const widthTwips = Math.round((CONTENT_WIDTH_TWIPS * pct) / 100);
  return new TableCell({
    width: { size: widthTwips, type: WidthType.DXA },
    margins: CELL_MARGINS,
    children: paragraphs.length > 0 ? paragraphs : [makeParagraph("")],
  });
}

function buildThemeSummaryBlocks(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  profile: ClassProfile,
  includePrincipalFooter = true,
): Array<Paragraph | Table> {
  const children: Array<Paragraph | Table> = [];

  if (profile.schoolName?.trim()) {
    children.push(
      makeParagraph(profile.schoolName.toUpperCase(), {
        bold: true,
        size: BODY_SIZE_HP,
        spaceAfter: 20,
      }),
    );
  }
  const metaParts = [
    profile.className?.trim() ? formatClassLabel(profile.className) : "",
    `Độ tuổi: ${theme.ageGroup || profile.ageGroup}`,
    profile.schoolYear?.trim() ? `Năm học: ${profile.schoolYear}` : "",
  ].filter(Boolean);
  children.push(makeParagraph(metaParts.join("  |  "), { italics: true, spaceAfter: 80 }));

  children.push(
    makeParagraph(`KẾ HOẠCH GIÁO DỤC CHỦ ĐỀ: ${theme.themeName.toUpperCase()}`, {
      bold: true,
      size: TITLE_SIZE_HP,
      alignment: AlignmentType.CENTER,
      spaceBefore: 60,
      spaceAfter: 40,
    }),
  );

  children.push(
    makeParagraph(
      `Thời gian thực hiện: ${theme.weekCount} tuần (Từ ngày ${formatShortVnDate(theme.startDate)} đến ngày ${formatShortVnDate(theme.endDate)})`,
      { italics: true, alignment: AlignmentType.CENTER, spaceAfter: 100 },
    ),
  );

  // DỰ KIẾN CHỦ ĐỀ (Mạng nội dung theo tuần)
  children.push(makeParagraph("DỰ KIẾN CHỦ ĐỀ THEO TUẦN", { bold: true, spaceBefore: 80, spaceAfter: 60 }));
  const branchColWidths = [12, 38, 22, 28];
  const branchHeader = new TableRow({
    tableHeader: true,
    children: [
      makePercentCell([makeParagraph("Tuần", { bold: true, alignment: AlignmentType.CENTER })], branchColWidths[0]),
      makePercentCell([makeParagraph("Chủ đề nhánh", { bold: true, alignment: AlignmentType.CENTER })], branchColWidths[1]),
      makePercentCell([makeParagraph("Thời gian", { bold: true, alignment: AlignmentType.CENTER })], branchColWidths[2]),
      makePercentCell([makeParagraph("Ghi chú / Sự kiện", { bold: true, alignment: AlignmentType.CENTER })], branchColWidths[3]),
    ],
  });
  const branchRows = [...theme.branches]
    .sort((a, b) => a.weekNumber - b.weekNumber)
    .map(
      (b) =>
        new TableRow({
          cantSplit: true,
          children: [
            makePercentCell([makeParagraph(`Tuần ${b.weekNumber}`, { bold: true, alignment: AlignmentType.CENTER })], branchColWidths[0]),
            makePercentCell([makeParagraph(b.branchName, { bold: true })], branchColWidths[1]),
            makePercentCell(
              [makeParagraph(`${formatShortVnDate(b.startDate)} – ${formatShortVnDate(b.endDate)}`, { alignment: AlignmentType.CENTER })],
              branchColWidths[2],
            ),
            makePercentCell([makeParagraph(b.notes || "")], branchColWidths[3]),
          ],
        }),
    );

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [branchHeader, ...branchRows],
    }),
  );

  // I. MỤC TIÊU (Bảng 4 cột chia 5 lĩnh vực, giữ mã MT/CS hoặc để trống với mục tiêu mới)
  children.push(makeParagraph("I. MỤC TIÊU – NỘI DUNG – HOẠT ĐỘNG GIÁO DỤC", { bold: true, spaceBefore: 160, spaceAfter: 60 }));
  const goalColWidths = [18, 28, 27, 27];
  const goalHeader = new TableRow({
    tableHeader: true,
    children: [
      makePercentCell([makeParagraph("Lĩnh vực phát triển", { bold: true, alignment: AlignmentType.CENTER })], goalColWidths[0]),
      makePercentCell([makeParagraph("Mục tiêu (Mã MT/CS)", { bold: true, alignment: AlignmentType.CENTER })], goalColWidths[1]),
      makePercentCell([makeParagraph("Nội dung giáo dục", { bold: true, alignment: AlignmentType.CENTER })], goalColWidths[2]),
      makePercentCell([makeParagraph("Hoạt động giáo dục", { bold: true, alignment: AlignmentType.CENTER })], goalColWidths[3]),
    ],
  });
  const goalRows = theme.goals.map((g) => {
    const objPrefix = g.mtCode?.trim() ? `[${g.mtCode.trim()}] ` : "";
    return new TableRow({
      cantSplit: true,
      children: [
        makePercentCell([makeParagraph(g.domain, { bold: true })], goalColWidths[0]),
        makePercentCell(multilineToParagraphs(`${objPrefix}${g.objective}`), goalColWidths[1]),
        makePercentCell(multilineToParagraphs(g.content || ""), goalColWidths[2]),
        makePercentCell(multilineToParagraphs(g.educationalActivity || ""), goalColWidths[3]),
      ],
    });
  });

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [goalHeader, ...goalRows],
    }),
  );

  // II. YÊU CẦU, CHUẨN BỊ
  children.push(makeParagraph("II. YÊU CẦU, CHUẨN BỊ", { bold: true, spaceBefore: 160, spaceAfter: 40 }));
  const prepGroups: Array<{ title: string; items: string[] }> = [
    { title: "1. Đồ dùng trong lớp:", items: theme.preparation.inClass },
    { title: "2. Đồ dùng ngoài lớp / sân trường:", items: theme.preparation.outOfClass },
    { title: "3. Trang trí môi trường lớp học:", items: theme.preparation.classroomDecoration },
    { title: "4. Phối hợp với phụ huynh:", items: theme.preparation.parentCoordination },
  ];
  for (const grp of prepGroups) {
    if (grp.items.length === 0) continue;
    children.push(makeParagraph(grp.title, { bold: true, indentLeft: 120, spaceBefore: 60 }));
    for (const line of grp.items) {
      if (!line.trim()) continue;
      children.push(makeParagraph(`- ${line.trim()}`, { indentLeft: 240 }));
    }
  }

  // III. BẢNG TỔNG HỢP HOẠT ĐỘNG HỌC CÁC TUẦN ĐÃ LIÊN KẾT
  if (linkedWeeks.length > 0) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      makeParagraph("III. BẢNG TỔNG HỢP KẾ HOẠCH HOẠT ĐỘNG HỌC CÁC TUẦN", {
        bold: true,
        size: TITLE_SIZE_HP,
        spaceAfter: 80,
      }),
    );

    const sumWidths = [15, 17, 17, 17, 17, 17];
    const sumHeader = new TableRow({
      tableHeader: true,
      children: [
        makePercentCell([makeParagraph("Tuần / Nhánh", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[0]),
        makePercentCell([makeParagraph("Thứ hai", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[1]),
        makePercentCell([makeParagraph("Thứ ba", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[2]),
        makePercentCell([makeParagraph("Thứ tư", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[3]),
        makePercentCell([makeParagraph("Thứ năm", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[4]),
        makePercentCell([makeParagraph("Thứ sáu", { bold: true, alignment: AlignmentType.CENTER })], sumWidths[5]),
      ],
    });

    const sortedWeeks = [...linkedWeeks].sort((a, b) => a.weekNumber - b.weekNumber);
    const sumRows = sortedWeeks.map((w) => {
      const cells = [2, 3, 4, 5, 6].map((dow, i) => {
        const d = w.days.find((x) => x.dayOfWeek === dow);
        const text = !d
          ? ""
          : d.isHoliday
            ? `Nghỉ / Sự kiện: ${d.eventLabel || "Nghỉ lễ"}`
            : `${d.learningActivity.domain}: ${d.learningActivity.topic || "(Chưa điền)"}`;
        return makePercentCell(multilineToParagraphs(text), sumWidths[i + 1]);
      });

      return new TableRow({
        cantSplit: true,
        children: [
          makePercentCell(
            [
              makeParagraph(`Tuần ${w.weekNumber}`, { bold: true }),
              makeParagraph(w.branchName, { italics: true }),
              makeParagraph(`${formatShortVnDate(w.startDate)} – ${formatShortVnDate(w.endDate)}`),
            ],
            sumWidths[0],
          ),
          ...cells,
        ],
      });
    });

    children.push(
      new Table({
        width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: TABLE_BORDERS,
        rows: [sumHeader, ...sumRows],
      }),
    );
  }

  if (includePrincipalFooter && profile.templateStyle === "mau_2") {
    children.push(...buildPrincipalFooter(profile));
  }

  return children;
}

export function buildThemeDocument(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  profile: ClassProfile,
): Document {
  return wrapA4Document(buildThemeSummaryBlocks(theme, linkedWeeks, profile, true));
}

export async function buildThemeDocxBlob(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  profile: ClassProfile,
): Promise<Blob> {
  return Packer.toBlob(buildThemeDocument(theme, linkedWeeks, profile));
}

export async function buildThemeDocxUint8Array(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  profile: ClassProfile,
): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(buildThemeDocument(theme, linkedWeeks, profile)));
}

/**
 * Xuất Trọn bộ Chủ đề (Tầng 1: Khung Chủ đề + Tầng 2: Tất cả Kế hoạch tuần + Tầng 3: Tất cả Kế hoạch ngày & Giáo án chi tiết).
 */
export function buildFullThemeDocument(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Document {
  const sortedWeeks = [...linkedWeeks].sort(
    (a, b) => (a.weekInTheme - b.weekInTheme) || (a.weekNumber - b.weekNumber),
  );
  const children: Array<Paragraph | Table> = [
    ...buildThemeSummaryBlocks(theme, sortedWeeks, profile, sortedWeeks.length === 0),
  ];

  for (const week of sortedWeeks) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(...buildWeekBlocks(week, lessonsById, profile, true));
  }

  return wrapA4Document(children);
}

export async function buildFullThemeDocxBlob(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Promise<Blob> {
  return Packer.toBlob(buildFullThemeDocument(theme, linkedWeeks, lessonsById, profile));
}

export async function buildFullThemeDocxUint8Array(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
): Promise<Uint8Array> {
  return new Uint8Array(
    await Packer.toBuffer(buildFullThemeDocument(theme, linkedWeeks, lessonsById, profile)),
  );
}

export function sanitizeVietnameseFileName(raw: string): string {
  const noDiacritics = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

  const cleaned = noDiacritics
    .replace(/[^a-zA-Z0-9\s_-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 80);

  return cleaned || "Giao_An";
}
