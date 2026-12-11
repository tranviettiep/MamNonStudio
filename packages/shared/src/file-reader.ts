import fs from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";

export interface ReadReferenceResult {
  ok: boolean;
  fileName: string;
  ext: string;
  charCount: number;
  text: string;
  isScannedPdf?: boolean;
  warning?: string;
}

export async function readReferenceFile(filePath: string): Promise<ReadReferenceResult> {
  const fileName = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".txt" || ext === ".md") {
    const text = (await fs.readFile(filePath, "utf-8")).trim();
    return { ok: true, fileName, ext, charCount: text.length, text };
  }

  if (ext === ".docx") {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value.trim();
    return {
      ok: true,
      fileName,
      ext,
      charCount: text.length,
      text,
      warning:
        text.length === 0
          ? "Tệp Word không có nội dung văn bản (có thể chỉ chứa hình ảnh)."
          : undefined,
    };
  }

  if (ext === ".pdf") {
    // Dynamic import avoids loading pdfjs-dist until an actual PDF is read.
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const raw = await fs.readFile(filePath);
    const data = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    const loadingTask = pdfjs.getDocument({ data, useSystemFonts: true });
    const pdfDoc = await loadingTask.promise;

    const pages: string[] = [];
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (pageText) pages.push(pageText);
    }

    const text = pages.join("\n\n").trim();
    if (text.length < 40) {
      return {
        ok: false,
        fileName,
        ext,
        charCount: text.length,
        text,
        isScannedPdf: true,
        warning:
          "Tệp PDF này là dạng ảnh chụp/scan nên chưa đọc được chữ trực tiếp. Cô vui lòng chuyển sang tệp Word (.docx) hoặc PDF có lớp chữ trước khi chọn làm mẫu.",
      };
    }

    return { ok: true, fileName, ext, charCount: text.length, text };
  }

  return {
    ok: false,
    fileName,
    ext,
    charCount: 0,
    text: "",
    warning: `Định dạng "${ext}" chưa được hỗ trợ. Vui lòng dùng tệp .docx, .pdf (có chữ) hoặc .txt.`,
  };
}
