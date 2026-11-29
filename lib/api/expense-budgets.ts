import { authFetch } from "@/lib/api/auth-fetch";

export type ExpenseBudget = {
  id: string;
  categoriaGasto: { id: string; nombre: string; color: string };
  month: number;
  year: number;
  monto: string;
  gastado: string;
  uso: number;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseBudgetSummary = {
  month: number;
  year: number;
  totalPresupuestado: string;
  totalGastado: string;
  usoGeneral: number;
};

export type ExpenseBudgetsResponse = {
  data: ExpenseBudget[];
  summary: ExpenseBudgetSummary;
};

export type ExpenseBudgetsQuery = {
  month?: number;
  year?: number;
};

export type UpsertExpenseBudgetPayload = {
  categoriaGastoId: number;
  month: number;
  year: number;
  monto: number;
};

const basePath = "/gastos/presupuestos";

export const expenseBudgetsApi = {
  findAll(query: ExpenseBudgetsQuery = {}) {
    const params = new URLSearchParams();

    if (query.month) params.set("month", String(query.month));
    if (query.year) params.set("year", String(query.year));

    const queryString = params.toString();
    return authFetch<ExpenseBudgetsResponse>(
      queryString ? `${basePath}?${queryString}` : basePath,
    );
  },

  upsert(payload: UpsertExpenseBudgetPayload) {
    return authFetch<ExpenseBudget>(basePath, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: string, monto: number) {
    return authFetch<ExpenseBudget>(`${basePath}/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ monto }),
    });
  },

  remove(id: string) {
    return authFetch<{ deleted: boolean; id: string }>(`${basePath}/${id}`, {
      method: "DELETE",
    });
  },
};
