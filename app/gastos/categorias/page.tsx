"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CaretDownIcon,
  CheckCircleIcon,
  CurrencyCircleDollarIcon,
  DotsThreeVerticalIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
  WalletIcon,
  XCircleIcon,
} from "@/lib/icons";

import { DashboardShell } from "@/components/DashboardShell/dashboard-shell";
import { EmptyIllustration } from "@/components/ui/empty-illustration";
import { ConfirmDialog } from "@/components/Modal/confirm-dialog";
import { Modal } from "@/components/Modal/modal";
import { useSystemToast } from "@/components/SystemToast/system-toast";
import { Button } from "@/components/ui/button";
import {
  expenseCategoriesApi,
  type ExpenseCategory,
} from "@/lib/api/expense-categories";
import { defaultPageSize } from "@/lib/pagination";
import { cn } from "@/lib/utils";

const statusConfig = {
  active: { label: "Activa", bg: "bg-[#10b981]", text: "text-white" },
  inactive: { label: "Inactiva", bg: "bg-[#ef4444]", text: "text-white" },
};

const colorOptions = [
  "#101d69",
  "#fd741a",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ef4444",
  "#f59e0b",
  "#14b8a6",
  "#ec4899",
  "#6b7280",
  "#a16207",
];

const defaultForm = {
  nombre: "",
  descripcion: "",
  color: colorOptions[0],
  presupuestoMensual: "",
  activo: true,
};

const pageSize = defaultPageSize;
type ExpenseCategoryForm = typeof defaultForm;
type StatusFilter = "todos" | "active" | "inactive";

const statusOptions: { label: string; value: StatusFilter }[] = [
  { label: "Todos", value: "todos" },
  { label: "Activas", value: "active" },
  { label: "Inactivas", value: "inactive" },
];

export default function GastosCategoriasPage() {
  const { showToast } = useSystemToast();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: pageSize,
    total: 0,
    totalPages: 1,
    activeTotal: 0,
    inactiveTotal: 0,
    totalGastadoMes: "0",
    totalGastosMes: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>("todos");
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modal, setModal] = useState<{
    isOpen: boolean;
    editing: ExpenseCategory | null;
    form: ExpenseCategoryForm;
    error: string;
    delete: ExpenseCategory | null;
  }>({
    isOpen: false,
    editing: null,
    form: defaultForm,
    error: "",
    delete: null,
  });

  useEffect(() => {
    let isMounted = true;
    const timeoutId = window.setTimeout(() => {
      setIsLoading(true);

      expenseCategoriesApi
        .findAll({
          page: currentPage,
          limit: pageSize,
          search: searchTerm,
          status: selectedStatus === "todos" ? undefined : selectedStatus,
        })
        .then((response) => {
          if (isMounted) {
            setCategories(response.data);
            setMeta(response.meta);
          }
        })
        .catch((error) => {
          const message =
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las categorías de gastos.";

          if (isMounted) {
            showToast({
              title: "Error al cargar categorías",
              description: message,
              variant: "error",
            });
          }
        })
        .finally(() => {
          if (isMounted) {
            setIsLoading(false);
          }
        });
    }, 250);

    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
    };
  }, [currentPage, searchTerm, selectedStatus, showToast]);

  const refreshCategories = async (targetPage = currentPage) => {
    const response = await expenseCategoriesApi.findAll({
      page: targetPage,
      limit: pageSize,
      search: searchTerm,
      status: selectedStatus === "todos" ? undefined : selectedStatus,
    });

    setCategories(response.data);
    setMeta(response.meta);
  };

  const activeCount = meta.activeTotal;
  const inactiveCount = meta.inactiveTotal;
  const totalCount = meta.activeTotal + meta.inactiveTotal;

  const openCreateModal = () => {
    setModal({
      isOpen: true,
      editing: null,
      form: defaultForm,
      error: "",
      delete: null,
    });
  };

  const openEditModal = (category: ExpenseCategory) => {
    setModal({
      isOpen: true,
      editing: category,
      form: {
        nombre: category.nombre,
        descripcion: category.descripcion ?? "",
        color: category.color || colorOptions[0],
        presupuestoMensual: category.presupuestoMensual ?? "",
        activo: category.activo,
      },
      error: "",
      delete: null,
    });
    setOpenMenuId(null);
  };

  const closeModal = () => {
    if (isSubmitting) {
      return;
    }

    setModal({
      isOpen: false,
      editing: null,
      form: defaultForm,
      error: "",
      delete: null,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModal((prev) => ({ ...prev, error: "" }));

    const nombre = modal.form.nombre.trim();
    const descripcion = modal.form.descripcion.trim();
    const presupuestoRaw = modal.form.presupuestoMensual.trim();
    const presupuestoMensual = presupuestoRaw ? Number(presupuestoRaw) : null;

    if (!nombre) {
      setModal((prev) => ({
        ...prev,
        error: "Ingresa el nombre de la categoría.",
      }));
      return;
    }

    if (
      presupuestoMensual !== null &&
      (!Number.isFinite(presupuestoMensual) || presupuestoMensual < 0)
    ) {
      setModal((prev) => ({
        ...prev,
        error: "Ingresa un presupuesto válido.",
      }));
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        nombre,
        descripcion: descripcion || null,
        color: modal.form.color,
        presupuestoMensual,
        activo: modal.form.activo,
      };
      const savedCategory = modal.editing
        ? await expenseCategoriesApi.update(modal.editing.id, payload)
        : await expenseCategoriesApi.create(payload);
      const targetPage = modal.editing ? currentPage : 1;

      setCurrentPage(targetPage);
      await refreshCategories(targetPage);
      showToast({
        title: modal.editing ? "Categoría actualizada" : "Categoría creada",
        description: `${savedCategory.nombre} quedó guardada correctamente.`,
        variant: "success",
      });
      closeModal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo guardar la categoría.";
      setModal((prev) => ({ ...prev, error: message }));
      showToast({
        title: "No se pudo guardar",
        description: message,
        variant: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleActive = async (category: ExpenseCategory) => {
    setOpenMenuId(null);

    try {
      const updatedCategory = await expenseCategoriesApi.update(category.id, {
        activo: !category.activo,
      });
      await refreshCategories();
      showToast({
        title: updatedCategory.activo
          ? "Categoría activada"
          : "Categoría inactivada",
        description: updatedCategory.nombre,
        variant: "success",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el estado.";
      showToast({
        title: "No se pudo actualizar",
        description: message,
        variant: "error",
      });
    }
  };

  const removeCategory = (category: ExpenseCategory) => {
    setOpenMenuId(null);
    setModal((prev) => ({ ...prev, delete: category }));
  };

  const confirmDelete = async () => {
    if (!modal.delete) return;

    try {
      await expenseCategoriesApi.remove(modal.delete.id);
      const targetPage =
        categories.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      setCurrentPage(targetPage);
      await refreshCategories(targetPage);
      showToast({
        title: "Categoría eliminada",
        description: "Se eliminó de manera lógica. Puedes recrearla luego.",
        variant: "success",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la categoría.";
      showToast({
        title: "No se pudo eliminar",
        description: message,
        variant: "error",
      });
    } finally {
      setModal((prev) => ({ ...prev, delete: null }));
    }
  };

  return (
    <DashboardShell headerTitle="Categorías de Gastos">
      <div className="content-scrollbar flex h-[calc(100dvh-4rem)] min-h-0 flex-col gap-3 overflow-y-auto bg-[var(--color-background)] p-3 transition-colors duration-200 sm:gap-4 sm:p-4 lg:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <MetricCard
            icon={<WalletIcon size={22} weight="fill" />}
            label="Total categorías"
            value={totalCount}
            tone="primary"
          />
          <MetricCard
            icon={<CheckCircleIcon size={22} weight="fill" />}
            label="Activas"
            value={activeCount}
            tone="success"
          />
          <MetricCard
            icon={<XCircleIcon size={22} weight="fill" />}
            label="Inactivas"
            value={inactiveCount}
            tone="danger"
          />
          <MetricCard
            icon={<CurrencyCircleDollarIcon size={22} weight="fill" />}
            label="Este mes"
            value={formatMoney(meta.totalGastadoMes)}
            hint={`${meta.totalGastosMes} gastos`}
            tone="info"
          />
        </div>

        <div className="sticky -top-4 z-30 -mx-4 flex flex-col gap-3 bg-white px-4 py-2 sm:flex-row sm:items-center lg:-mx-6 lg:px-6 dark:bg-[var(--color-background)]">
          <label className="relative flex-1">
            <MagnifyingGlassIcon
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-placeholder)]"
            />
            <input
              type="text"
              placeholder="Buscar por nombre o descripción..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] pl-11 pr-4 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
            />
          </label>

          <div className="relative w-full sm:w-[180px]">
            <button
              type="button"
              onClick={() => setIsStatusOpen(!isStatusOpen)}
              className="flex h-11 w-full items-center justify-between rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm font-circular-regular text-[var(--color-text)] transition-colors hover:bg-[var(--color-button-hover)]"
            >
              <span className="truncate">
                {selectedStatus === "todos"
                  ? "Todas"
                  : statusConfig[selectedStatus as keyof typeof statusConfig]
                      ?.label}
              </span>
              <CaretDownIcon
                size={16}
                className="shrink-0 text-[var(--color-muted-foreground)]"
              />
            </button>
            {isStatusOpen && (
              <div className="absolute right-0 top-full z-20 mt-2 w-full rounded-xl bg-[var(--color-card)] p-1 shadow-lg ring-1 ring-[var(--color-border)]">
                {statusOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(option.value);
                      setCurrentPage(1);
                      setIsStatusOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center rounded-lg px-3 py-2.5 text-left text-sm font-circular-regular transition-colors",
                      selectedStatus === option.value
                        ? "bg-[var(--color-primary)] text-white"
                        : "text-[var(--color-text)] hover:bg-[var(--color-button-hover)]",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white shadow-[0_6px_18px_rgba(17,37,58,0.16)] transition-colors hover:opacity-90 sm:w-auto"
          >
            <PlusIcon size={18} weight="bold" />
            Nueva categoría
          </button>
        </div>

        {isLoading ? (
          <div className="grid gap-3 pb-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-[14px] bg-[var(--color-card)] shadow-[0_2px_10px_rgba(21,25,34,0.08)]"
              />
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="grid gap-3 pb-2">
            {categories.map((category) => {
              const status = category.activo
                ? statusConfig.active
                : statusConfig.inactive;

              return (
                <div
                  key={category.id}
                  className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-[14px] bg-[var(--color-card)] p-3 shadow-[0_2px_10px_rgba(21,25,34,0.12)] transition-colors hover:shadow-[0_4px_16px_rgba(21,25,34,0.16)] sm:p-4 md:grid-cols-[minmax(180px,1.2fr)_minmax(150px,1fr)_minmax(110px,0.7fr)_minmax(100px,0.6fr)_minmax(80px,0.5fr)_minmax(90px,0.6fr)_40px] md:items-center md:gap-5 md:gap-y-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: category.color }}
                    >
                      <TagIcon size={22} weight="fill" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-[var(--color-text)]">
                        {category.nombre}
                      </p>
                      <p className="text-xs text-[var(--color-muted-foreground)] font-circular-regular">
                        GAS-{category.id.padStart(3, "0")}
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Descripción
                    </p>
                    <p className="truncate text-sm font-circular-bold text-[var(--color-text)]">
                      {category.descripcion || "Sin descripción"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Presupuesto/mes
                    </p>
                    <p className="text-sm font-circular-bold text-[var(--color-text)]">
                      {category.presupuestoMensual
                        ? formatMoney(category.presupuestoMensual)
                        : "Sin presupuesto"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Este mes
                    </p>
                    <p className="text-sm font-circular-bold text-[var(--color-text)]">
                      {formatMoney(category.gastadoMes)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Gastos
                    </p>
                    <p className="text-sm font-circular-bold text-[var(--color-text)]">
                      {category.gastosMes}
                    </p>
                  </div>

                  <div className="flex justify-end md:justify-center">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-3 py-1 text-xs font-circular-bold",
                        status.bg,
                        status.text,
                      )}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="relative col-span-2 flex items-center justify-end md:col-span-1 md:justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === category.id ? null : category.id,
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-button-hover)] hover:text-[var(--color-primary)]"
                      aria-label="Más opciones"
                    >
                      <DotsThreeVerticalIcon size={20} weight="bold" />
                    </button>
                    {openMenuId === category.id && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-44 rounded-xl bg-[var(--color-card)] p-1 shadow-lg ring-1 ring-[var(--color-border)]">
                        <button
                          type="button"
                          onClick={() => openEditModal(category)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[var(--color-text)] hover:bg-[var(--color-button-hover)]"
                        >
                          <PencilSimpleIcon size={16} weight="bold" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(category)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[var(--color-text)] hover:bg-[var(--color-button-hover)]"
                        >
                          <TagIcon size={16} weight="bold" />
                          {category.activo ? "Inactivar" : "Activar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCategory(category)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[#ef4444] hover:bg-[var(--color-button-hover)]"
                        >
                          <TrashIcon size={16} weight="bold" />
                          Eliminar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-[14px] bg-[var(--color-card)] p-8 text-center shadow-[0_2px_10px_rgba(21,25,34,0.08)]">
            <EmptyIllustration
              image="warehouseShelves"
              title="No hay categorías de gastos"
              titleSize="lg"
              description="Crea categorías como alquiler, servicios, sueldos o transporte para organizar y presupuestar tus gastos."
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="h-10 rounded-[12px] bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white hover:opacity-90"
                >
                  Crear categoría
                </Button>
              }
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4">
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Mostrando {categories.length} de {meta.total} categorías
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || isLoading}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className="flex h-8 items-center justify-center rounded-[8px] bg-[var(--color-input-bg)] px-3 text-xs font-circular-regular text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--color-primary)] text-xs font-circular-bold text-white">
              {meta.page}
            </span>
            <button
              type="button"
              disabled={currentPage >= meta.totalPages || isLoading}
              onClick={() =>
                setCurrentPage((page) => Math.min(meta.totalPages, page + 1))
              }
              className="flex h-8 items-center justify-center rounded-[8px] bg-[var(--color-input-bg)] px-3 text-xs font-circular-regular text-[var(--color-text)] transition hover:bg-[var(--color-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        title={modal.editing ? "Editar categoría" : "Nueva categoría"}
        description="Define cómo vas a agrupar y presupuestar tus gastos."
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="expense-category-name"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Nombre de la categoría
            </label>
            <input
              id="expense-category-name"
              type="text"
              value={modal.form.nombre}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, nombre: event.target.value },
                }))
              }
              placeholder="Alquiler, Servicios, Sueldos..."
              maxLength={120}
              required
              disabled={isSubmitting}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            />
          </div>

          <div>
            <label
              htmlFor="expense-category-description"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Descripción
            </label>
            <textarea
              id="expense-category-description"
              value={modal.form.descripcion}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, descripcion: event.target.value },
                }))
              }
              placeholder="Detalle de los gastos que entran en esta categoría"
              maxLength={500}
              disabled={isSubmitting}
              className="min-h-24 w-full resize-none rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            />
          </div>

          <div>
            <p className="mb-2 block text-sm font-circular-regular text-[#4e5671]">
              Color
            </p>
            <div className="flex flex-wrap gap-2">
              {colorOptions.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() =>
                    setModal((prev) => ({
                      ...prev,
                      form: { ...prev.form, color },
                    }))
                  }
                  disabled={isSubmitting}
                  aria-label={`Color ${color}`}
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-transform hover:scale-110",
                    modal.form.color === color
                      ? "border-[var(--color-text)]"
                      : "border-transparent",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="expense-category-budget"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Presupuesto mensual (S/)
            </label>
            <input
              id="expense-category-budget"
              type="number"
              min="0"
              step="0.01"
              value={modal.form.presupuestoMensual}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: {
                    ...prev.form,
                    presupuestoMensual: event.target.value,
                  },
                }))
              }
              placeholder="0.00"
              disabled={isSubmitting}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            />
            <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
              Se mostrará una alerta al superar el 80%.
            </p>
          </div>

          <label
            className={cn(
              "flex cursor-pointer items-center justify-between rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3 text-sm font-circular-bold transition-colors hover:bg-[var(--color-button-hover)]",
              modal.form.activo
                ? "text-[var(--color-text)]"
                : "text-[var(--color-muted-foreground)]",
            )}
          >
            <span>Categoría activa</span>
            <input
              type="checkbox"
              checked={modal.form.activo}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, activo: event.target.checked },
                }))
              }
              disabled={isSubmitting}
              className="h-5 w-5 accent-[var(--color-primary)]"
            />
          </label>

          {modal.error && (
            <p className="text-sm font-circular-regular text-[#d9480f]">
              {modal.error}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={closeModal}
              disabled={isSubmitting}
              className="h-11 flex-1 rounded-[14px] border-transparent bg-[var(--color-input-bg)] text-sm font-circular-bold text-[var(--color-text)] hover:bg-[var(--color-button-hover)]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 flex-1 rounded-[14px] bg-[var(--color-primary)] text-sm font-circular-bold text-white hover:opacity-90"
            >
              {isSubmitting
                ? "Guardando..."
                : modal.editing
                  ? "Guardar"
                  : "Crear categoría"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={modal.delete !== null}
        onClose={() => setModal((prev) => ({ ...prev, delete: null }))}
        onConfirm={() => void confirmDelete()}
        title="Eliminar categoría"
        description="¿Seguro que deseas eliminar esta categoría de gastos? Esta acción no se puede deshacer."
        itemName={modal.delete?.nombre}
      />
    </DashboardShell>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone: "primary" | "success" | "danger" | "info";
  hint?: string;
}) {
  const toneClass = {
    primary: "bg-[var(--color-primary)]/10 text-[var(--color-primary)]",
    success: "bg-[#10b981]/10 text-[#10b981]",
    danger: "bg-[#ef4444]/10 text-[#ef4444]",
    info: "bg-[#3b82f6]/10 text-[#3b82f6]",
  }[tone];

  return (
    <div className="rounded-2xl bg-[var(--color-sidebar-bg)] p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            toneClass,
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--color-muted-foreground)]">
            {label}
          </p>
          <p className="truncate text-2xl font-circular-bold leading-none text-[var(--color-text)] font-circular-regular">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 truncate text-[10px] text-[var(--color-muted-foreground)]">
              {hint}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function formatMoney(value: string) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return "S/ 0.00";
  }

  return `S/ ${numeric.toFixed(2)}`;
}
