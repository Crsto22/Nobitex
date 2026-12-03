"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { productsApi, type ProductResponse } from "@/lib/api/products";

export type BarcodeVariant = {
  id: string;
  sku: string | null;
  codigoBarras: string;
  productoNombre: string;
  colorNombre: string;
  tallaNombre: string;
  tipo: ProductResponse["tipo"];
};

const productsPageSize = 100;

function flattenBarcodeVariants(products: ProductResponse[]): BarcodeVariant[] {
  return products.flatMap((product) =>
    product.variantes
      .filter((variant) => Boolean(variant.codigoBarras?.trim()))
      .map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        codigoBarras: variant.codigoBarras as string,
        productoNombre: product.nombre,
        colorNombre: variant.color.nombre,
        tallaNombre: variant.talla.nombre,
        tipo: product.tipo,
      })),
  );
}

export function useBarcodeVariants(enabled: boolean) {
  const [items, setItems] = useState<BarcodeVariant[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const firstPage = await productsApi.findAll(
        { page: 1, limit: productsPageSize },
        { signal: controller.signal },
      );

      const remainingPages = Array.from(
        { length: Math.max(0, firstPage.meta.totalPages - 1) },
        (_, index) => index + 2,
      );

      const remainingResponses = await Promise.all(
        remainingPages.map((page) =>
          productsApi.findAll(
            { page, limit: productsPageSize },
            { signal: controller.signal },
          ),
        ),
      );

      if (controller.signal.aborted) {
        return;
      }

      setItems(
        flattenBarcodeVariants([
          ...firstPage.data,
          ...remainingResponses.flatMap((response) => response.data),
        ]),
      );
    } catch (loadError) {
      if (controller.signal.aborted) {
        return;
      }

      setItems([]);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudieron cargar los codigos de barras.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      abortRef.current?.abort();
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [enabled, load]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return { items, isLoading, error, reload: load };
}
