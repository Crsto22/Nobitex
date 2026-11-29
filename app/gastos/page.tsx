"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  ClockIcon,
  CurrencyCircleDollarIcon,
  DotsThreeVerticalIcon,
  GaugeIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
  XCircleIcon,
} from "@/lib/icons";

import { DashboardShell } from "@/components/DashboardShell/dashboard-shell";
import { EmptyIllustration } from "@/components/ui/empty-illustration";
import { ConfirmDialog } from "@/components/Modal/confirm-dialog";
import { Modal } from "@/components/Modal/modal";
import { useSystemToast } from "@/components/SystemToast/system-toast";
import { Button } from "@/components/ui/button";
import {
  expensesApi,
  type Expense,
  type ExpensePaymentMethod,
  type ExpenseStatus,
  type ExpensesMeta,
} from "@/lib/api/expenses";
import {
  expenseCategoriesApi,
  type ExpenseCategory,
} from "@/lib/api/expense-categories";
import { branchesApi, type Branch } from "@/lib/api/branches";
import { defaultPageSize } from "@/lib/pagination";
import { cn } from "@/lib/utils";

const statusConfig: Record<
  ExpenseStatus,
  { label: string; bg: string; text: string }
> = {
  pendiente: { label: "Pendiente", bg: "bg-[#f59e0b]", text: "text-white" },
  aprobado: { label: "Aprobado", bg: "bg-[#10b981]", text: "text-white" },
  rechazado: { label: "Rechazado", bg: "bg-[#ef4444]", text: "text-white" },
};

const paymentMethodOptions: {
  value: ExpensePaymentMethod;
  label: string;
}[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "yape", label: "Yape" },
  { value: "plin", label: "Plin" },
  { value: "otro", label: "Otro" },
];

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

const pageSize = defaultPageSize;
type StatusFilter = "todos" | ExpenseStatus;

function todayInput() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const emptyForm = (): ExpenseForm => ({
  categoriaGastoId: "",
  monto: "",
  fecha: todayInput(),
  metodoPago: "efectivo",
  descripcion: "",
  comprobanteRuc: false,
  recurrente: false,
  sucursalId: "",
});

type ExpenseForm = {
  categoriaGastoId: string;
  monto: string;
  fecha: string;
  metodoPago: ExpensePaymentMethod;
  descripcion: string;
  comprobanteRuc: boolean;
  recurrente: boolean;
  sucursalId: string;
};

const initialMeta = (): ExpensesMeta => {
  const now = new Date();
  return {
    page: 1,
    limit: pageSize,
    total: 0,
    totalPages: 1,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    totalMes: "0",
    pendientes: 0,
    presupuestoTotal: null,
    presupuestoUso: 0,
    topCategoria: null,
  };
};

export default function GastosPage() {
  const { showToast } = useSystemToast();
  const now = new Date();
  const [period, setPeriod] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [meta, setMeta] = useState<ExpensesMeta>(initialMeta);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>("todos");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modal, setModal] = useState<{
    isOpen: boolean;
    editing: Expense | null;
    form: ExpenseForm;
    error: string;
    delete: Expense | null;
  }>({
    isOpen: false,
    editing: null,
    form: emptyForm(),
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

    branchesApi
      .findAll({ limit: 100, estado: "activo", tipo: "tienda" })
      .then((response) => {
        if (isMounted) {
          setBranches(response.data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setBranches([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const timeoutId = window.setTimeout(() => {
      setIsLoading(true);

      expensesApi
        .findAll({
          page: currentPage,
          limit: pageSize,
          month: period.month,
          year: period.year,
          search: searchTerm,
          estado: selectedStatus === "todos" ? undefined : selectedStatus,
          categoriaGastoId: selectedCategory
            ? Number(selectedCategory)
            : undefined,
          sucursalId: selectedBranch ? Number(selectedBranch) : undefined,
        })
        .then((response) => {
          if (isMounted) {
            setExpenses(response.data);
            setMeta(response.meta);
          }
        })
        .catch((error) => {
          const message =
            error instanceof Error
              ? error.message
              : "No se pudieron cargar los gastos.";

          if (isMounted) {
            showToast({
              title: "Error al cargar gastos",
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
  }, [
    currentPage,
    searchTerm,
    selectedStatus,
    selectedCategory,
    selectedBranch,
    period,
    showToast,
  ]);

  const buildQuery = (targetPage = currentPage) => ({
    page: targetPage,
    limit: pageSize,
    month: period.month,
    year: period.year,
    search: searchTerm,
    estado: selectedStatus === "todos" ? undefined : selectedStatus,
    categoriaGastoId: selectedCategory ? Number(selectedCategory) : undefined,
    sucursalId: selectedBranch ? Number(selectedBranch) : undefined,
  });

  const refreshExpenses = async (targetPage = currentPage) => {
    const response = await expensesApi.findAll(buildQuery(targetPage));
    setExpenses(response.data);
    setMeta(response.meta);
  };

  const changeMonth = (delta: number) => {
    const next = new Date(period.year, period.month - 1 + delta, 1);
    setPeriod({ month: next.getMonth() + 1, year: next.getFullYear() });
    setCurrentPage(1);
  };

  const isCurrentMonth =
    period.month === now.getMonth() + 1 && period.year === now.getFullYear();

  const openCreateModal = () => {
    setModal({
      isOpen: true,
      editing: null,
      form: {
        ...emptyForm(),
        categoriaGastoId: categories[0]?.id ?? "",
        sucursalId: selectedBranch,
      },
      error: "",
      delete: null,
    });
  };

  const openEditModal = (expense: Expense) => {
    setModal({
      isOpen: true,
      editing: expense,
      form: {
        categoriaGastoId: expense.categoriaGasto.id,
        monto: expense.monto,
        fecha: expense.fecha,
        metodoPago: expense.metodoPago,
        descripcion: expense.descripcion ?? "",
        comprobanteRuc: expense.comprobanteRuc,
        recurrente: expense.recurrente,
        sucursalId: expense.sucursal?.id ?? "",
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
      form: emptyForm(),
      error: "",
      delete: null,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModal((prev) => ({ ...prev, error: "" }));

    const categoriaGastoId = Number(modal.form.categoriaGastoId);
    const monto = Number(modal.form.monto);
    const descripcion = modal.form.descripcion.trim();

    if (!categoriaGastoId) {
      setModal((prev) => ({
        ...prev,
        error: "Selecciona una categoría de gasto.",
      }));
      return;
    }

    if (!Number.isFinite(monto) || monto <= 0) {
      setModal((prev) => ({ ...prev, error: "Ingresa un monto válido." }));
      return;
    }

    if (!modal.form.fecha) {
      setModal((prev) => ({ ...prev, error: "Selecciona una fecha." }));
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        categoriaGastoId,
        monto,
        fecha: modal.form.fecha,
        metodoPago: modal.form.metodoPago,
        descripcion: descripcion || null,
        comprobanteRuc: modal.form.comprobanteRuc,
        recurrente: modal.form.recurrente,
        sucursalId: modal.form.sucursalId
          ? Number(modal.form.sucursalId)
          : null,
      };
      const saved = modal.editing
        ? await expensesApi.update(modal.editing.id, payload)
        : await expensesApi.create(payload);
      const targetPage = modal.editing ? currentPage : 1;

      setCurrentPage(targetPage);
      await refreshExpenses(targetPage);
      showToast({
        title: modal.editing ? "Gasto actualizado" : "Gasto registrado",
        description: `${formatMoney(saved.monto)} en ${saved.categoriaGasto.nombre}.`,
        variant: "success",
      });
      closeModal();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "No se pudo guardar el gasto.";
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

  const handleStatus = async (expense: Expense, estado: ExpenseStatus) => {
    setOpenMenuId(null);

    try {
      await expensesApi.updateStatus(expense.id, estado);
      await refreshExpenses();
      showToast({
        title:
          estado === "aprobado"
            ? "Gasto aprobado"
            : estado === "rechazado"
              ? "Gasto rechazado"
              : "Gasto marcado como pendiente",
        description: expense.categoriaGasto.nombre,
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

  const removeExpense = (expense: Expense) => {
    setOpenMenuId(null);
    setModal((prev) => ({ ...prev, delete: expense }));
  };

  const confirmDelete = async () => {
    if (!modal.delete) return;

    try {
      await expensesApi.remove(modal.delete.id);
      const targetPage =
        expenses.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      setCurrentPage(targetPage);
      await refreshExpenses(targetPage);
      showToast({
        title: "Gasto eliminado",
        description: "Se eliminó de manera lógica.",
        variant: "success",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el gasto.";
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
    <DashboardShell headerTitle="Gastos">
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
              disabled={isCurrentMonth}
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--color-input-bg)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-button-hover)] disabled:cursor-not-allowed disabled:opacity-40"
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
            Nuevo gasto
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <MetricCard
            icon={<CurrencyCircleDollarIcon size={22} weight="fill" />}
            label="Total del mes"
            value={formatMoney(meta.totalMes)}
            tone="primary"
          />
          <MetricCard
            icon={<ClockIcon size={22} weight="fill" />}
            label="Pendientes"
            value={meta.pendientes}
            tone="warning"
          />
          <MetricCard
            icon={<GaugeIcon size={22} weight="fill" />}
            label="Presupuesto"
            value={`${meta.presupuestoUso}%`}
            tone="success"
          />
          <MetricCard
            icon={<TagIcon size={22} weight="fill" />}
            label="Top categoría"
            value={meta.topCategoria?.nombre ?? "Sin datos"}
            tone="info"
            compact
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
              placeholder="Buscar por descripción..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] pl-11 pr-4 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
            />
          </label>

          <select
            value={selectedCategory}
            onChange={(event) => {
              setSelectedCategory(event.target.value);
              setCurrentPage(1);
            }}
            className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm font-circular-regular text-[var(--color-text)] outline-none sm:w-[190px]"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.nombre}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(event) => {
              setSelectedStatus(event.target.value as StatusFilter);
              setCurrentPage(1);
            }}
            className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm font-circular-regular text-[var(--color-text)] outline-none sm:w-[160px]"
          >
            <option value="todos">Todos</option>
            <option value="pendiente">Pendiente</option>
            <option value="aprobado">Aprobado</option>
            <option value="rechazado">Rechazado</option>
          </select>

          <select
            value={selectedBranch}
            onChange={(event) => {
              setSelectedBranch(event.target.value);
              setCurrentPage(1);
            }}
            className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm font-circular-regular text-[var(--color-text)] outline-none sm:w-[180px]"
          >
            <option value="">Todas las sucursales</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.nombre}
              </option>
            ))}
          </select>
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
        ) : expenses.length > 0 ? (
          <div className="grid gap-3 pb-2">
            {expenses.map((expense) => {
              const status = statusConfig[expense.estado];

              return (
                <div
                  key={expense.id}
                  className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-[14px] bg-[var(--color-card)] p-3 shadow-[0_2px_10px_rgba(21,25,34,0.12)] transition-colors hover:shadow-[0_4px_16px_rgba(21,25,34,0.16)] sm:p-4 md:grid-cols-[minmax(200px,1.2fr)_minmax(200px,1.3fr)_minmax(100px,0.6fr)_minmax(110px,0.7fr)_minmax(130px,0.8fr)_40px] md:items-center md:gap-5 md:gap-y-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: expense.categoriaGasto.color }}
                    >
                      <TagIcon size={20} weight="fill" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-[var(--color-text)]">
                        {expense.categoriaGasto.nombre}
                      </p>
                      <p className="text-xs text-[var(--color-muted-foreground)] font-circular-regular">
                        {formatDate(expense.fecha)}
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Descripción
                    </p>
                    <p className="truncate text-sm font-circular-bold text-[var(--color-text)]">
                      {expense.descripcion || "Sin descripción"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Monto
                    </p>
                    <p className="text-sm font-circular-bold text-[var(--color-text)]">
                      {formatMoney(expense.monto)}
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

                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[var(--color-muted-foreground)]">
                      Registrado por
                    </p>
                    <p className="truncate text-sm font-circular-bold text-[var(--color-text)]">
                      {expense.registradoPor.nombre}{" "}
                      {expense.registradoPor.apellido ?? ""}
                    </p>
                    <p className="truncate text-[10px] text-[var(--color-muted-foreground)]">
                      {expense.sucursal?.nombre ?? "Sin sucursal"}
                    </p>
                  </div>

                  <div className="relative col-span-2 flex items-center justify-end md:col-span-1 md:justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === expense.id ? null : expense.id,
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-button-hover)] hover:text-[var(--color-primary)]"
                      aria-label="Más opciones"
                    >
                      <DotsThreeVerticalIcon size={20} weight="bold" />
                    </button>
                    {openMenuId === expense.id && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-48 rounded-xl bg-[var(--color-card)] p-1 shadow-lg ring-1 ring-[var(--color-border)]">
                        <button
                          type="button"
                          onClick={() => openEditModal(expense)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[var(--color-text)] hover:bg-[var(--color-button-hover)]"
                        >
                          <PencilSimpleIcon size={16} weight="bold" />
                          Editar
                        </button>
                        {expense.estado !== "aprobado" && (
                          <button
                            type="button"
                            onClick={() => void handleStatus(expense, "aprobado")}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[#10b981] hover:bg-[var(--color-button-hover)]"
                          >
                            <CheckCircleIcon size={16} weight="bold" />
                            Aprobar
                          </button>
                        )}
                        {expense.estado !== "rechazado" && (
                          <button
                            type="button"
                            onClick={() => void handleStatus(expense, "rechazado")}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-circular-regular text-[#f59e0b] hover:bg-[var(--color-button-hover)]"
                          >
                            <XCircleIcon size={16} weight="bold" />
                            Rechazar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeExpense(expense)}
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
              image="reports"
              title={`Sin gastos en ${periodLabel}`}
              titleSize="lg"
              description="Registra tus gastos operativos para controlar el total del mes, pendientes y presupuesto por categoría."
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="h-10 rounded-[12px] bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white hover:opacity-90"
                >
                  Registrar gasto
                </Button>
              }
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4">
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Mostrando {expenses.length} de {meta.total} gastos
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
        title={modal.editing ? "Editar gasto" : "Registrar gasto"}
        description="Registra el gasto operativo con su categoría, monto y comprobante."
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="expense-category"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Categoría *
            </label>
            <select
              id="expense-category"
              value={modal.form.categoriaGastoId}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, categoriaGastoId: event.target.value },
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="expense-amount"
                className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
              >
                Monto (S/) *
              </label>
              <input
                id="expense-amount"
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

            <div>
              <label
                htmlFor="expense-date"
                className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
              >
                Fecha *
              </label>
              <input
                id="expense-date"
                type="date"
                value={modal.form.fecha}
                onChange={(event) =>
                  setModal((prev) => ({
                    ...prev,
                    form: { ...prev.form, fecha: event.target.value },
                  }))
                }
                required
                disabled={isSubmitting}
                className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="expense-method"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Método de pago
            </label>
            <select
              id="expense-method"
              value={modal.form.metodoPago}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: {
                    ...prev.form,
                    metodoPago: event.target.value as ExpensePaymentMethod,
                  },
                }))
              }
              disabled={isSubmitting}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            >
              {paymentMethodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expense-branch"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Sucursal
            </label>
            <select
              id="expense-branch"
              value={modal.form.sucursalId}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, sucursalId: event.target.value },
                }))
              }
              disabled={isSubmitting}
              className="h-11 w-full rounded-[16px] bg-[var(--color-input-bg)] px-4 text-sm text-[var(--color-input-text)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            >
              <option value="">Sin sucursal</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expense-description"
              className="mb-2 block text-sm font-circular-regular text-[#4e5671]"
            >
              Descripción
            </label>
            <textarea
              id="expense-description"
              value={modal.form.descripcion}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, descripcion: event.target.value },
                }))
              }
              placeholder="Detalle del gasto"
              maxLength={500}
              disabled={isSubmitting}
              className="min-h-20 w-full resize-none rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3 text-sm text-[var(--color-input-text)] outline-none placeholder:text-[var(--color-placeholder)] focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:opacity-70"
            />
          </div>

          <label
            className={cn(
              "flex cursor-pointer items-center justify-between rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3 text-sm font-circular-bold transition-colors hover:bg-[var(--color-button-hover)]",
              modal.form.comprobanteRuc
                ? "text-[var(--color-text)]"
                : "text-[var(--color-muted-foreground)]",
            )}
          >
            <span>Tiene comprobante con RUC</span>
            <input
              type="checkbox"
              checked={modal.form.comprobanteRuc}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, comprobanteRuc: event.target.checked },
                }))
              }
              disabled={isSubmitting}
              className="h-5 w-5 accent-[var(--color-primary)]"
            />
          </label>

          <label
            className={cn(
              "flex cursor-pointer items-center justify-between rounded-[16px] bg-[var(--color-input-bg)] px-4 py-3 text-sm font-circular-bold transition-colors hover:bg-[var(--color-button-hover)]",
              modal.form.recurrente
                ? "text-[var(--color-text)]"
                : "text-[var(--color-muted-foreground)]",
            )}
          >
            <span>Gasto recurrente</span>
            <input
              type="checkbox"
              checked={modal.form.recurrente}
              onChange={(event) =>
                setModal((prev) => ({
                  ...prev,
                  form: { ...prev.form, recurrente: event.target.checked },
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
              disabled={isSubmitting || categories.length === 0}
              className="h-11 flex-1 rounded-[14px] bg-[var(--color-primary)] text-sm font-circular-bold text-white hover:opacity-90"
            >
              {isSubmitting
                ? "Guardando..."
                : modal.editing
                  ? "Guardar"
                  : "Registrar gasto"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={modal.delete !== null}
        onClose={() => setModal((prev) => ({ ...prev, delete: null }))}
        onConfirm={() => void confirmDelete()}
        title="Eliminar gasto"
        description="¿Seguro que deseas eliminar este gasto? Esta acción no se puede deshacer."
        itemName={
          modal.delete
            ? `${formatMoney(modal.delete.monto)} · ${modal.delete.categoriaGasto.nombre}`
            : undefined
        }
      />
    </DashboardShell>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
  compact = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone: "primary" | "success" | "warning" | "info";
  compact?: boolean;
}) {
  const toneClass = {
    primary: "bg-[var(--color-primary)]/10 text-[var(--color-primary)]",
    success: "bg-[#10b981]/10 text-[#10b981]",
    warning: "bg-[#f59e0b]/10 text-[#f59e0b]",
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
          <p
            className={cn(
              "font-circular-bold leading-none text-[var(--color-text)]",
              compact ? "truncate text-sm" : "text-2xl",
            )}
          >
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

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
