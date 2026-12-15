import type { BmiStatus, HeightStatus, StudentGender, WeightStatus } from "./types.js";

/**
 * Chuẩn phân loại dinh dưỡng WHO 2006 (24–59 tháng) & WHO 2007 (60–78 tháng)
 * áp dụng cho bậc học Mẫu giáo tại Việt Nam (Bộ Y tế / Viện Dinh dưỡng):
 *
 * 1. Cân nặng theo tuổi (WAZ): < -2SD => SDDTNC (underweight)
 * 2. Chiều cao theo tuổi (HAZ): < -2SD => SDDTTC (stunted)
 * 3. BMI theo tuổi (BAZ - tính theo phương pháp LMS chuẩn WHO):
 *    - Dưới 60 tháng (WHO 2006):
 *      + BAZ < -3SD              => Gầy còm nặng (severely_wasted)
 *      + -3SD <= BAZ < -2SD      => Gầy còm (wasted)
 *      + -2SD <= BAZ <= +1SD     => Bình thường (normal)
 *      + +1SD < BAZ <= +2SD      => Nguy cơ thừa cân (risk_overweight)
 *      + +2SD < BAZ <= +3SD      => Thừa cân (overweight)
 *      + BAZ > +3SD              => Béo phì (obese)
 *    - Từ 60 tháng trở lên (WHO 2007):
 *      + BAZ < -3SD              => Gầy còm nặng (severely_wasted)
 *      + -3SD <= BAZ < -2SD      => Gầy còm (wasted)
 *      + -2SD <= BAZ <= +1SD     => Bình thường (normal)
 *      + +1SD < BAZ <= +2SD      => Thừa cân (overweight)
 *      + BAZ > +2SD              => Béo phì (obese)
 *
 * (Khi trẻ Thừa cân/Béo phì, cột Cân nặng Bình thường để trống theo đúng mẫu sổ cân đo.
 *  Với mức Nguy cơ thừa cân <60 tháng, cân nặng trên sổ hành chính vẫn giữ Bình thường).
 */

interface WhoAnchor {
  months: number;
  wNeg2: number; // Weight-for-age -2SD (kg)
  hNeg2: number; // Height-for-age -2SD (cm)
  bmiL: number; // WHO BMI-for-age Box-Cox power L
  bmiM: number; // WHO BMI-for-age median M
  bmiS: number; // WHO BMI-for-age coefficient of variation S
}

const BOYS_UNDER_60: WhoAnchor[] = [
  { months: 24, wNeg2: 9.7, hNeg2: 81.0, bmiL: -0.3521, bmiM: 15.7294, bmiS: 0.08064 },
  { months: 30, wNeg2: 10.5, hNeg2: 85.1, bmiL: -0.4501, bmiM: 15.654, bmiS: 0.07938 },
  { months: 36, wNeg2: 11.3, hNeg2: 88.7, bmiL: -0.5355, bmiM: 15.5637, bmiS: 0.0786 },
  { months: 42, wNeg2: 12.0, hNeg2: 91.9, bmiL: -0.6085, bmiM: 15.448, bmiS: 0.07853 },
  { months: 48, wNeg2: 12.7, hNeg2: 94.9, bmiL: -0.6687, bmiM: 15.3248, bmiS: 0.07922 },
  { months: 54, wNeg2: 13.4, hNeg2: 97.8, bmiL: -0.7155, bmiM: 15.229, bmiS: 0.08057 },
  { months: 59, wNeg2: 14.0, hNeg2: 100.3, bmiL: -0.7448, bmiM: 15.1743, bmiS: 0.082 },
];

const BOYS_60_PLUS: WhoAnchor[] = [
  { months: 60, wNeg2: 14.1, hNeg2: 100.7, bmiL: -0.7387, bmiM: 15.2441, bmiS: 0.0819 },
  { months: 66, wNeg2: 15.0, hNeg2: 103.4, bmiL: -0.8327, bmiM: 15.2768, bmiS: 0.08378 },
  { months: 72, wNeg2: 15.9, hNeg2: 106.1, bmiL: -0.9228, bmiM: 15.3062, bmiS: 0.08582 },
  { months: 78, wNeg2: 16.8, hNeg2: 108.8, bmiL: -1.0079, bmiM: 15.3621, bmiS: 0.08812 },
];

const GIRLS_UNDER_60: WhoAnchor[] = [
  { months: 24, wNeg2: 9.0, hNeg2: 79.3, bmiL: -0.3833, bmiM: 15.424, bmiS: 0.08549 },
  { months: 30, wNeg2: 10.0, hNeg2: 83.6, bmiL: -0.4646, bmiM: 15.4426, bmiS: 0.08469 },
  { months: 36, wNeg2: 10.8, hNeg2: 87.4, bmiL: -0.5356, bmiM: 15.3968, bmiS: 0.08532 },
  { months: 42, wNeg2: 11.6, hNeg2: 90.9, bmiL: -0.5955, bmiM: 15.3316, bmiS: 0.08699 },
  { months: 48, wNeg2: 12.3, hNeg2: 94.1, bmiL: -0.6431, bmiM: 15.2747, bmiS: 0.08944 },
  { months: 54, wNeg2: 13.0, hNeg2: 97.1, bmiL: -0.6776, bmiM: 15.2494, bmiS: 0.09242 },
  { months: 59, wNeg2: 13.6, hNeg2: 99.5, bmiL: -0.6959, bmiM: 15.2529, bmiS: 0.09515 },
];

const GIRLS_60_PLUS: WhoAnchor[] = [
  { months: 60, wNeg2: 13.7, hNeg2: 99.9, bmiL: -0.8886, bmiM: 15.2441, bmiS: 0.09692 },
  { months: 66, wNeg2: 14.6, hNeg2: 102.3, bmiL: -0.9277, bmiM: 15.2292, bmiS: 0.09892 },
  { months: 72, wNeg2: 15.3, hNeg2: 104.9, bmiL: -0.963, bmiM: 15.2602, bmiS: 0.1011 },
  { months: 78, wNeg2: 16.1, hNeg2: 107.4, bmiL: -0.9937, bmiM: 15.3248, bmiS: 0.10366 },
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
        bmiL: a.bmiL + (b.bmiL - a.bmiL) * t,
        bmiM: a.bmiM + (b.bmiM - a.bmiM) * t,
        bmiS: a.bmiS + (b.bmiS - a.bmiS) * t,
      };
    }
  }
  return last;
}

function getAnchorForAge(gender: StudentGender, ageMonths: number): WhoAnchor {
  const isGirl = gender === "nu";
  const table =
    ageMonths < 60
      ? isGirl
        ? GIRLS_UNDER_60
        : BOYS_UNDER_60
      : isGirl
        ? GIRLS_60_PLUS
        : BOYS_60_PLUS;
  return interpolate(table, ageMonths);
}

function lmsToBmi(L: number, M: number, S: number, z: number): number {
  if (Math.abs(L) < 1e-6) {
    return M * Math.exp(S * z);
  }
  return M * Math.pow(1 + L * S * z, 1 / L);
}

/**
 * Tính BMI-for-age Z-score (BAZ) theo phương pháp LMS chuẩn WHO 2006/2007,
 * có áp dụng hiệu chỉnh biên cho |z| > 3 (WHO restricted LMS).
 */
function calculateLmsZScore(value: number, L: number, M: number, S: number): number {
  const rawZ =
    Math.abs(L) < 1e-6
      ? Math.log(value / M) / S
      : (Math.pow(value / M, L) - 1) / (L * S);

  if (rawZ > 3) {
    const sd3Pos = lmsToBmi(L, M, S, 3);
    const sd2Pos = lmsToBmi(L, M, S, 2);
    const sd23Pos = sd3Pos - sd2Pos;
    return sd23Pos > 0 ? 3 + (value - sd3Pos) / sd23Pos : rawZ;
  }
  if (rawZ < -3) {
    const sd3Neg = lmsToBmi(L, M, S, -3);
    const sd2Neg = lmsToBmi(L, M, S, -2);
    const sd23Neg = sd2Neg - sd3Neg;
    return sd23Neg > 0 ? -3 + (value - sd3Neg) / sd23Neg : rawZ;
  }
  return rawZ;
}

export interface WhoBmiThresholds {
  sdNeg3: number;
  sdNeg2: number;
  sdNeg1: number;
  median: number;
  sdPos1: number;
  sdPos2: number;
  sdPos3: number;
  /** Ngưỡng dưới vùng bình thường (-2SD) */
  normalMin: number;
  /** Ngưỡng trên vùng bình thường (+1SD) */
  normalMax: number;
  /** Ngưỡng bắt đầu thừa cân (+2SD nếu <60 tháng, +1SD nếu >=60 tháng) */
  overweightMin: number;
  /** Ngưỡng bắt đầu béo phì (+3SD nếu <60 tháng, +2SD nếu >=60 tháng) */
  obeseMin: number;
}

export function getWhoBmiThresholds(
  gender: StudentGender,
  ageMonths: number,
): WhoBmiThresholds {
  const anchor = getAnchorForAge(gender, ageMonths);
  const { bmiL: L, bmiM: M, bmiS: S } = anchor;
  const round2 = (n: number) => Number(n.toFixed(2));
  const sdNeg3 = round2(lmsToBmi(L, M, S, -3));
  const sdNeg2 = round2(lmsToBmi(L, M, S, -2));
  const sdNeg1 = round2(lmsToBmi(L, M, S, -1));
  const median = round2(M);
  const sdPos1 = round2(lmsToBmi(L, M, S, 1));
  const sdPos2 = round2(lmsToBmi(L, M, S, 2));
  const sdPos3 = round2(lmsToBmi(L, M, S, 3));
  const isUnder60 = ageMonths < 60;

  return {
    sdNeg3,
    sdNeg2,
    sdNeg1,
    median,
    sdPos1,
    sdPos2,
    sdPos3,
    normalMin: sdNeg2,
    normalMax: sdPos1,
    overweightMin: isUnder60 ? sdPos2 : sdPos1,
    obeseMin: isUnder60 ? sdPos3 : sdPos2,
  };
}

export function calculateBmi(
  weightKg?: number | null,
  heightCm?: number | null,
): number | null {
  if (
    typeof weightKg !== "number" ||
    typeof heightCm !== "number" ||
    weightKg <= 0 ||
    heightCm <= 0
  ) {
    return null;
  }
  const hMeters = heightCm / 100;
  return Number((weightKg / (hMeters * hMeters)).toFixed(2));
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

export function bmiStatusLabelVi(status?: BmiStatus | string | null): string {
  switch (status) {
    case "severely_wasted":
      return "Gầy còm nặng";
    case "wasted":
      return "Gầy còm";
    case "normal":
      return "Bình thường";
    case "risk_overweight":
      return "Nguy cơ thừa cân";
    case "overweight":
      return "Thừa cân";
    case "obese":
      return "Béo phì";
    default:
      return "Chưa phân loại";
  }
}

export function bmiStatusShortLabelVi(status?: BmiStatus | string | null): string {
  switch (status) {
    case "severely_wasted":
      return "Gầy nặng";
    case "wasted":
      return "Gầy còm";
    case "normal":
      return "Bình thường";
    case "risk_overweight":
      return "Nguy cơ TC";
    case "overweight":
      return "Thừa cân";
    case "obese":
      return "Béo phì";
    default:
      return "—";
  }
}

export interface WhoClassificationResult {
  ageMonths: number | null;
  bmi: number | null;
  bmiZScore: number | null;
  bmiThresholds: WhoBmiThresholds | null;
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
      bmiZScore: null,
      bmiThresholds: null,
      weightStatus: "none",
      heightStatus: "none",
      bmiStatus: "none",
    };
  }

  // Nếu chưa có ngày sinh, tạm dùng mốc 60 tháng (5 tuổi) để ước lượng ban đầu
  const ageMonths = calculateAgeMonths(birthDate, checkDate) ?? 60;
  const anchor = getAnchorForAge(gender, ageMonths);
  const bmiThresholds = getWhoBmiThresholds(gender, ageMonths);

  let bmi: number | null = null;
  let bmiZScore: number | null = null;
  let bmiStatus: BmiStatus = "none";

  if (hasWeight && hasHeight) {
    bmi = calculateBmi(weightKg, heightCm);
    if (bmi !== null) {
      const z = calculateLmsZScore(bmi, anchor.bmiL, anchor.bmiM, anchor.bmiS);
      bmiZScore = Number(z.toFixed(2));
      if (z < -3) {
        bmiStatus = "severely_wasted";
      } else if (z < -2) {
        bmiStatus = "wasted";
      } else if (ageMonths < 60) {
        if (z > 3) {
          bmiStatus = "obese";
        } else if (z > 2) {
          bmiStatus = "overweight";
        } else if (z > 1) {
          bmiStatus = "risk_overweight";
        } else {
          bmiStatus = "normal";
        }
      } else {
        if (z > 2) {
          bmiStatus = "obese";
        } else if (z > 1) {
          bmiStatus = "overweight";
        } else {
          bmiStatus = "normal";
        }
      }
    }
  }

  let weightStatus: WeightStatus = "none";
  if (hasWeight) {
    if (bmiStatus === "overweight" || bmiStatus === "obese") {
      // Theo mẫu sổ cân đo mầm non: khi thừa cân/béo phì, không tick "Cân nặng bình thường"
      weightStatus = "none";
    } else if (weightKg < anchor.wNeg2) {
      weightStatus = "underweight";
    } else {
      weightStatus = "normal";
    }
  }

  let heightStatus: HeightStatus = "none";
  if (hasHeight) {
    heightStatus = heightCm < anchor.hNeg2 ? "stunted" : "normal";
  }

  return {
    ageMonths,
    bmi,
    bmiZScore,
    bmiThresholds,
    weightStatus,
    heightStatus,
    bmiStatus,
  };
}

/**
 * Tạo gợi ý nhận xét dinh dưỡng ngắn gọn theo chỉ số BMI để giáo viên
 * tham khảo hoặc sao chép gửi trao đổi với phụ huynh.
 */
export function buildBmiParentGuidance(params: {
  studentName: string;
  weightKg?: number | null;
  heightCm?: number | null;
  ageMonths: number | null;
  bmi: number | null;
  bmiZScore: number | null;
  bmiStatus: BmiStatus;
  bmiThresholds: WhoBmiThresholds | null;
  deltaBmi?: number | null;
}): string {
  const {
    studentName,
    weightKg,
    heightCm,
    ageMonths,
    bmi,
    bmiZScore,
    bmiStatus,
    bmiThresholds,
    deltaBmi,
  } = params;

  if (bmi === null || bmiStatus === "none") {
    return `Bé ${studentName} chưa có đủ dữ liệu cân nặng và chiều cao trong đợt cân đo này để đánh giá chỉ số BMI.`;
  }

  const agePart = ageMonths !== null ? ` (${Math.floor(ageMonths)} tháng)` : "";
  const metricsPart =
    weightKg && heightCm ? `cân nặng ${weightKg} kg, chiều cao ${heightCm} cm, ` : "";
  const zPart =
    bmiZScore !== null ? ` (Z-score: ${bmiZScore >= 0 ? `+${bmiZScore}` : bmiZScore} SD)` : "";
  const rangePart = bmiThresholds
    ? ` Ngưỡng BMI bình thường theo tuổi: ${bmiThresholds.normalMin.toFixed(1)} – ${bmiThresholds.normalMax.toFixed(1)}.`
    : "";
  const trendPart =
    typeof deltaBmi === "number" && deltaBmi !== 0
      ? ` So với đợt trước, BMI ${deltaBmi > 0 ? `tăng +${deltaBmi.toFixed(2)}` : `giảm ${deltaBmi.toFixed(2)}`}.`
      : "";

  let advice = "";
  switch (bmiStatus) {
    case "severely_wasted":
      advice =
        "Khuyến nghị: Gia đình phối hợp nhà trường theo dõi sát bữa ăn, tăng cường bữa phụ giàu năng lượng/đạm-béo lành mạnh và đưa bé khám chuyên khoa dinh dưỡng sớm.";
      break;
    case "wasted":
      advice =
        "Khuyến nghị: Bổ sung đa dạng thực phẩm giàu đạm, sữa và chất béo tốt, chia nhỏ bữa hợp lý và khuyến khích bé ăn hết suất, ngủ đủ giấc.";
      break;
    case "normal":
      advice =
        "Khuyến nghị: Thể trạng bé phát triển cân đối. Duy trì chế độ ăn đa dạng 4 nhóm chất, uống đủ nước và vận động ngoài trời hằng ngày.";
      break;
    case "risk_overweight":
      advice =
        "Khuyến nghị: Bé đang ở ngưỡng nguy cơ thừa cân. Nên tăng rau xanh, hạn chế bánh kẹo/nước ngọt/đồ chiên rán buổi tối và tăng cường vận động thể chất.";
      break;
    case "overweight":
      advice =
        "Khuyến nghị: Phối hợp điều chỉnh khẩu phần buổi tối hợp lý (giảm tinh bột nhanh, đồ ngọt, sữa có đường), ưu tiên rau xanh và vận động tích cực ít nhất 60 phút/ngày.";
      break;
    case "obese":
      advice =
        "Khuyến nghị: Không ép giảm cân đột ngột mà kiểm soát tốc độ tăng cân để chiều cao phát triển kịp; hạn chế đồ ngọt/thức ăn nhanh, tăng vận động và tham khảo thêm tư vấn bác sĩ dinh dưỡng.";
      break;
  }

  return `Bé ${studentName}${agePart}: ${metricsPart}BMI đạt ${bmi.toFixed(2)}${zPart} — Phân loại: ${bmiStatusLabelVi(bmiStatus)}.${rangePart}${trendPart} ${advice}`;
}
