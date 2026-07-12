import { useEffect, useRef, useState } from "react";
import { PoseLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { analyzePose } from "./utils";
import { useApp } from "./AppContext";

const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task";

export default function PoseCam({ onStatus, active }) {
  const { t } = useApp();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const detectorRef = useRef(null);
  const rafRef = useRef(null);
  const lastTsRef = useRef(-1);
  const activeRef = useRef(active);       // ref로도 추적 (클로저 문제 방지)
  const onStatusRef = useRef(onStatus);
  const [displayStatus, setDisplayStatus] = useState("Loading");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  // ref 동기화
  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => { onStatusRef.current = onStatus; }, [onStatus]);

  // ── 모델 + 웹캠 초기화 (마운트 시 1회) ──
  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
        let detector;
        try {
          detector = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
            runningMode: "VIDEO", numPoses: 1,
          });
        } catch {
          detector = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
            runningMode: "VIDEO", numPoses: 1,
          });
        }
        if (cancelled) return;
        detectorRef.current = detector;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 480, height: 360, facingMode: "user" },
        });
        if (cancelled) { stream.getTracks().forEach((tr) => tr.stop()); return; }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
          setReady(true);
          setDisplayStatus("Normal");
          // 준비되면 바로 루프 시작 (active 여부와 무관하게 영상은 계속 그림)
          startLoop();
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.name === "NotAllowedError" ? "카메라 권한 필요" : "초기화 실패");
          setDisplayStatus("Camera_Error");
        }
      }
    }

    // ── 프레임 루프 (한 번만 시작, 컴포넌트 언마운트까지 유지) ──
    function startLoop() {
      function frame() {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const detector = detectorRef.current;

        if (!video || !canvas || !detector) {
          rafRef.current = requestAnimationFrame(frame);
          return;
        }

        // 비디오가 준비 안 됐으면 다음 프레임
        if (video.readyState < 2) {
          rafRef.current = requestAnimationFrame(frame);
          return;
        }

        const w = video.videoWidth;
        const h = video.videoHeight;
        const ctx = canvas.getContext("2d");

        // 캔버스에 항상 웹캠 영상 그리기 (거울 반전)
        canvas.width = w;
        canvas.height = h;
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, -w, 0, w, h);
        ctx.restore();

        // 감지 활성 상태일 때만 포즈 분석
        if (activeRef.current) {
          const ts = performance.now();
          // 타임스탬프 중복 방지
          if (ts > lastTsRef.current + 30) { // 최소 30ms 간격
            lastTsRef.current = ts;

            try {
              const result = detector.detectForVideo(video, ts);

              // 랜드마크 점 그리기
              if (result.landmarks?.length > 0) {
                const lm = result.landmarks[0];
                const points = [
                  [0, "#ef4444"],   // 코 빨강
                  [11, "#3b82f6"],  // 좌어깨 파랑
                  [12, "#3b82f6"],  // 우어깨 파랑
                  [15, "#22c55e"],  // 좌손목 초록
                  [16, "#22c55e"],  // 우손목 초록
                ];
                points.forEach(([idx, color]) => {
                  const x = (1 - lm[idx].x) * w;  // 거울 반전 보정
                  const y = lm[idx].y * h;
                  ctx.beginPath();
                  ctx.arc(x, y, 6, 0, Math.PI * 2);
                  ctx.fillStyle = color;
                  ctx.fill();
                });

                // 감지 박스 그리기
                const sx = ((1 - lm[11].x) + (1 - lm[12].x)) / 2 * w;
                const sw = Math.abs(lm[11].x - lm[12].x) * w;
                const ny = lm[0].y * h;
                const sy = (lm[11].y + lm[12].y) / 2 * h;
                ctx.strokeStyle = "#fbbf24";
                ctx.lineWidth = 2;
                ctx.strokeRect(
                  sx - sw * 0.65,
                  ny - sw * 0.1,
                  sw * 1.3,
                  (sy + sw * 0.25) - (ny - sw * 0.1)
                );
              }

              // 상태 판정
              const st = analyzePose(result.landmarks, w, h);
              setDisplayStatus(st);
              onStatusRef.current?.(st);
            } catch (e) {
              // 간헐적 MediaPipe 에러 무시 (다음 프레임에서 재시도)
              console.warn("Pose detection frame skip:", e.message);
            }
          }
        } else {
          // 비활성 상태: Normal 유지
          setDisplayStatus("Normal");
          onStatusRef.current?.("Normal");
        }

        rafRef.current = requestAnimationFrame(frame);
      }

      // 기존 루프가 있으면 정리
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(frame);
    }

    setup();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const s = videoRef.current?.srcObject;
      if (s) s.getTracks().forEach((tr) => tr.stop());
    };
  }, []); // 마운트 시 1회만

  const statusMap = {
    Loading: { dot: "bg-stone-400", label: t("camLoading") },
    Normal: { dot: "bg-emerald-500", label: t("normal") },
    Drowsy: { dot: "bg-amber-500", label: t("drowsy") },
    Using_Phone: { dot: "bg-red-500", label: t("usingPhone") },
    Camera_Error: { dot: "bg-stone-400", label: error || t("camError") },
  };
  const cur = statusMap[displayStatus] || statusMap.Loading;

  return (
    <div className="space-y-2">
      {/* 웹캠 */}
      <div className="relative rounded-lg overflow-hidden border"
        style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}>
        <video ref={videoRef} autoPlay playsInline muted className="hidden" />
        <canvas ref={canvasRef} className="w-full aspect-video object-cover" />
        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-xs"
            style={{ color: "var(--text-dim)" }}>
            {t("camLoading")}
          </div>
        )}
        {/* 활성/비활성 표시 오버레이 */}
        {ready && !active && (
          <div className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-md font-medium"
            style={{ background: "rgba(0,0,0,0.6)", color: "#a8a29e" }}>
            {t("camWaiting")}
          </div>
        )}
        {ready && active && (
          <div className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-md font-medium"
            style={{ background: "rgba(0,0,0,0.6)", color: "#22c55e" }}>
            🟢 감지 중
          </div>
        )}
      </div>

      {/* 내 상태 */}
      <div className="rounded-lg px-3 py-2.5 flex items-center gap-2.5 border"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <span className={`w-2.5 h-2.5 rounded-full ${cur.dot} ${
          displayStatus !== "Normal" && displayStatus !== "Loading" && displayStatus !== "Camera_Error"
            ? "animate-pulse" : ""
        }`} />
        <span className="text-sm font-medium" style={{ color: "var(--text)" }}>{cur.label}</span>
      </div>
    </div>
  );
}
