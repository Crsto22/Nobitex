"use client";

import { useCallback, useMemo, useState } from "react";

import { Modal } from "@/components/Modal/modal";
import { useSystemToast } from "@/components/SystemToast/system-toast";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  buildBarcodeSvgMarkup,
  buildEan13SvgMarkup,
} from "@/lib/barcode-renderer";
import {
  useBarcodeVariants,
  type BarcodeVariant,
} from "@/lib/hooks/use-barcode-variants";
import {
  BarcodeIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
} from "@/lib/icons";
import { cn } from "@/lib/utils";

const pageSize = 24;

type PaperFormat = "a4" | "carta" | "ticket80";

type PaperFormatConfig = {
  label: string;
  pageSize: string;
  columns: number;
  bodyPadding: string;
  gap: string;
  printPadding: string;
  printGap: string;
  labelFontSize: string;
};

const paperFormats: Record<PaperFormat, PaperFormatConfig> = {
  a4: {
    label: "A4 (Generico)",
    pageSize: "A4",
    columns: 3,
    bodyPadding: "12mm",
    gap: "6mm",
    printPadding: "8mm",
    printGap: "4mm",
    labelFontSize: "8px",
  },
  carta: {
    label: "Carta (Generico)",
    pageSize: "letter",
    columns: 3,
    bodyPadding: "12mm",
    gap: "6mm",
    printPadding: "8mm",
    printGap: "4mm",
    labelFontSize: "8px",
  },
  ticket80: {
    label: "Ticket 80mm",
    pageSize: "80mm 297mm",
    columns: 1,
    bodyPadding: "2mm",
    gap: "3mm",
    printPadding: "1mm",
    printGap: "2mm",
    labelFontSize: "7px",
  },
};

const paperFormatOptions = (
  Object.keys(paperFormats) as PaperFormat[]
).map((format) => ({ value: format, label: paperFormats[format].label }));

type PrintEntry = {
  item: BarcodeVariant;
  qty: number;
};

function buildVariantLabel(item: BarcodeVariant) {
  if (item.tipo !== "variantes") {
    return item.productoNombre;
  }

  return `${item.productoNombre} - ${item.colorNombre} / ${item.tallaNombre}`;
}

function buildBarcodeSvg(item: BarcodeVariant) {
  const skuLabel = `SKU: ${item.sku ?? "N/A"}`;

  return (
    buildEan13SvgMarkup(item.codigoBarras, { skuLabel }) ??
    buildBarcodeSvgMarkup(item.codigoBarras)
  );
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildPrintHtml(entries: PrintEntry[], format: PaperFormat) {
  const config = paperFormats[format];
  const cards = entries
    .flatMap(({ item, qty }) => {
      const svg = buildBarcodeSvg(item);

      if (!svg) {
        return [];
      }

      const label = escapeHtml(buildVariantLabel(item));
      const card = `<div class="card"><p class="label">${label}</p>${svg}</div>`;

      return Array.from({ length: qty }, () => card);
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <title>Codigos de Barras</title>
  <style>
    @page{size:${config.pageSize};margin:0}
    *{margin:0;padding:0;box-sizing:border-box}
    body{background:#fff;padding:${config.bodyPadding};font-family:sans-serif}
    .grid{display:grid;grid-template-columns:repeat(${config.columns},1fr);gap:${config.gap}}
    .card{padding:3mm;text-align:center;page-break-inside:avoid}
    .label{font-size:${config.labelFontSize};color:#666;margin-bottom:2mm;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    svg{max-width:100%;height:auto}
    @media print{body{padding:${config.printPadding}}.grid{gap:${config.printGap}}}
  </style>
</head>
<body>
  <div class="grid">${cards}</div>
  <script>window.onload=function(){window.print()}<\/script>
</body>
</html>`;
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function BarcodeListModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { showToast } = useSystemToast();
  const { items, isLoading, error, reload } = useBarcodeVariants(isOpen);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectionMode, setSelectionMode] = useState(false);
  const [paperFormat, setPaperFormat] = useState<PaperFormat>("a4");
  const [selections, setSelections] = useState<
    Record<string, { item: BarcodeVariant; qty: number }>
  >({});

  const filteredItems = useMemo(() => {
    const normalized = normalizeSearch(search);

    if (!normalized) {
      return items;
    }

    return items.filter((item) =>
      normalizeSearch(
        `${item.productoNombre} ${item.colorNombre} ${item.tallaNombre} ${
          item.sku ?? ""
        } ${item.codigoBarras}`,
      ).includes(normalized),
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const totalLabels = useMemo(
    () => Object.values(selections).reduce((sum, entry) => sum + entry.qty, 0),
    [selections],
  );

  const handleClose = () => {
    setSearch("");
    setPage(1);
    setSelectionMode(false);
    setSelections({});
    onClose();
  };

  const toggleSelectionMode = () => {
    setSelectionMode((current) => {
      if (current) {
        setSelections({});
      }

      return !current;
    });
  };

  const toggleSelect = (item: BarcodeVariant) => {
    setSelections((current) => {
      const next = { ...current };

      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = { item, qty: 1 };
      }

      return next;
    });
  };

  const changeQuantity = (id: string, delta: number) => {
    setSelections((current) => {
      const entry = current[id];

      if (!entry) {
        return current;
      }

      return {
        ...current,
        [id]: { ...entry, qty: Math.max(1, entry.qty + delta) },
      };
    });
  };

  const printEntries = useCallback(
    (entries: PrintEntry[]) => {
      if (entries.length === 0) return;

      const printWindow = window.open("", "_blank", "width=900,height=700");

      if (!printWindow) {
        showToast({
          title: "No se pudo abrir la impresion",
          description: "Permite las ventanas emergentes e intenta de nuevo.",
          variant: "error",
        });
        return;
      }

      printWindow.document.write(buildPrintHtml(entries, paperFormat));
      printWindow.document.close();
    },
    [paperFormat, showToast],
  );

  const handlePrintAll = () => {
    printEntries(filteredItems.map((item) => ({ item, qty: 1 })));
  };

  const handlePrintSelected = () => {
    printEntries(
      Object.values(selections).map((entry) => ({
        item: entry.item,
        qty: entry.qty,
      })),
    );
  };

  const description = isLoading
    ? "Cargando productos..."
    : `${filteredItems.length} codigo(s) de barras para imprimir`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Codigos de barras"
      description={description}
      size="2xl"
      variant="drawer"
    >
      <div className="space-y-4">
        <label className="relative block">
          <MagnifyingGlassIcon
            size={16}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[var(--color-placeholder)]"
          />
          <input
            type="text"
            placeholder="Buscar por nombre, SKU o codigo de barras..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] pr-4 pl-11 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handlePrintAll}
            disabled={isLoading || filteredItems.length === 0 || selectionMode}
            className="h-10 gap-2 rounded-[12px] bg-[var(--color-primary)] px-4 text-sm font-circular-bold text-white hover:opacity-90"
          >
            <PrinterIcon size={16} weight="bold" />
            Imprimir todos
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={toggleSelectionMode}
            disabled={isLoading || filteredItems.length === 0}
            className={cn(
              "h-10 gap-2 rounded-[12px] border px-4 text-sm font-circular-bold",
              selectionMode
                ? "border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/15"
                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)] hover:bg-[var(--color-button-hover)]",
            )}
          >
            <CheckIcon size={16} weight="bold" />
            Seleccionar cantidades
          </Button>

          {selectionMode && totalLabels > 0 ? (
            <Button
              type="button"
              onClick={handlePrintSelected}
              className="h-10 gap-2 rounded-[12px] bg-[var(--color-primary)] px-4 text-sm font-circular-bold text-white hover:opacity-90"
            >
              <PrinterIcon size={16} weight="bold" />
              Imprimir {totalLabels} etiqueta{totalLabels === 1 ? "" : "s"}
            </Button>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-circular-bold text-[var(--color-muted-foreground)]">
              Formato:
            </span>
            <Select
              options={paperFormatOptions}
              value={paperFormat}
              onChange={(value) => setPaperFormat(value as PaperFormat)}
              ariaLabel="Formato de impresion"
              className="w-[170px]"
              buttonClassName="h-9 rounded-xl text-xs"
              optionClassName="text-xs"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-40 animate-pulse rounded-xl bg-[var(--color-input-bg)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-10 text-center">
            <p className="text-sm font-circular-regular text-[#ef4444]">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void reload()}
              className="h-9 rounded-[10px] border-[var(--color-border)] px-4 text-sm"
            >
              Reintentar
            </Button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] py-12 text-center">
            <BarcodeIcon
              size={30}
              className="text-[var(--color-muted-foreground)]"
            />
            <p className="text-sm font-circular-regular text-[var(--color-muted-foreground)]">
              No se encontraron productos con codigo de barras
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => {
              const selected = Boolean(selections[item.id]);
              const quantity = selections[item.id]?.qty ?? 1;
              const svgMarkup = buildBarcodeSvg(item);

              return (
                <div
                  key={item.id}
                  onClick={selectionMode ? () => toggleSelect(item) : undefined}
                  className={cn(
                    "relative min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-sm transition",
                    selectionMode && "cursor-pointer",
                    selectionMode &&
                      selected &&
                      "ring-2 ring-[var(--color-primary)]",
                  )}
                >
                  {selectionMode && selected ? (
                    <span className="absolute top-2 right-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-primary)] text-white">
                      <CheckIcon size={12} weight="bold" />
                    </span>
                  ) : null}

                  <div className="border-b border-[var(--color-border)] px-3 py-1.5">
                    <p className="truncate text-center text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      {buildVariantLabel(item)}
                    </p>
                  </div>

                  <div className="bg-white p-3">
                    {svgMarkup ? (
                      <div
                        className="[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
                        dangerouslySetInnerHTML={{ __html: svgMarkup }}
                      />
                    ) : (
                      <div className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
                        No se pudo generar el codigo de barras
                      </div>
                    )}
                  </div>

                  {selectionMode && selected ? (
                    <div
                      className="flex items-center justify-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-input-bg)] px-3 py-2"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, -1)}
                        disabled={quantity <= 1}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)] disabled:opacity-40"
                        aria-label="Quitar una etiqueta"
                      >
                        <MinusIcon size={12} weight="bold" />
                      </button>
                      <span className="min-w-[24px] text-center text-sm font-circular-bold text-[var(--color-text)]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)]"
                        aria-label="Agregar una etiqueta"
                      >
                        <PlusIcon size={12} weight="bold" />
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {!isLoading && !error && totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="flex h-8 items-center justify-center rounded-[8px] bg-[var(--color-input-bg)] px-3 text-xs font-circular-regular text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="flex h-8 items-center justify-center rounded-[8px] bg-[var(--color-input-bg)] px-3 text-xs font-circular-regular text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
