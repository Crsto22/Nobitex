"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CurrencyCircleDollarIcon,
  DotsThreeVerticalIcon,
  GaugeIcon,
  PencilSimpleIcon,
  PlusIcon,
  ReceiptIcon,
  TagIcon,
  TrashIcon,
} from "@/lib/icons";

import { DashboardShell } from "@/components/DashboardShell/dashboard-shell";
import { EmptyIllustration } from "@/components/ui/empty-illustration";
import { ConfirmDialog } from "@/components/Modal/confirm-dialog";
import { Modal } from "@/components/Modal/modal";
import { useSystemToast } from "@/components/SystemToast/system-toast";
import { Button } from "@/components/ui/button";
import {
  expenseBudgetsApi,
  type ExpenseBudget,
  type ExpenseBudgetSummary,
} from "@/lib/api/expense-budgets";
import {
  expenseCategoriesApi,
  type ExpenseCategory,
} from "@/lib/api/expense-categories";
import { cn } from "@/lib/utils";

const monthNames = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const now = new Date();
const yearOptions = Array.from({ length: 5 }, (_, index) => 2025 + index);

type BudgetForm = {
  categoriaGastoId: string;
  month: string;
  year: string;
  monto: string;
};

const emptyForm = (month: number, year: number): BudgetForm => ({
  categoriaGastoId: "",
  month: String(month),
  year: String(year),
  monto: "",
});

const initialSummary = (month: number, year: number): ExpenseBudgetSummary => ({
  month,
  year,
  totalPresupuestado: "0",
  totalGastado: "0",
  usoGeneral: 0,
});

export default function GastosPresupuestosPage() {
  const { showToast } = useSystemToast();
  const [period, setPeriod] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });
  const [budgets, setBudgets] = useState<ExpenseBudget[]>([]);
  const [summary, setSummary] = useState<ExpenseBudgetSummary>(
    initialSummary(now.getMonth() + 1, now.getFullYear()),
  );
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [modal, setModal] = useState<{
    isOpen: boolean;
    editing: ExpenseBudget | null;
    form: BudgetForm;
    error: string;
    delete: ExpenseBudget | null;
  }>({
    isOpen: false,
    editing: null,
    form: emptyForm(now.getMonth() + 1, now.getFullYear()),
    error: "",
    delete: null,
  });

  useEffect(() => {
    let isMounted = true;

    expenseCategoriesApi
      .findAll({ limit: 100 })
      .then((response) => {
        if (isMounted) {
          setCategories(response.data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setCategories([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    setIsLoading(true);
    expenseBudgetsApi
      .findAll({ month: period.month, year: period.year })
      .then((response) => {
        if (isMounted) {
          setBudgets(response.data);
          setSummary(response.summary);
        }
      })
      .catch((error) => {
        const message =
          error instanceof Error
            ? error.message
            : "No se pudieron cargar los presupuestos.";

        if (isMounted) {
          showToast({
            title: "Error al cargar presupuestos",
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

    return () => {
      isMounted = false;
    };
  }, [period, showToast]);

  const refresh = async () => {
    const response = await expenseBudgetsApi.findAll({
      month: period.month,
      year: period.year,
    });
    setBudgets(response.data);
    setSummary(response.summary);
  };

  const changeMonth = (delta: number) => {
    const next = new Date(period.year, period.month - 1 + delta, 1);
    setPeriod({ month: next.getMonth() + 1, year: next.getFullYear() });
  };

  const openCreateModal = () => {
    setModal({
      isOpen: true,
      editing: null,
      form: {
        ...emptyForm(period.month, period.year),
        categoriaGastoId: categories[0]?.id ?? "",
      },
      error: "",
      delete: null,
    });
  };

  const openEditModal = (budget: ExpenseBudget) => {
    setModal({
      isOpen: true,
      editing: budget,
      form: {
        categoriaGastoId: budget.categoriaGasto.id,
        month: String(budget.month),
        year: String(budget.year),
        monto: budget.monto,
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
      form: emptyForm(period.month, period.year),
      error: "",
      delete: null,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModal((prev) => ({ ...prev, error: "" }));

    const monto = Number(modal.form.monto);
    const categoriaGastoId = Number(modal.form.categoriaGastoId);
    const month = Number(modal.form.month);
    const year = Number(modal.form.year);

    if (!modal.editing && !categoriaGastoId) {
      setModal((prev) => ({ ...prev, error: "Selecciona una categoría." }));
      return;
    }

    if (!Number.isFinite(monto) || monto < 0) {
      setModal((prev) => ({ ...prev, error: "Ingresa un monto válido." }));
      return;
    }

    setIsSubmitting(true);

    try {
      if (modal.editing) {
        await expenseBudgetsApi.update(modal.editing.id, monto);
      } else {
        await expenseBudgetsApi.upsert({
          categoriaGastoId,
          month,
          year,
          monto,
        });
      }

      await refresh();
      showToast({
        title: modal.editing ? "Presupuesto actualizado" : "Presupuesto definido",
        description: `${formatMoney(monto)} · ${monthNames[month - 1]} ${year}`,
        variant: "success",
      });
      closeModal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo guardar el presupuesto.";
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

  const removeBudget = (budget: ExpenseBudget) => {
    setOpenMenuId(null);
    setModal((prev) => ({ ...prev, delete: budget }));
  };

  const confirmDelete = async () => {
    if (!modal.delete) return;

    try {
      await expenseBudgetsApi.remove(modal.delete.id);
      await refresh();
      showToast({
        title: "Presupuesto eliminado",
        description: modal.delete.categoriaGasto.nombre,
        variant: "success",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el presupuesto.";
      showToast({
        title: "No se pudo eliminar",
        description: message,
        variant: "error",
      });
    } finally {
      setModal((prev) => ({ ...prev, delete: null }));
    }
  };

  const periodLabel = `${monthNames[period.month - 1]} ${period.year}`;

  return (
    <DashboardShell headerTitle="Presupuestos de Gastos">
      <div className="content-scrollbar flex h-[calc(100dvh-4rem)] min-h-0 flex-col gap-3 overflow-y-auto bg-[var(--color-background)] p-3 transition-colors duration-200 sm:gap-4 sm:p-4 lg:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--color-input-bg)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-button-hover)]"
              aria-label="Mes anterior"
            >
              <CaretLeftIcon size={18} weight="bold" />
            </button>
            <div className="min-w-[170px] rounded-[12px] bg-[var(--color-card)] px-4 py-2 text-center text-sm font-circular-bold text-[var(--color-text)] shadow-sm">
              {periodLabel}
            </div>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--color-input-bg)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-button-hover)]"
              aria-label="Mes siguiente"
            >
              <CaretRightIcon size={18} weight="bold" />
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex h-11 items-center justify-center gap-2 rounded-[14px] bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white shadow-[0_6px_18px_rgba(17,37,58,0.16)] transition-colors hover:opacity-90"
          >
            <PlusIcon size={18} weight="bold" />
            Definir presupuesto
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <MetricCard
            icon={<CurrencyCircleDollarIcon size={22} weight="fill" />}
            label="Presupuestado"
            value={formatMoney(summary.totalPresupuestado)}
            tone="primary"
          />
          <MetricCard
            icon={<ReceiptIcon size={22} weight="fill" />}
            label="Gastado"
            value={formatMoney(summary.totalGastado)}
            tone="warning"
          />
          <MetricCard
            icon={<GaugeIcon size={22} weight="fill" />}
            label="Uso general"
            value={`${summary.usoGeneral}%`}
            tone="success"
          />
        </div>

        {isLoading ? (
          <div className="grid gap-3 pb-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-[14px] bg-[var(--color-card)] shadow-[0_2px_10px_rgba(21,25,34,0.08)]"
              />
            ))}
          </div>
        ) : budgets.length > 0 ? (
          <div className="grid gap-3 pb-2">
            {budgets.map((budget) => (
              <div
                key={budget.id}
                className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-[14px] bg-[var(--color-card)] p-3 shadow-[0_2px_10px_rgba(21,25,34,0.12)] transition-colors hover:shadow-[0_4px_16px_rgba(21,25,34,0.16)] sm:p-4 md:grid-cols-[minmax(200px,1.2fr)_minmax(120px,0.7fr)_minmax(120px,0.7fr)_minmax(200px,1.1fr)_40px] md:items-center md:gap-5 md:gap-y-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: budget.categoriaGasto.color }}
                  >
                    <TagIcon size={20} weight="fill" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-[var(--color-text)]">
                      {budget.categoriaGasto.nombre}
                    </p>
                    <p className="text-xs text-[var(--color-muted-foreground)] font-circular-regular">
                      {monthNames[budget.month - 1]} {budget.year}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                    Presupuesto
                  </p>
                  <p className="text-sm font-circular-bold text-[var(--color-text)]">
                    {formatMoney(budget.monto)}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                    Gastado
                  </p>
                  <p className="text-sm font-circular-bold text-[var(--color-text)]">
                    {formatMoney(budget.gastado)}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-circular-regular text-[var(--color-muted-foreground)]">
                    <span>Uso</span>
                    <span className="font-circular-bold text-[var(--color-text)]">
                      {budget.uso}%
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--color-input-bg)]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        budget.uso >= 100
                          ? "bg-[#ef4444]"
                          : budget.uso >= 80
                            ? "bg-[#f59e0b]"
                            : "bg-[#10b981]",
                      )}
                      style={{
                        width: `${Math.min(Math.max(budget.uso, 0), 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="relative col-span-2 flex items-center justify-end md:col-span-1 md:justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuId(
                        openMenuId === budget.id ? null : budget.id,
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-button-hover)] hover:text-[var(--color-primary)]"
                    aria-label="Más opciones"
                  >
                    <DotsThreeVerticalIcon size={20} weight="bold" />
                  </button>
                  {openMenuId === budget.id && (
                    <div className="absolute right-0 top-full z-20 mt-2 w-44 rounded-xl bg-[var(--color-card)] p-1 shadow-lg ring-1 ring-[var(--color-border)]">
                      <button
                        type="button"
                        onClick={() => openEditModal(budget)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[var(--color-text)] hover:bg-[var(--color-button-hover)]"
                      >
                        <PencilSimpleIcon size={16} weight="bold" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBudget(budget)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[#ef4444] hover:bg-[var(--color-button-hover)]"
                      >
                        <TrashIcon size={16} weight="bold" />
                        Eliminar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-[14px] bg-[var(--color-card)] p-8 text-center shadow-[0_2px_10px_rgba(21,25,34,0.08)]">
            <EmptyIllustration
              image="reports"
              title={`Sin presupuestos en ${periodLabel}`}
              titleSize="lg"
              description="Define un presupuesto para empezar a controlar tus gastos por categoría."
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="h-10 rounded-[12px] bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white hover:opacity-90"
                >
                  Definir presupuesto
                </Button>
              }
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        title={modal.editing ? "Editar presupuesto" : "Definir presupuesto"}
        description="Define un límite mensual por categoría para controlar tus gastos."
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          {modal.editing ? (
            <div className="rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3">
              <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                Categoría
              </p>
              <p className="text-sm font-circular-bold text-[var(--color-text)]">
                {modal.editing.categoriaGasto.nombre}
              </p>
              <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                {monthNames[modal.editing.month - 1]} {modal.editing.year}
              </p>
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="budget-category"
                  className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
                >
                  Categoría *
                </label>
                <select
                  id="budget-category"
                  value={modal.form.categoriaGastoId}
                  onChange={(event) =>
                    setModal((prev) => ({
                      ...prev,
                      form: {
                        ...prev.form,
                        categoriaGastoId: event.target.value,
                      },
                    }))
                  }
                  required
                  disabled={isSubmitting || categories.length === 0}
                  className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
                >
                  <option value="">Selecciona</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.nombre}
                    </option>
                  ))}
                </select>
                {categories.length === 0 && (
                  <p className="mt-1 text-xs text-[#d9480f]">
                    Primero crea una categoría en{" "}
                    <a href="/gastos/categorias" className="underline">
                      Categoría de Gastos
                    </a>
                    .
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="budget-month"
                    className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
                  >
                    Mes
                  </label>
                  <select
                    id="budget-month"
                    value={modal.form.month}
                    onChange={(event) =>
                      setModal((prev) => ({
                        ...prev,
                        form: { ...prev.form, month: event.target.value },
                      }))
                    }
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
                  >
                    {monthNames.map((monthName, index) => (
                      <option key={monthName} value={index + 1}>
                        {monthName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="budget-year"
                    className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
                  >
                    Año
                  </label>
                  <select
                    id="budget-year"
                    value={modal.form.year}
                    onChange={(event) =>
                      setModal((prev) => ({
                        ...prev,
                        form: { ...prev.form, year: event.target.value },
                      }))
                    }
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
                  >
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="budget-amount"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Monto presupuestado (S/) *
            </label>
            <input
              id="budget-amount"
              type="number"
              min="0"
              step="0.01"
              value={modal.form.monto}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, monto: event.target.value },
                }))
              }
              placeholder="0.00"
              required
              disabled={isSubmitting}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            />
          </div>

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
              disabled={isSubmitting || (!modal.editing && categories.length === 0)}
              className="h-11 flex-1 rounded-[14px] bg-[var(--color-primary)] text-sm font-circular-bold text-white hover:opacity-90"
            >
              {isSubmitting
                ? "Guardando..."
                : modal.editing
                  ? "Guardar"
                  : "Definir presupuesto"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={modal.delete !== null}
        onClose={() => setModal((prev) => ({ ...prev, delete: null }))}
        onConfirm={() => void confirmDelete()}
        title="Eliminar presupuesto"
        description="¿Seguro que deseas eliminar este presupuesto?"
        itemName={modal.delete?.categoriaGasto.nombre}
      />
    </DashboardShell>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone: "primary" | "success" | "warning";
}) {
  const toneClass = {
    primary: "bg-[var(--color-primary)]/10 text-[var(--color-primary)]",
    success: "bg-[#10b981]/10 text-[#10b981]",
    warning: "bg-[#f59e0b]/10 text-[#f59e0b]",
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
          <p className="truncate text-2xl font-circular-bold leading-none text-[var(--color-text)]">
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

function formatMoney(value: string | number) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return "S/ 0.00";
  }

  return `S/ ${numeric.toFixed(2)}`;
}
