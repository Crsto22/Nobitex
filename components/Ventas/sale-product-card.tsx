"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { PackageIcon } from "@/lib/icons";

import type { SaleProduct, SaleProductVariant } from "@/lib/api/sales";
import { cn } from "@/lib/utils";

const placeholderImage = "/Logo/Nuvex.png";

type SaleProductCardProps = {
  product: SaleProduct;
  cartQuantities: Record<string, number>;
  onAdd: (variant: SaleProductVariant) => void;
};

export function hasAvailableSaleProductStock(
  product: SaleProduct,
  cartQuantities: Record<string, number>,
) {
  if (product.controlaStock === false) return true;

  return product.variantes.some(
    (variant) =>
      (variant.stockSucursal ?? variant.stockTotal) -
        (cartQuantities[variant.varianteId] ?? 0) >
      0,
  );
}

function imageUrl(variant?: SaleProductVariant) {
  return (
    variant?.imagen?.urlThumbnail ??
    variant?.imagen?.urlWebp ??
    variant?.imagen?.urlOriginal ??
    null
  );
}

export function SaleProductCard({
  product,
  cartQuantities,
  onAdd,
}: SaleProductCardProps) {
  const controlsStock = product.controlaStock !== false;
  const colors = useMemo(
    () =>
      Array.from(
        Map.groupBy(product.variantes, (variant) => variant.color.id),
        ([id, variants]) => ({
          id,
          color: variants[0].color,
          variants,
          stock: variants.reduce(
            (total, variant) =>
              total +
              Math.max(
                0,
                (variant.stockSucursal ?? variant.stockTotal) -
                  (cartQuantities[variant.varianteId] ?? 0),
              ),
            0,
          ),
        }),
      ),
    [cartQuantities, product.variantes],
  );
  const firstColor =
    colors.find((color) => (controlsStock ? color.stock > 0 : true)) ??
    colors[0];
  const [colorId, setColorId] = useState(firstColor?.id ?? "");
  const selectedColor =
    colors.find((color) => color.id === colorId) ?? firstColor;
  const firstAvailableVariant =
    selectedColor?.variants.find(
      (variant) =>
        !controlsStock ||
        (variant.stockSucursal ?? variant.stockTotal) -
          (cartQuantities[variant.varianteId] ?? 0) >
          0,
    ) ?? selectedColor?.variants[0];
  const [selectedByColor, setSelectedByColor] = useState<
    Record<string, string>
  >({});
  const selectedVariant =
    selectedColor?.variants.find(
      (variant) =>
        variant.varianteId === selectedByColor[selectedColor.id] &&
        (!controlsStock ||
          (variant.stockSucursal ?? variant.stockTotal) -
            (cartQuantities[variant.varianteId] ?? 0) >
            0),
    ) ?? firstAvailableVariant;
  const stock = selectedVariant
    ? Math.max(
        0,
        (selectedVariant.stockSucursal ?? selectedVariant.stockTotal) -
          (cartQuantities[selectedVariant.varianteId] ?? 0),
      )
    : 0;
  const image = imageUrl(selectedVariant) ?? imageUrl(product.variantes[0]);
  const isNormal = product.tipo === "normal";
  const productStock = colors.reduce((total, color) => total + color.stock, 0);
  const isSoldOut = controlsStock && productStock <= 0;

  if (!hasAvailableSaleProductStock(product, cartQuantities)) return null;

  const addSelected = () => {
    if (selectedVariant && (!controlsStock || stock > 0)) onAdd(selectedVariant);
  };

  return (
    <article
      role="button"
      tabIndex={isSoldOut ? -1 : 0}
      onClick={addSelected}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          addSelected();
        }
      }}
      className={cn(
        "group relative flex min-h-[220px] cursor-pointer flex-col overflow-hidden rounded-[12px] bg-[var(--color-card)] text-left shadow-[0_2px_10px_rgba(21,25,34,0.12)] transition-colors duration-200 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30 dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)]",
        isSoldOut && "cursor-not-allowed opacity-60",
      )}
    >
      {isSoldOut ? (
        <span className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-lg bg-[#ef4444] px-3 py-1 text-xs font-circular-bold text-white">
          Agotado
        </span>
      ) : null}

      <div className="relative flex aspect-[3/4] max-h-[170px] w-full items-center justify-center overflow-hidden bg-[var(--color-input-bg)]">
        {image ? (
          <Image
            src={image}
            alt={product.nombre}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
            unoptimized
            className="object-cover object-[center_35%]"
          />
        ) : (
          <Image
            src={placeholderImage}
            width={96}
            height={96}
            alt="Producto sin imagen"
            className="h-20 w-20 object-contain grayscale opacity-35"
          />
        )}
        {!isNormal && selectedVariant ? (
          <span
            className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[10px] font-circular-bold text-white"
            style={{ backgroundColor: selectedVariant.color.hex }}
          >
            {selectedVariant.talla.nombre}
          </span>
        ) : null}
        <span
          className={cn(
            "font-onest-extrabold absolute right-2 top-2 z-10 flex h-6 items-center gap-1 rounded-full px-2 text-xs text-white shadow-sm",
            !controlsStock
              ? "bg-[var(--color-sidebar-active)] text-[10px]"
              : stock >= 3
                ? "bg-[var(--color-sidebar-active)]"
                : "bg-[#ef4444]",
          )}
        >
          <PackageIcon size={12} weight="bold" />
          {controlsStock ? stock : "Sin control de stock"}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="line-clamp-2 text-sm font-circular-regular text-[var(--color-muted-foreground)]">
          {product.nombre}
        </p>
        <p className="mt-1 truncate text-sm font-circular-black text-[var(--color-text)]">
          S/{Number(selectedVariant?.precioVenta ?? 0).toFixed(2)}
        </p>
        {isNormal ? (
          <p className="truncate text-[10px] text-[var(--color-muted-foreground)]">
            {selectedVariant?.sku ??
              selectedVariant?.codigoBarras ??
              "Sin codigo"}
          </p>
        ) : null}
        {!isNormal && selectedVariant ? (
          <p className="mt-1 flex items-center gap-1.5 truncate text-[10px] font-circular-regular uppercase text-[var(--color-muted-foreground)]">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectedVariant.color.hex }}
            />
            {selectedVariant.color.nombre}
          </p>
        ) : null}

        {!isNormal ? (
          <div className="relative z-10 mt-2 flex flex-col items-start gap-1.5">
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {colors.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setColorId(item.id);
                  }}
                  className={cn(
                    "h-5 w-5 cursor-pointer rounded-full border border-white shadow-sm ring-2 ring-offset-1 ring-offset-[var(--color-card)] transition-transform hover:scale-110",
                    selectedColor?.id === item.id
                      ? "scale-110"
                      : "ring-transparent",
                    item.stock <= 0 && controlsStock && "opacity-40",
                  )}
                  style={
                    {
                      backgroundColor: item.color.hex,
                      "--tw-ring-color":
                        selectedColor?.id === item.id
                          ? "var(--color-text)"
                          : "transparent",
                    } as React.CSSProperties
                  }
                  title={
                    controlsStock
                      ? `${item.color.nombre} · Stock ${item.stock}`
                      : `${item.color.nombre} · Sin control de stock`
                  }
                  aria-label={`Seleccionar color ${item.color.nombre}`}
                />
              ))}
            </div>
            <div className="flex min-w-0 flex-wrap gap-1">
              {selectedColor?.variants.map((variant) => {
                const remaining = Math.max(
                  0,
                  (variant.stockSucursal ?? variant.stockTotal) -
                    (cartQuantities[variant.varianteId] ?? 0),
                );
                const isOutOfStock = controlsStock && remaining <= 0;
                const selected =
                  variant.varianteId === selectedVariant?.varianteId;

                return (
                  <button
                    key={variant.varianteId}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedByColor((current) => ({
                        ...current,
                        [selectedColor.id]: variant.varianteId,
                      }));
                    }}
                    className={cn(
                      "flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full bg-[var(--color-input-bg)] px-2 text-xs font-circular-bold text-[var(--color-text)] transition-colors",
                      selected && "bg-[var(--color-primary)] text-white",
                      isOutOfStock &&
                        "cursor-not-allowed bg-[#ef4444]/10 text-[#ef4444] opacity-50",
                    )}
                    title={
                      controlsStock
                        ? `${variant.talla.nombre} · Stock ${remaining}`
                        : `${variant.talla.nombre} · Sin control de stock`
                    }
                  >
                    {variant.talla.nombre}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}
