import type { BmiStatus, HeightStatus, StudentGender, WeightStatus } from "./types.js";

/**
 * Chuẩn phân loại dinh dưỡng WHO 2006 (24–59 tháng) & WHO 2007 (60–78 tháng)
 * áp dụng tại trường mầm non Việt Nam (Bộ Y tế):
 * - Cân nặng theo tuổi < -2SD => SDDTNC (underweight)
 * - Chiều cao theo tuổi < -2SD => SDDTTC (stunted)
 * - BMI theo tuổi:
 *   + Dưới 60 tháng: >= +2SD (Thừa cân), >= +3SD (Béo phì)
 *   + Từ 60 tháng trở lên: >= +1SD (Thừa cân), >= +2SD (Béo phì)
 *   (Khi trẻ Thừa cân/Béo phì, cột Cân nặng Bình thường để trống theo đúng mẫu sổ cân đo).
 */

interface WhoAnchor {
  months: number;
  wNeg2: number; // Weight-for-age -2SD (kg)
  hNeg2: number; // Height-for-age -2SD (cm)
  bmiOver: number; // Overweight BMI threshold (+2SD if <60m, +1SD if >=60m)
  bmiObese: number; // Obese BMI threshold (+3SD if <60m, +2SD if >=60m)
}

const BOYS_UNDER_60: WhoAnchor[] = [
  { months: 24, wNeg2: 9.7, hNeg2: 81.0, bmiOver: 18.9, bmiObese: 20.6 },
  { months: 30, wNeg2: 10.5, hNeg2: 85.1, bmiOver: 18.6, bmiObese: 20.2 },
  { months: 36, wNeg2: 11.3, hNeg2: 88.7, bmiOver: 18.4, bmiObese: 20.0 },
  { months: 42, wNeg2: 12.0, hNeg2: 91.9, bmiOver: 18.2, bmiObese: 19.8 },
  { months: 48, wNeg2: 12.7, hNeg2: 94.9, bmiOver: 18.2, bmiObese: 19.9 },
  { months: 54, wNeg2: 13.4, hNeg2: 97.8, bmiOver: 18.2, bmiObese: 20.0 },
  { months: 59, wNeg2: 14.0, hNeg2: 100.3, bmiOver: 18.3, bmiObese: 20.2 },
];

const BOYS_60_PLUS: WhoAnchor[] = [
  { months: 60, wNeg2: 14.1, hNeg2: 100.7, bmiOver: 16.6, bmiObese: 18.3 },
  { months: 66, wNeg2: 15.0, hNeg2: 103.4, bmiOver: 16.7, bmiObese: 18.4 },
  { months: 72, wNeg2: 15.9, hNeg2: 106.1, bmiOver: 16.8, bmiObese: 18.5 },
  { months: 78, wNeg2: 16.8, hNeg2: 108.8, bmiOver: 16.9, bmiObese: 18.8 },
];

const GIRLS_UNDER_60: WhoAnchor[] = [
  { months: 24, wNeg2: 9.0, hNeg2: 79.3, bmiOver: 18.7, bmiObese: 20.6 },
  { months: 30, wNeg2: 10.0, hNeg2: 83.6, bmiOver: 18.5, bmiObese: 20.4 },
  { months: 36, wNeg2: 10.8, hNeg2: 87.4, bmiOver: 18.4, bmiObese: 20.6 },
  { months: 42, wNeg2: 11.6, hNeg2: 90.9, bmiOver: 18.5, bmiObese: 20.7 },
  { months: 48, wNeg2: 12.3, hNeg2: 94.1, bmiOver: 18.5, bmiObese: 20.9 },
  { months: 54, wNeg2: 13.0, hNeg2: 97.1, bmiOver: 18.6, bmiObese: 21.1 },
  { months: 59, wNeg2: 13.6, hNeg2: 99.5, bmiOver: 18.6, bmiObese: 21.2 },
];

const GIRLS_60_PLUS: WhoAnchor[] = [
  { months: 60, wNeg2: 13.7, hNeg2: 99.9, bmiOver: 16.9, bmiObese: 18.8 },
  { months: 66, wNeg2: 14.6, hNeg2: 102.3, bmiOver: 16.9, bmiObese: 18.9 },
  { months: 72, wNeg2: 15.3, hNeg2: 104.9, bmiOver: 17.0, bmiObese: 19.2 },
  { months: 78, wNeg2: 16.1, hNeg2: 107.4, bmiOver: 17.1, bmiObese: 19.5 },
];

function interpolate(anchors: WhoAnchor[], ageMonths: number): WhoAnchor {
  if (ageMonths <= anchors[0].months) return anchors[0];
  const last = anchors[anchors.length - 1];
  if (ageMonths >= last.months) return last;

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (ageMonths >= a.months && ageMonths <= b.months) {
      const t = (ageMonths - a.months) / (b.months - a.months);
      return {
        months: ageMonths,
        wNeg2: a.wNeg2 + (b.wNeg2 - a.wNeg2) * t,
        hNeg2: a.hNeg2 + (b.hNeg2 - a.hNeg2) * t,
        bmiOver: a.bmiOver + (b.bmiOver - a.bmiOver) * t,
        bmiObese: a.bmiObese + (b.bmiObese - a.bmiObese) * t,
      };
    }
  }
  return last;
}

export function calculateAgeMonths(birthDateIso?: string, checkDateIso?: string): number | null {
  if (!birthDateIso || !checkDateIso) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso) || !/^\d{4}-\d{2}-\d{2}$/.test(checkDateIso)) {
    return null;
  }
  const [by, bm, bd] = birthDateIso.split("-").map(Number);
  const [cy, cm, cd] = checkDateIso.split("-").map(Number);
  const birthMs = Date.UTC(by, bm - 1, bd);
  const checkMs = Date.UTC(cy, cm - 1, cd);
  if (checkMs <= birthMs) return null;
  return Number(((checkMs - birthMs) / (1000 * 60 * 60 * 24 * 30.4375)).toFixed(1));
}

/**
 * Tính số tháng tuổi tròn (completed months, tương đương DATEDIF(birthDate, checkDate, "M"))
 * dùng để hiển thị cột "Tháng tuổi" trên sổ cân đo sức khỏe mầm non.
 */
export function calculateCompletedAgeMonths(
  birthDateIso?: string,
  checkDateIso?: string,
): number | null {
  if (!birthDateIso || !checkDateIso) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso) || !/^\d{4}-\d{2}-\d{2}$/.test(checkDateIso)) {
    return null;
  }
  const [by, bm, bd] = birthDateIso.split("-").map(Number);
  const [cy, cm, cd] = checkDateIso.split("-").map(Number);
  if (Date.UTC(cy, cm - 1, cd) < Date.UTC(by, bm - 1, bd)) return null;
  const months = (cy - by) * 12 + (cm - bm) - (cd < bd ? 1 : 0);
  return months >= 0 ? months : null;
}

export interface WhoClassificationResult {
  ageMonths: number | null;
  bmi: number | null;
  weightStatus: WeightStatus;
  heightStatus: HeightStatus;
  bmiStatus: BmiStatus;
}

export function classifyChildGrowthWho(params: {
  gender: StudentGender;
  birthDate?: string;
  checkDate: string;
  weightKg?: number | null;
  heightCm?: number | null;
}): WhoClassificationResult {
  const { gender, birthDate, checkDate, weightKg, heightCm } = params;
  const hasWeight = typeof weightKg === "number" && weightKg > 0;
  const hasHeight = typeof heightCm === "number" && heightCm > 0;

  if (!hasWeight && !hasHeight) {
    return {
      ageMonths: calculateAgeMonths(birthDate, checkDate),
      bmi: null,
      weightStatus: "none",
      heightStatus: "none",
      bmiStatus: "normal",
    };
  }

  // Nếu chưa có ngày sinh, tạm dùng mốc 60 tháng (5 tuổi) để ước lượng ban đầu
  const ageMonths = calculateAgeMonths(birthDate, checkDate) ?? 60;
  const isGirl = gender === "nu";
  const table =
    ageMonths < 60
      ? isGirl
        ? GIRLS_UNDER_60
        : BOYS_UNDER_60
      : isGirl
        ? GIRLS_60_PLUS
        : BOYS_60_PLUS;
  const threshold = interpolate(table, ageMonths);

  let bmi: number | null = null;
  let bmiStatus: BmiStatus = "normal";
  if (hasWeight && hasHeight) {
    const hMeters = heightCm / 100;
    bmi = Number((weightKg / (hMeters * hMeters)).toFixed(2));
    if (bmi >= threshold.bmiObese) {
      bmiStatus = "obese";
    } else if (bmi >= threshold.bmiOver) {
      bmiStatus = "overweight";
    }
  }

  let weightStatus: WeightStatus = "none";
  if (hasWeight) {
    if (bmiStatus === "overweight" || bmiStatus === "obese") {
      // Theo mẫu sổ cân đo mầm non: khi thừa cân/béo phì, không tick "Cân nặng bình thường"
      weightStatus = "none";
    } else if (weightKg < threshold.wNeg2) {
      weightStatus = "underweight";
    } else {
      weightStatus = "normal";
    }
  }

  let heightStatus: HeightStatus = "none";
  if (hasHeight) {
    heightStatus = heightCm < threshold.hNeg2 ? "stunted" : "normal";
  }

  return {
    ageMonths,
    bmi,
    weightStatus,
    heightStatus,
    bmiStatus,
  };
}
