// ============================================================
//  포즈 판정 (app.py 로직 포팅)
// ============================================================
export function analyzePose(landmarks, w, h) {
  if (!landmarks || landmarks.length === 0) return "Normal";
  const lm = landmarks[0];
  const noseY = lm[0].y * h;
  const lsX = lm[11].x * w, lsY = lm[11].y * h;
  const rsX = lm[12].x * w, rsY = lm[12].y * h;
  const lwX = lm[15].x * w, lwY = lm[15].y * h;
  const rwX = lm[16].x * w, rwY = lm[16].y * h;

  const shoulderX = (lsX + rsX) / 2;
  const shoulderY = (lsY + rsY) / 2;
  const shoulderWidth = Math.abs(lsX - rsX);

  const headDropThreshold = shoulderWidth * 0.35;
  if (noseY > shoulderY - headDropThreshold) return "Drowsy";

  const boxLeft = shoulderX - shoulderWidth * 0.65;
  const boxRight = shoulderX + shoulderWidth * 0.65;
  const boxTop = noseY - shoulderWidth * 0.1;
  const boxBottom = shoulderY + shoulderWidth * 0.25;
  const leftIn = lwX > boxLeft && lwX < boxRight && lwY > boxTop && lwY < boxBottom;
  const rightIn = rwX > boxLeft && rwX < boxRight && rwY > boxTop && rwY < boxBottom;
  if (leftIn || rightIn) return "Using_Phone";

  return "Normal";
}

// ============================================================
//  시간 포맷
// ============================================================
export function fmtHMS(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ============================================================
//  NEIS 급식 API (상암고: B10 / 7010806)
// ============================================================
const NEIS_ATPT = "B10";
const NEIS_SCHOOL = "7010806";

export async function fetchMeal() {
  const now = new Date();
  const ymd =
    now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0");

  const url = `https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&ATPT_OFCDC_SC_CODE=${NEIS_ATPT}&SD_SCHUL_CODE=${NEIS_SCHOOL}&MLSV_YMD=${ymd}`;

  const res = await fetch(url);
  const data = await res.json();
  const rows = data?.mealServiceDietInfo?.[1]?.row;
  if (!rows) return [];

  return rows.map((row) => ({
    type: row.MMEAL_SC_NM,
    menu: row.DDISH_NM
      .replace(/<br\/>/g, "\n")
      .split("\n")
      .map((x) => x.replace(/\s*\([\d.]+\)/g, "").trim())
      .filter(Boolean),
    cal: row.CAL_INFO || "",
  }));
}

// ============================================================
//  관리자 이메일 (본인 GitHub 이메일로 바꾸세요 — 게시글 삭제 권한)
// ============================================================
export const ADMIN_EMAIL = "ADMIN_EMAIL@example.com";

// ============================================================
//  과목 정의
// ============================================================
export const SUBJECTS = [
  { id: "korean", color: "#ef4444" },
  { id: "math", color: "#3b82f6" },
  { id: "english", color: "#22c55e" },
  { id: "science", color: "#a855f7" },
  { id: "etc", color: "#f59e0b" },
];
