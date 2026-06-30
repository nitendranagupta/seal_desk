import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";
import "react-pdf/dist/esm/Page/TextLayer.css";
import type { SignatureField } from "../../types/signature";

pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

function FieldOverlay({
  field,
  fieldIndex,
  isSelected,
  color,
  previewImageBase64,
  onSelect,
  onDeleteField,
  onResize,
  onLabelChange,
}: {
  field: SignatureField;
  fieldIndex: number;
  isSelected: boolean;
  color?: string;
  previewImageBase64?: string | null;
  onSelect: (id: string) => void;
  onDeleteField?: (fieldId: string) => void;
  onResize?: (fieldId: string, x: number, y: number, w: number, h: number) => void;
  onLabelChange?: (fieldId: string, label: string) => void;
}) {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startFieldX: number;
    startFieldY: number;
    startW: number;
    startH: number;
    mode: string;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [labelText, setLabelText] = useState(field.label);

  const fontSize = Math.max(10, Math.min(24, Math.round(field.height * 0.35)));
  const borderColor = color || "#8f2d36";
  const bgColor = color ? `${color}18` : "rgba(143,45,54,0.1)";

  function handleMouseDown(e: React.MouseEvent, mode: string) {
    e.stopPropagation();
    e.preventDefault();
    onSelect(field.id);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startFieldX: field.x,
      startFieldY: field.y,
      startW: field.width,
      startH: field.height,
      mode,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragRef.current || !onResize) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      const m = dragRef.current.mode;
      let newX = dragRef.current.startFieldX;
      let newY = dragRef.current.startFieldY;
      let newW = dragRef.current.startW;
      let newH = dragRef.current.startH;

      if (m === "se") { newW = Math.max(60, dragRef.current.startW + dx); newH = Math.max(30, dragRef.current.startH + dy); }
      else if (m === "sw") { newX = dragRef.current.startFieldX + dx; newW = Math.max(60, dragRef.current.startW - dx); newH = Math.max(30, dragRef.current.startH + dy); }
      else if (m === "ne") { newW = Math.max(60, dragRef.current.startW + dx); newY = dragRef.current.startFieldY + dy; newH = Math.max(30, dragRef.current.startH - dy); }
      else if (m === "nw") { newX = dragRef.current.startFieldX + dx; newY = dragRef.current.startFieldY + dy; newW = Math.max(60, dragRef.current.startW - dx); newH = Math.max(30, dragRef.current.startH - dy); }
      else if (m === "move") { newX = dragRef.current.startFieldX + dx; newY = dragRef.current.startFieldY + dy; }

      onResize(field.id, Math.round(newX), Math.round(newY), Math.round(newW), Math.round(newH));
    }

    function onMouseUp() {
      dragRef.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  function handleDoubleClick(e: React.MouseEvent) {
    e.stopPropagation();
    setEditing(true);
    setLabelText(field.label);
  }

  function commitLabel() {
    setEditing(false);
    const trimmed = labelText.trim() || "Sign here";
    if (trimmed !== field.label && onLabelChange) {
      onLabelChange(field.id, trimmed);
    }
  }

  const isSigned = !!field.signature && field.signature.id !== "pending";
  const isRejected = field.is_rejected;
  const showPreview = !!previewImageBase64 && isSelected && !isSigned && !isRejected;

  return (
    <div
      className="absolute group"
      style={{ left: field.x, top: field.y, width: field.width, height: field.height }}
    >
      <div
        className={`relative w-full h-full rounded grid place-items-center font-display select-none overflow-hidden ${isSelected && !isSigned && !isRejected ? "shadow-md" : ""} ${isSigned || isRejected ? "cursor-default" : "cursor-move"}`}
        style={{
          fontSize: `${fontSize}px`,
          color: isSigned ? "#19221f" : isRejected ? "#8f2d36" : borderColor,
          backgroundColor: isSigned ? "transparent" : isRejected ? "rgba(143,45,54,0.08)" : bgColor,
          borderWidth: isSigned ? "0px" : isRejected ? "2px" : isSelected ? "2px" : "1px",
          borderStyle: isSigned ? "none" : "solid",
          borderColor: isRejected ? "#8f2d36" : borderColor,
        }}
        onMouseDown={isSigned || isRejected ? undefined : (e) => handleMouseDown(e, "move")}
        onDoubleClick={isSigned || isRejected ? undefined : handleDoubleClick}
      >
        {isRejected ? (
          <div className="text-center px-2">
            <p className="text-xs font-bold uppercase tracking-wider text-seal">Rejected</p>
          </div>
        ) : showPreview ? (
          <div className="w-full h-full grid place-items-center overflow-hidden">
            <img
              src={`data:image/png;base64,${previewImageBase64}`}
              alt="Signature preview"
              width={field.width}
              height={field.height}
              className="pointer-events-none"
              style={{ width: "100%", height: "100%" }}
            />
          </div>
        ) : field.signature ? (
          <div className="w-full h-full grid place-items-center overflow-hidden">
            {!isSigned && (
              <div className="absolute top-0 left-0 w-5 h-5 text-white text-xs font-bold grid place-items-center rounded-br z-10" style={{ backgroundColor: borderColor }}>
                {fieldIndex}
              </div>
            )}
            {field.signature.image_data ? (
              <img
                src={`data:image/png;base64,${field.signature.image_data}`}
                alt="Signature"
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <span
                className="font-['Brush_Script_MT','Segoe_Script','cursive'] leading-tight"
                style={{ fontSize: `${Math.round(field.height * 0.9)}px`, color: "#19221f" }}
              >
                {field.signature.signature_text}
              </span>
            )}
          </div>
        ) : editing ? (
          <input
            autoFocus
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => { if (e.key === "Enter") commitLabel(); if (e.key === "Escape") { setEditing(false); setLabelText(field.label); } }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full text-center bg-transparent border-b outline-none font-display"
            style={{ fontSize: `${fontSize}px`, color: borderColor, borderColor }}
          />
        ) : (
          <span style={{ fontSize: `${fontSize}px` }}>{field.label}</span>
        )}

        {/* Field number badge for unsigned/rejected fields */}
        {!field.signature && !isRejected && (
          <div className="absolute top-0 left-0 w-5 h-5 text-white text-xs font-bold grid place-items-center rounded-br z-10" style={{ backgroundColor: borderColor }}>
            {fieldIndex}
          </div>
        )}

        {onDeleteField && !isSigned && !isRejected && (
          <button
            onClick={(e) => { e.stopPropagation(); onDeleteField(field.id); }}
            className="absolute -top-2 -right-2 hidden group-hover:flex h-5 w-5 items-center justify-center rounded-full bg-seal text-white text-xs font-bold hover:bg-seal/80"
            title="Remove field"
          >
            x
          </button>
        )}
      </div>
      {onResize && !isSigned && !isRejected && (
        <>
          <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-sm cursor-se-resize opacity-0 group-hover:opacity-100" style={{ backgroundColor: borderColor }} onMouseDown={(e) => handleMouseDown(e, "se")} />
          <div className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-sm cursor-ne-resize opacity-0 group-hover:opacity-100" style={{ backgroundColor: borderColor }} onMouseDown={(e) => handleMouseDown(e, "ne")} />
          <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-sm cursor-sw-resize opacity-0 group-hover:opacity-100" style={{ backgroundColor: borderColor }} onMouseDown={(e) => handleMouseDown(e, "sw")} />
          <div className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-sm cursor-nw-resize opacity-0 group-hover:opacity-100" style={{ backgroundColor: borderColor }} onMouseDown={(e) => handleMouseDown(e, "nw")} />
        </>
      )}
    </div>
  );
}

function PageWithFields({
  pageNumber,
  width,
  fields,
  fieldColors,
  fieldIndexMap,
  selectedFieldId,
  previewImageBase64,
  onSelectField,
  onAddField,
  onDeleteField,
  onResize,
  onLabelChange,
}: {
  pageNumber: number;
  width: number;
  fields: SignatureField[];
  fieldColors: Record<string, string>;
  fieldIndexMap: Record<string, number>;
  selectedFieldId: string | null;
  previewImageBase64?: string | null;
  onSelectField: (id: string | null) => void;
  onAddField?: (pageNumber: number) => void;
  onDeleteField?: (fieldId: string) => void;
  onResize?: (fieldId: string, x: number, y: number, w: number, h: number) => void;
  onLabelChange?: (fieldId: string, label: string) => void;
}) {
  return (
    <div className="mb-4">
      <div className="relative inline-block">
        <Page
          pageNumber={pageNumber}
          width={width}
          renderTextLayer={false}
          renderAnnotationLayer={false}
        />
        {fields.map((field) => (
          <FieldOverlay
            key={field.id}
            field={field}
            fieldIndex={fieldIndexMap[field.id] ?? 0}
            isSelected={selectedFieldId === field.id}
            color={field.signer_id ? fieldColors[field.signer_id] : undefined}
            previewImageBase64={selectedFieldId === field.id ? previewImageBase64 : undefined}
            onSelect={onSelectField}
            onDeleteField={onDeleteField}
            onResize={onResize}
            onLabelChange={onLabelChange}
          />
        ))}
      </div>
      {onAddField && (
        <div className="flex justify-center mt-1">
          <button
            onClick={() => onAddField(pageNumber)}
            className="text-xs text-ink/40 hover:text-ink border border-ink/15 rounded px-3 py-1 hover:bg-ink/5 transition"
          >
            + Add field on page {pageNumber}
          </button>
        </div>
      )}
    </div>
  );
}

export function PDFViewer({
  fileUrl,
  fields,
  fieldColors = {},
  selectedFieldId,
  previewImageBase64,
  onSelectField,
  onAddField,
  onDeleteField,
  onResize,
  onLabelChange,
}: {
  fileUrl: string | ArrayBuffer;
  fields: SignatureField[];
  fieldColors?: Record<string, string>;
  selectedFieldId?: string | null;
  previewImageBase64?: string | null;
  onSelectField?: (id: string | null) => void;
  onAddField?: (pageNumber: number, x: number, y: number) => void;
  onDeleteField?: (fieldId: string) => void;
  onResize?: (fieldId: string, x: number, y: number, w: number, h: number) => void;
  onLabelChange?: (fieldId: string, label: string) => void;
}) {
  const [numPages, setNumPages] = useState(0);
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const effectiveSelected = selectedFieldId !== undefined ? selectedFieldId : internalSelected;
  const effectiveSelect = onSelectField || setInternalSelected;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.key === "Delete" || e.key === "Backspace") && effectiveSelected && onDeleteField) {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
        e.preventDefault();
        onDeleteField(effectiveSelected);
        effectiveSelect(null);
      }
      if (e.key === "Escape") {
        effectiveSelect(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [effectiveSelected, onDeleteField, effectiveSelect]);

  function handleAddField(pageNumber: number) {
    if (onAddField) {
      onAddField(pageNumber, 100, 200);
    }
  }

  const fieldIndexMap: Record<string, number> = {};
  fields.forEach((f, i) => { fieldIndexMap[f.id] = i + 1; });

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <div
        className="rounded bg-white document-shadow overflow-y-auto"
        style={{ maxHeight: "80vh" }}
        onClick={(e) => { if (e.target === e.currentTarget) effectiveSelect(null); }}
      >
        <Document
          file={fileUrl}
          onLoadSuccess={({ numPages: n }: { numPages: number }) => setNumPages(n)}
          loading={<div className="flex items-center justify-center p-10"><p className="text-ink/50">Loading PDF...</p></div>}
          error={<div className="flex flex-col items-center justify-center p-10 gap-2"><p className="text-seal font-medium">Failed to load PDF</p></div>}
        >
          {Array.from({ length: numPages }, (_, i) => (
            <PageWithFields
              key={i + 1}
              pageNumber={i + 1}
              width={660}
              fields={fields.filter((f) => f.page === i + 1)}
              fieldColors={fieldColors}
              fieldIndexMap={fieldIndexMap}
              selectedFieldId={effectiveSelected}
              previewImageBase64={previewImageBase64}
              onSelectField={effectiveSelect}
              onAddField={onAddField ? handleAddField : undefined}
              onDeleteField={onDeleteField}
              onResize={onResize}
              onLabelChange={onLabelChange}
            />
          ))}
        </Document>
      </div>
      {numPages > 0 && (
        <p className="mt-2 text-center text-xs text-ink/40">{numPages} page{numPages !== 1 ? "s" : ""} — fields are color-coded by signer. Click a field to assign it.</p>
      )}
    </div>
  );
}
