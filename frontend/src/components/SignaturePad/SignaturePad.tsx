import { useCallback, useEffect, useRef, useState } from "react";

type SignatureMode = "typed" | "drawn" | "uploaded";

function fitTextFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxH: number,
  fontFamily: string,
): number {
  let lo = 8;
  let hi = Math.max(maxH, 20);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi + 1) / 2);
    ctx.font = `${mid}px ${fontFamily}`;
    const m = ctx.measureText(text);
    if (m.width <= maxW && mid <= maxH) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function SignaturePad({
  onSubmit,
  onPreviewChange,
  initialText = "",
  fieldWidth = 300,
  fieldHeight = 80,
}: {
  onSubmit: (signatureText: string, type: SignatureMode, imageData?: string) => Promise<void>;
  onPreviewChange?: (base64: string | null) => void;
  initialText?: string;
  fieldWidth?: number;
  fieldHeight?: number;
}) {
  const [mode, setMode] = useState<SignatureMode>("typed");
  const [typedText, setTypedText] = useState(initialText);
  const [drawingData, setDrawingData] = useState<string | null>(null);
  const [uploadedData, setUploadedData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  function initCanvas(canvas: HTMLCanvasElement | null) {
    if (!canvas) return;
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#19221f";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function getPos(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function startDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    setIsDrawing(true);
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }

  function draw(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function stopDraw() {
    setIsDrawing(false);
    if (canvasRef.current) {
      setDrawingData(canvasRef.current.toDataURL("image/png").split(",")[1]);
    }
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setDrawingData(null);
  }

  const generatePreview = useCallback(() => {
    if (!onPreviewChange) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(fieldWidth));
    const h = Math.max(1, Math.round(fieldHeight));
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);

    if (mode === "typed" && typedText.trim()) {
      const fontFamily = "'Brush Script MT', 'Segoe Script', cursive";
      const fontSize = fitTextFontSize(ctx, typedText, w - 8, h - 4, fontFamily);
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${fontSize}px ${fontFamily}`;
      ctx.fillStyle = "#19221f";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(typedText, w / 2, h / 2);
      onPreviewChange(canvas.toDataURL("image/png").split(",")[1]);
    } else if (mode === "drawn" && drawingData) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
        const scale = Math.min(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        onPreviewChange(canvas.toDataURL("image/png").split(",")[1]);
      };
      img.src = `data:image/png;base64,${drawingData}`;
      return;
    } else if (mode === "uploaded" && uploadedData) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
        const scale = Math.min(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        onPreviewChange(canvas.toDataURL("image/png").split(",")[1]);
      };
      img.src = `data:image/png;base64,${uploadedData}`;
      return;
    } else {
      onPreviewChange(null);
    }
  }, [mode, typedText, drawingData, uploadedData, fieldWidth, fieldHeight, onPreviewChange]);

  useEffect(() => {
    generatePreview();
  }, [generatePreview]);

  useEffect(() => {
    return () => { onPreviewChange?.(null); };
  }, [onPreviewChange]);

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setUploadedData(dataUrl.split(",")[1]);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  async function submit() {
    setSaving(true);
    try {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(fieldWidth));
      const h = Math.max(1, Math.round(fieldHeight));
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);

      if (mode === "typed" && typedText.trim()) {
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d")!;
        ctx.scale(dpr, dpr);
        const fontFamily = "'Brush Script MT', 'Segoe Script', cursive";
        const fontSize = fitTextFontSize(ctx, typedText, w - 8, h - 4, fontFamily);
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
        ctx.font = `${fontSize}px ${fontFamily}`;
        ctx.fillStyle = "#19221f";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(typedText, w / 2, h / 2);
        const imagePng = canvas.toDataURL("image/png").split(",")[1];
        await onSubmit(typedText, "typed", imagePng);
      } else if (mode === "drawn" && drawingData) {
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d")!;
        ctx.scale(dpr, dpr);
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => {
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, w, h);
            const scale = Math.min(w / img.width, h / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
            resolve();
          };
          img.src = `data:image/png;base64,${drawingData}`;
        });
        await onSubmit("Drawn signature", "drawn", canvas.toDataURL("image/png").split(",")[1]);
      } else if (mode === "uploaded" && uploadedData) {
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d")!;
        ctx.scale(dpr, dpr);
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => {
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, w, h);
            const scale = Math.min(w / img.width, h / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
            resolve();
          };
          img.src = `data:image/png;base64,${uploadedData}`;
        });
        await onSubmit("Uploaded signature", "uploaded", canvas.toDataURL("image/png").split(",")[1]);
      }
    } finally {
      setSaving(false);
    }
  }

  const canSubmit =
    (mode === "typed" && typedText.trim()) ||
    (mode === "drawn" && drawingData) ||
    (mode === "uploaded" && uploadedData);

  return (
    <div className="rounded bg-paper p-5 document-shadow">
      <p className="font-display text-2xl mb-3">Signature</p>

      <div className="flex gap-1 mb-4 rounded bg-ink/5 p-1">
        {(["typed", "drawn", "uploaded"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded px-3 py-2 text-sm capitalize transition ${mode === m ? "bg-ink text-paper" : "text-ink/60 hover:text-ink"}`}
          >
            {m === "typed" ? "Type" : m === "drawn" ? "Draw" : "Upload"}
          </button>
        ))}
      </div>

      {mode === "typed" && (
        <div>
          <label className="text-sm uppercase tracking-[0.18em] text-ink/55">Type your name</label>
          <input
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            className="mt-3 w-full rounded border border-ink/15 bg-white px-4 py-3 font-display text-3xl"
            placeholder="Jane Doe"
          />
        </div>
      )}

      {mode === "drawn" && (
        <div>
          <label className="text-sm uppercase tracking-[0.18em] text-ink/55">Draw your signature below</label>
          <canvas
            ref={initCanvas}
            width={Math.max(200, Math.round(fieldWidth * 1.5))}
            height={Math.max(100, Math.round(fieldHeight * 1.5))}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            className="mt-3 w-full rounded border border-ink/15 bg-white cursor-crosshair"
            style={{ touchAction: "none" }}
          />
          <button onClick={clearCanvas} className="mt-2 text-sm text-ink/50 hover:text-ink">
            Clear canvas
          </button>
        </div>
      )}

      {mode === "uploaded" && (
        <div>
          <label className="text-sm uppercase tracking-[0.18em] text-ink/55">Upload a signature image</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          {uploadedData ? (
            <div className="mt-3">
              <div className="flex items-center justify-center rounded border border-ink/15 bg-white p-4">
                <img
                  src={`data:image/png;base64,${uploadedData}`}
                  alt="Uploaded signature"
                  className="max-h-24 object-contain"
                />
              </div>
              <div className="mt-2 flex gap-2">
                <button onClick={openFilePicker} className="text-sm text-ink/50 hover:text-ink underline">
                  Choose different image
                </button>
                <button onClick={() => setUploadedData(null)} className="text-sm text-seal hover:text-seal/80 underline">
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={openFilePicker}
              className="mt-3 w-full flex flex-col items-center justify-center rounded border border-dashed border-ink/20 bg-white p-8 cursor-pointer hover:border-ink/40 hover:bg-ink/5 transition"
            >
              <svg className="w-8 h-8 text-ink/30 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
              </svg>
              <p className="text-sm text-ink/50">Click to select PNG, JPG, or other image</p>
            </button>
          )}
        </div>
      )}

      <button
        disabled={!canSubmit || saving}
        onClick={submit}
        className="mt-4 w-full rounded bg-seal px-5 py-3 text-paper disabled:opacity-50"
      >
        {saving ? "Saving..." : "Apply signature"}
      </button>
    </div>
  );
}
