import { authFetch } from "@/lib/api/auth-fetch";

export type ExpenseStatus = "pendiente" | "aprobado" | "rechazado";

export type ExpensePaymentMethod =
  | "efectivo"
  | "transferencia"
  | "tarjeta"
  | "yape"
  | "plin"
  | "otro";

export type Expense = {
  id: string;
  empresaId: string;
  sucursal: { id: string; nombre: string } | null;
  categoriaGasto: { id: string; nombre: string; color: string };
  monto: string;
  fecha: string;
  metodoPago: ExpensePaymentMethod;
  descripcion: string | null;
  comprobanteRuc: boolean;
  recurrente: boolean;
  estado: ExpenseStatus;
  registradoPor: { id: string; nombre: string; apellido: string | null };
  aprobadoPor: { id: string; nombre: string; apellido: string | null } | null;
  aprobadoAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpensePayload = {
  categoriaGastoId: number;
  monto: number;
  fecha: string;
  metodoPago?: ExpensePaymentMethod;
  descripcion?: string | null;
  comprobanteRuc?: boolean;
  recurrente?: boolean;
  sucursalId?: number | null;
};

export type ExpensesQuery = {
  page?: number;
  limit?: number;
  month?: number;
  year?: number;
  categoriaGastoId?: number;
  estado?: ExpenseStatus;
  search?: string;
  sucursalId?: number;
};

export type ExpensesMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  month: number;
  year: number;
  totalMes: string;
  pendientes: number;
  presupuestoTotal: string | null;
  presupuestoUso: number;
  topCategoria: {
    id: string;
    nombre: string;
    color: string;
    monto: string;
  } | null;
};

export type ExpensesResponse = {
  data: Expense[];
  meta: ExpensesMeta;
};

const basePath = "/gastos";

export const expensesApi = {
  findAll(query: ExpensesQuery = {}) {
    const params = new URLSearchParams();

    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.month) params.set("month", String(query.month));
    if (query.year) params.set("year", String(query.year));
    if (query.categoriaGastoId) {
      params.set("categoriaGastoId", String(query.categoriaGastoId));
    }
    if (query.estado) params.set("estado", query.estado);
    if (query.sucursalId) params.set("sucursalId", String(query.sucursalId));
    if (query.search?.trim()) params.set("search", query.search.trim());

    const queryString = params.toString();
    return authFetch<ExpensesResponse>(
      queryString ? `${basePath}?${queryString}` : basePath,
    );
  },

  create(payload: ExpensePayload) {
    return authFetch<Expense>(basePath, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: Partial<ExpensePayload>) {
    return authFetch<Expense>(`${basePath}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  updateStatus(id: string, estado: ExpenseStatus) {
    return authFetch<Expense>(`${basePath}/${id}/estado`, {
      method: "PATCH",
      body: JSON.stringify({ estado }),
    });
  },

  remove(id: string) {
    return authFetch<Expense>(`${basePath}/${id}`, {
      method: "DELETE",
    });
  },
};
