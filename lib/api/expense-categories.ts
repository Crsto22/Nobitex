import { authFetch } from "@/lib/api/auth-fetch";

export type ExpenseCategory = {
  id: string;
  empresaId: string;
  nombre: string;
  descripcion: string | null;
  color: string;
  presupuestoMensual: string | null;
  activo: boolean;
  gastosMes: number;
  gastadoMes: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseCategoryPayload = {
  nombre: string;
  descripcion?: string | null;
  color?: string;
  presupuestoMensual?: number | null;
  activo?: boolean;
};

export type ExpenseCategoryStatusFilter = "active" | "inactive";

export type ExpenseCategoriesQuery = {
  page?: number;
  limit?: number;
  search?: string;
  status?: ExpenseCategoryStatusFilter;
};

export type ExpenseCategoriesResponse = {
  data: ExpenseCategory[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    activeTotal: number;
    inactiveTotal: number;
    totalGastadoMes: string;
    totalGastosMes: number;
  };
};

const basePath = "/gastos/categorias";

export const expenseCategoriesApi = {
  findAll(query: ExpenseCategoriesQuery = {}) {
    const params = new URLSearchParams();

    if (query.page) {
      params.set("page", String(query.page));
    }

    if (query.limit) {
      params.set("limit", String(query.limit));
    }

    if (query.search?.trim()) {
      params.set("search", query.search.trim());
    }

    if (query.status) {
      params.set("status", query.status);
    }

    const queryString = params.toString();
    return authFetch<ExpenseCategoriesResponse>(
      queryString ? `${basePath}?${queryString}` : basePath,
    );
  },

  create(payload: ExpenseCategoryPayload) {
    return authFetch<ExpenseCategory>(basePath, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: Partial<ExpenseCategoryPayload>) {
    return authFetch<ExpenseCategory>(`${basePath}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: string) {
    return authFetch<ExpenseCategory>(`${basePath}/${id}`, {
      method: "DELETE",
    });
  },
};
