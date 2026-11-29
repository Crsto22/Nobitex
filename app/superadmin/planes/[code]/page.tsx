"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  CheckCircleIcon,
  CurrencyCircleDollarIcon,
  GaugeIcon,
  ListChecksIcon,
  MinusIcon,
  PlusIcon,
  WarningCircleIcon,
} from "@/lib/icons";

import { DashboardShell } from "@/components/DashboardShell/dashboard-shell";
import { useSystemToast } from "@/components/SystemToast/system-toast";
import {
  platformAdminApi,
  type PlatformPlanCode,
  type PlatformPlanPricing,
  type UpdatePlatformPlanLimitsPayload,
  type UpdatePlatformPlanModulesPayload,
  type UpdatePlatformPlanPricingPayload,
  type UpdatePlatformPlanTrialPayload,
} from "@/lib/api/platform-admin";
import { ApiError } from "@/lib/api/client";
import { formatCurrency } from "@/lib/intl";
import { sidebarModules } from "@/lib/navigation/sidebar-modules";
import { cn } from "@/lib/utils";

const planCodes: PlatformPlanCode[] = [
  "prueba",
  "basico",
  "impulsa",
  "emprendedor",
  "crecimiento",
  "empresarial",
];

const planColors: Record<PlatformPlanCode, string> = {
  prueba: "bg-[#2563eb]/10 text-[#2563eb]",
  basico: "bg-[#06b6d4]/10 text-[#0891b2]",
  impulsa: "bg-[#e11d48]/10 text-[#be123c]",
  emprendedor: "bg-[#10b981]/10 text-[#059669]",
  crecimiento: "bg-[#f59e0b]/10 text-[#d97706]",
  empresarial: "bg-[#8b5cf6]/10 text-[#7c3aed]",
  pos_basico: "bg-[#0ea5e9]/10 text-[#0284c7]",
  asistencias_basico: "bg-[#14b8a6]/10 text-[#0f766e]",
  asistencias_pro: "bg-[#22c55e]/10 text-[#15803d]",
  completo_emprende: "bg-[#f97316]/10 text-[#ea580c]",
  completo_empresa: "bg-[#7c3aed]/10 text-[#6d28d9]",
};

const inputClass =
  "h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-input-bg)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

const moduleGroups = [
  {
    label: "POS / Ventas",
    keys: [
      "dashboard",
      "ventas-pos",
      "caja",
      "cotizaciones",
      "clientes",
      "cuentas-cobrar",
      "historial-ventas",
      "historial-cotizaciones",
      "comprobantes",
      "nota-credito",
      "nota-debito",
      "series",
    ],
  },
  {
    label: "Gestión de Envíos",
    keys: ["entregas-pendientes", "shalom-pro"],
  },
  {
    label: "Inventario",
    keys: [
      "productos",
      "categorias",
      "marcas",
      "tallas",
      "colores",
      "stock-movimientos",
      "stock-traspasos",
      "stock-kardex",
    ],
  },
  {
    label: "Compras / GRE",
    keys: [
      "compras-ordenes",
      "compras-proveedores",
      "gre-remitente",
      "conductores",
    ],
  },
  {
    label: "Reportes",
    keys: [
      "reportes-ventas",
      "reportes-productos",
      "reportes-clientes",
      "reportes-usuarios",
    ],
  },
  {
    label: "Configuración",
    keys: [
      "sucursales",
      "usuarios",
      "empresa",
      "envios-config",
      "metodos-pago",
      "mi-cuenta",
    ],
  },
  {
    label: "Asistencias",
    keys: [
      "asistencias-dashboard",
      "asistencias-personal",
      "asistencias-marcajes",
      "asistencias-historial-marcaciones",
      "asistencias-turnos",
      "asistencias-puntos-qr",
      "asistencias-reportes",
      "asistencias-plan",
      "asistencias-configuracion",
      "asistencias-empresa",
      "asistencias-mi-cuenta",
    ],
  },
  {
    label: "Finanzas",
    keys: ["gastos", "presupuestos-gastos", "categorias-gastos"],
  },
];

const configurablePlanModules = sidebarModules.filter(
  (moduleItem) => moduleItem.key !== "plan",
);

const moduleByKey = new Map(
  configurablePlanModules.map((moduleItem) => [moduleItem.key, moduleItem]),
);

export default function EditPlanPage() {
  return (
    <Suspense fallback={<EditPlanPageFallback />}>
      <EditPlanPageContent />
    </Suspense>
  );
}

function EditPlanPageContent() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const { showToast } = useSystemToast();
  const code = params.code as PlatformPlanCode;
  const [plan, setPlan] = useState<PlatformPlanPricing | null>(null);
  const requestedTab = searchParams.get("tab");
  const [tab, setTab] = useState<"pricing" | "limits" | "modules">(
    requestedTab === "limits" || requestedTab === "modules"
      ? requestedTab
      : "pricing",
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!planCodes.includes(code)) throw new Error("Plan no encontrado");
      const catalog = await platformAdminApi.findPlanPricing();
      const selected = catalog.find((item) => item.code === code);
      if (!selected) throw new Error("Plan no encontrado");
      setPlan(selected);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo cargar el plan",
      );
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const updatePricing = async (payload: UpdatePlatformPlanPricingPayload) => {
    if (!plan || plan.code === "prueba") return;
    setSaving(true);
    try {
      await platformAdminApi.updatePlanPricing(plan.code, payload);
      await load();
      showToast({
        title: "Tarifa actualizada",
        description: `La tarifa de ${plan.name} ya está disponible.`,
        variant: "success",
      });
    } catch (requestError) {
      const changed = isConflict(requestError, "PLAN_PRICING_CHANGED");
      if (changed) await load();
      showToast({
        title: changed ? "La tarifa cambió" : "No se pudo actualizar",
        description: changed
          ? "Se recargaron los valores. Revisa y confirma nuevamente."
          : getErrorMessage(requestError),
        variant: changed ? "warning" : "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateTrial = async (payload: UpdatePlatformPlanTrialPayload) => {
    if (!plan || plan.code !== "prueba") return;
    setSaving(true);
    try {
      await platformAdminApi.updatePlanTrial(plan.code, payload);
      await load();
      showToast({
        title: "Prueba actualizada",
        description: `El plan Prueba ahora dura ${payload.trialDays} días.`,
        variant: "success",
      });
    } catch (requestError) {
      const changed = isConflict(requestError, "PLAN_TRIAL_CHANGED");
      if (changed) await load();
      showToast({
        title: changed ? "La prueba cambió" : "No se pudo actualizar",
        description: changed
          ? "Se recargaron los valores. Revisa y confirma nuevamente."
          : getErrorMessage(requestError),
        variant: changed ? "warning" : "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateLimits = async (payload: UpdatePlatformPlanLimitsPayload) => {
    if (!plan) return;
    setSaving(true);
    try {
      await platformAdminApi.updatePlanLimits(plan.code, payload);
      await load();
      showToast({
        title: "Límites actualizados",
        description: `La capacidad de ${plan.name} ya está vigente.`,
        variant: "success",
      });
    } catch (requestError) {
      const changed = isConflict(requestError, "PLAN_LIMITS_CHANGED");
      if (changed) await load();
      showToast({
        title: changed ? "Los límites cambiaron" : "No se pudo actualizar",
        description: changed
          ? "Se recargaron los valores. Revisa y confirma nuevamente."
          : getErrorMessage(requestError),
        variant: changed ? "warning" : "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateModules = async (payload: UpdatePlatformPlanModulesPayload) => {
    if (!plan) return;
    setSaving(true);
    try {
      await platformAdminApi.updatePlanModules(plan.code, payload);
      await load();
      showToast({
        title: "Módulos actualizados",
        description: `Los módulos de ${plan.name} ya están vigentes.`,
        variant: "success",
      });
    } catch (requestError) {
      const changed = isConflict(requestError, "PLAN_MODULES_CHANGED");
      if (changed) await load();
      showToast({
        title: changed ? "Los módulos cambiaron" : "No se pudo actualizar",
        description: changed
          ? "Se recargaron los valores. Revisa y confirma nuevamente."
          : getErrorMessage(requestError),
        variant: changed ? "warning" : "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      headerTitle="Editar plan"
      headerParent={{
        label: "Catálogo de planes",
        href: "/superadmin/planes",
      }}
    >
      <main className="content-scrollbar h-[calc(100dvh-4rem)] overflow-y-auto bg-[var(--color-background)] p-4 lg:px-6 lg:py-5">
        {error ? (
          <div className="rounded-[14px] bg-[#ef4444]/10 p-4 text-sm text-[#dc2626]">
            {error}
          </div>
        ) : loading || !plan ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-[14px] bg-[var(--color-card)]" />
            <div className="h-96 animate-pulse rounded-[14px] bg-[var(--color-card)]" />
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-4">
            <section className="flex flex-col gap-4 rounded-[14px] bg-[var(--color-card)] p-4 shadow-[0_2px_10px_rgba(21,25,34,0.12)] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-xl",
                    planColors[plan.code],
                  )}
                >
                  <CheckCircleIcon size={23} weight="fill" />
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-base font-circular-bold text-[var(--color-text)]">
                    {plan.name}
                  </h1>
                  <p className="text-xs text-[var(--color-muted-foreground)]">
                    {plan.code === "prueba"
                      ? `${plan.trialDays} días de prueba`
                      : `${plan.moduleKeys.length} módulos incluidos`}
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-[var(--color-input-bg)] px-4 py-2 sm:text-right">
                <p className="text-[10px] text-[var(--color-muted-foreground)]">
                  Precio mensual
                </p>
                <p className="text-lg font-circular-bold text-[var(--color-text)] text-fixed-lg">
                  {formatCurrency(plan.priceMonthly)}
                </p>
              </div>
            </section>

            <div className="grid grid-cols-3 rounded-[14px] bg-[var(--color-card)] p-1.5 shadow-[0_2px_10px_rgba(21,25,34,0.12)]">
              <TabButton
                active={tab === "pricing"}
                icon={<CurrencyCircleDollarIcon size={17} />}
                label="Tarifa"
                onClick={() => setTab("pricing")}
              />
              <TabButton
                active={tab === "limits"}
                icon={<GaugeIcon size={17} />}
                label="Límites"
                onClick={() => setTab("limits")}
              />
              <TabButton
                active={tab === "modules"}
                icon={<ListChecksIcon size={17} />}
                label="Módulos"
                onClick={() => setTab("modules")}
              />
            </div>

            {tab === "pricing" ? (
              <PricingForm
                key={`${plan.code}-${plan.priceMonthly}-${plan.monthlyDiscountPercent}-${plan.annualDiscountPercent}-${plan.trialDays}`}
                plan={plan}
                saving={saving}
                onSubmit={updatePricing}
                onTrialSubmit={updateTrial}
              />
            ) : tab === "limits" ? (
              <LimitsForm
                key={plan.limitsUpdatedAt}
                plan={plan}
                saving={saving}
                onSubmit={updateLimits}
              />
            ) : (
              <ModulesForm
                key={plan.modulesUpdatedAt}
                plan={plan}
                saving={saving}
                onSubmit={updateModules}
              />
            )}
          </div>
        )}
      </main>
    </DashboardShell>
  );
}

function EditPlanPageFallback() {
  return (
    <DashboardShell
      headerTitle="Editar plan"
      headerParent={{ label: "Catálogo de planes", href: "/superadmin/planes" }}
    >
      <main className="h-[calc(100dvh-4rem)] bg-[var(--color-background)] p-4 lg:px-6 lg:py-5">
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-24 animate-pulse rounded-[14px] bg-[var(--color-card)]" />
          <div className="h-96 animate-pulse rounded-[14px] bg-[var(--color-card)]" />
        </div>
      </main>
    </DashboardShell>
  );
}

function TabButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-circular-bold transition-colors",
        active
          ? "bg-[var(--color-primary)] text-white"
          : "text-[var(--color-muted-foreground)]",
      )}
    >
      {icon} {label}
    </button>
  );
}

function PricingForm({
  plan,
  saving,
  onSubmit,
  onTrialSubmit,
}: {
  plan: PlatformPlanPricing;
  saving: boolean;
  onSubmit: (payload: UpdatePlatformPlanPricingPayload) => Promise<void>;
  onTrialSubmit: (payload: UpdatePlatformPlanTrialPayload) => Promise<void>;
}) {
  const [trialDays, setTrialDays] = useState(String(plan.trialDays ?? 7));
  const [monthlyPrice, setMonthlyPrice] = useState(plan.priceMonthly);
  const [monthlyDiscount, setMonthlyDiscount] = useState(
    plan.monthlyDiscountPercent,
  );
  const [annualDiscount, setAnnualDiscount] = useState(
    plan.annualDiscountPercent,
  );

  const monthly = Number(monthlyPrice);
  const monthlyDiscountValue = Number(monthlyDiscount);
  const annualDiscountValue = Number(annualDiscount);
  const monthlySavings = (monthly * monthlyDiscountValue) / 100;
  const monthlyTotal = monthly - monthlySavings;
  const annualList = monthly * 12;
  const annualSavings = (annualList * annualDiscountValue) / 100;
  const annualTotal = annualList - annualSavings;
  const valid =
    Number.isFinite(monthly) &&
    monthly >= 1 &&
    monthly <= 999_999.99 &&
    Number.isFinite(monthlyDiscountValue) &&
    monthlyDiscountValue >= 0 &&
    monthlyDiscountValue <= 50 &&
    Number.isFinite(annualDiscountValue) &&
    annualDiscountValue >= 0 &&
    annualDiscountValue <= 50;

  if (plan.code === "prueba") {
    const days = Number(trialDays);
    const trialValid = Number.isInteger(days) && days >= 1 && days <= 365;
    const submitTrial = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!trialValid) return;
      void onTrialSubmit({
        trialDays: days,
        expectedUpdatedAt: plan.modulesUpdatedAt,
      });
    };

    return (
      <form
        onSubmit={submitTrial}
        className="rounded-[14px] bg-[var(--color-card)] p-5 shadow-[0_2px_10px_rgba(21,25,34,0.12)]"
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_220px] sm:items-end">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#3b82f6]/10 text-[#2563eb]">
              <CurrencyCircleDollarIcon size={21} weight="fill" />
            </span>
            <div>
              <p className="font-circular-bold text-[var(--color-text)]">
                Duración de prueba
              </p>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Se aplicará solo a empresas nuevas.
              </p>
            </div>
          </div>
          <label className="grid gap-1.5 text-sm text-[var(--color-text)]">
            <span className="font-circular-bold">Días</span>
            <input
              required
              type="number"
              min={1}
              max={365}
              step={1}
              value={trialDays}
              onChange={(event) => setTrialDays(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#3b82f6]/10 text-[#2563eb]">
              <CurrencyCircleDollarIcon size={21} weight="fill" />
            </span>
            <div>
              <p className="font-circular-bold text-[var(--color-text)]">
                Tarifa fija
              </p>
              <p className="text-xl font-circular-bold text-[var(--color-primary)]">
                S/ 0.00
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving || !trialValid}
            className="h-10 rounded-xl bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white disabled:opacity-60"
          >
            {saving ? "Guardando..." : "Guardar prueba"}
          </button>
        </div>
      </form>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid) return;
    void onSubmit({
      priceMonthly: monthly.toFixed(2),
      monthlyDiscountPercent: monthlyDiscountValue.toFixed(2),
      annualDiscountPercent: annualDiscountValue.toFixed(2),
      expectedUpdatedAt: plan.pricingUpdatedAt,
    });
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-[14px] bg-[var(--color-card)] p-5 shadow-[0_2px_10px_rgba(21,25,34,0.12)]"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="grid gap-1.5 text-sm text-[var(--color-text)]">
          <span className="font-circular-bold">Precio mensual (S/)</span>
          <input
            required
            inputMode="decimal"
            value={monthlyPrice}
            onChange={(event) => setMonthlyPrice(event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="grid gap-1.5 text-sm text-[var(--color-text)]">
          <span className="font-circular-bold">Descuento 1 mes (%)</span>
          <input
            required
            inputMode="decimal"
            value={monthlyDiscount}
            onChange={(event) => setMonthlyDiscount(event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="grid gap-1.5 text-sm text-[var(--color-text)]">
          <span className="font-circular-bold">Descuento anual (%)</span>
          <input
            required
            inputMode="decimal"
            value={annualDiscount}
            onChange={(event) => setAnnualDiscount(event.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      <div className="mt-5 grid gap-3 rounded-xl bg-[var(--color-input-bg)] p-4 sm:grid-cols-3">
        <Amount label="Total por 1 mes" value={monthlyTotal} strong />
        <Amount label="Ahorro mensual" value={monthlySavings} success />
        <Amount label="Precio anual" value={annualList} />
        <Amount label="Ahorro anual" value={annualSavings} success />
        <Amount label="Total anual" value={annualTotal} strong />
        <Amount label="Equivalente mensual" value={annualTotal / 12} strong />
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={saving || !valid}
          className="h-10 rounded-xl bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white disabled:opacity-60"
        >
          {saving ? "Guardando..." : "Guardar tarifa"}
        </button>
      </div>
    </form>
  );
}

function LimitsForm({
  plan,
  saving,
  onSubmit,
}: {
  plan: PlatformPlanPricing;
  saving: boolean;
  onSubmit: (payload: UpdatePlatformPlanLimitsPayload) => Promise<void>;
}) {
  const [values, setValues] = useState({
    users: String(plan.limits.users),
    branches: String(plan.limits.branches),
    warehouses: String(plan.limits.warehouses ?? 5),
    products: String(plan.limits.products),
    variants: String(plan.limits.variants),
    documents: String(plan.limits.documents),
    documentQueries: String(plan.limits.documentQueries),
    storageMb: String(plan.limits.storageBytes / (1024 * 1024)),
    attendanceEmployees: String(plan.limits.attendanceEmployees),
    attendanceQrPoints: String(plan.limits.attendanceQrPoints),
  });
  const [warehousesUnlimited, setWarehousesUnlimited] = useState(
    plan.limits.warehouses === null,
  );
  const fields = [
    ["users", "Usuarios", 1, 1_000_000, 1],
    ["branches", "Sucursales", 1, 1_000_000, 1],
    ["warehouses", "Almacenes", 0, 1_000_000, 1],
    ["products", "Productos", 0, 1_000_000_000, 50],
    ["variants", "Variantes", 0, 1_000_000_000, 100],
    ["documents", "Comprobantes", 0, 1_000_000_000, 50],
    ["documentQueries", "Consultas DNI/RUC", 0, 1_000_000_000, 50],
    ["storageMb", "Almacenamiento (MB)", 0, 953_674_316, 100],
  ] as const;
  const parsed = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, Number(value)]),
  ) as Record<keyof typeof values, number>;
  const valid = fields.every(
    ([key, , min, max]) =>
      (key === "warehouses" && warehousesUnlimited) ||
      (Number.isInteger(parsed[key]) &&
        parsed[key] >= min &&
        parsed[key] <= max),
  );

  const setFieldValue = (
    key: keyof typeof values,
    value: number,
    min: number,
    max: number,
  ) => {
    setValues((current) => ({
      ...current,
      [key]: String(Math.min(max, Math.max(min, Math.round(value)))),
    }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid) return;
    void onSubmit({
      users: parsed.users,
      branches: parsed.branches,
      warehouses: warehousesUnlimited ? null : parsed.warehouses,
      products: parsed.products,
      variants: parsed.variants,
      documents: parsed.documents,
      documentQueries: parsed.documentQueries,
      storageBytes: parsed.storageMb * 1024 * 1024,
      attendanceEmployees: parsed.attendanceEmployees,
      attendanceQrPoints: parsed.attendanceQrPoints,
      expectedUpdatedAt: plan.limitsUpdatedAt,
    });
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-[14px] bg-[var(--color-card)] p-5 shadow-[0_2px_10px_rgba(21,25,34,0.12)]"
    >
      <div className="mb-5 flex gap-3 rounded-xl bg-[#f59e0b]/10 p-3 text-sm text-[var(--color-text)]">
        <WarningCircleIcon
          size={20}
          weight="fill"
          className="shrink-0 text-[#d97706]"
        />
        Los cambios se aplican inmediatamente a todas las empresas del plan.
      </div>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-[var(--color-input-bg)] p-3">
        <span className="text-sm font-circular-bold text-[var(--color-text)]">
          Capacidad de almacenes
        </span>
        <div className="flex rounded-xl bg-[var(--color-card)] p-1">
          {[
            { label: "Limitado", value: false },
            { label: "Ilimitado", value: true },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setWarehousesUnlimited(option.value)}
              className={cn(
                "h-8 rounded-lg px-3 text-xs font-circular-bold",
                warehousesUnlimited === option.value
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-muted-foreground)]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(([key, label, min, max, step]) => {
          const current = Number.isFinite(parsed[key]) ? parsed[key] : min;
          const disabled = key === "warehouses" && warehousesUnlimited;
          return (
            <article
              key={key}
              className="rounded-xl bg-[var(--color-input-bg)] p-3"
            >
              <label
                htmlFor={`limit-${key}`}
                className="text-sm font-circular-bold text-[var(--color-text)]"
              >
                {label}
              </label>
              <div className="mt-3 grid grid-cols-[40px_minmax(0,1fr)_40px] gap-2">
                <button
                  type="button"
                  title={`Reducir ${label}`}
                  aria-label={`Reducir ${label}`}
                  disabled={disabled || current <= min}
                  onClick={() => setFieldValue(key, current - step, min, max)}
                  className="grid h-10 place-items-center rounded-xl bg-[var(--color-card)] text-[var(--color-primary)] shadow-sm disabled:opacity-40"
                >
                  <MinusIcon size={17} weight="bold" />
                </button>
                <input
                  id={`limit-${key}`}
                  type="number"
                  min={min}
                  max={max}
                  step={step}
                  required={!disabled}
                  disabled={disabled}
                  value={disabled ? "" : values[key]}
                  placeholder={disabled ? "Ilimitado" : undefined}
                  onChange={(event) =>
                    setValues((state) => ({
                      ...state,
                      [key]: event.target.value,
                    }))
                  }
                  className="h-10 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-2 text-center text-sm font-circular-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
                <button
                  type="button"
                  title={`Aumentar ${label}`}
                  aria-label={`Aumentar ${label}`}
                  disabled={disabled || current >= max}
                  onClick={() => setFieldValue(key, current + step, min, max)}
                  className="grid h-10 place-items-center rounded-xl bg-[var(--color-primary)] text-white shadow-sm disabled:opacity-40"
                >
                  <PlusIcon size={17} weight="bold" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={saving || !valid}
          className="h-10 rounded-xl bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white disabled:opacity-60"
        >
          {saving ? "Guardando..." : "Guardar límites"}
        </button>
      </div>
    </form>
  );
}

function ModulesForm({
  plan,
  saving,
  onSubmit,
}: {
  plan: PlatformPlanPricing;
  saving: boolean;
  onSubmit: (payload: UpdatePlatformPlanModulesPayload) => Promise<void>;
}) {
  const [selected, setSelected] = useState(
    () => new Set(plan.moduleKeys.filter((key) => moduleByKey.has(key))),
  );
  const enabledCount = selected.size;

  const setGroup = (keys: string[], enabled: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      keys.forEach((key) => {
        if (!moduleByKey.has(key)) return;
        if (enabled) next.add(key);
        else next.delete(key);
      });
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit({
      moduleKeys: Array.from(selected),
      expectedUpdatedAt: plan.modulesUpdatedAt,
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-[14px] bg-[var(--color-card)] p-5 shadow-[0_2px_10px_rgba(21,25,34,0.12)]"
    >
      <div className="flex flex-col gap-3 rounded-xl bg-[var(--color-input-bg)] p-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-circular-bold text-[var(--color-text)]">
            {enabledCount} módulos incluidos
          </p>
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Estos módulos quedan disponibles para las empresas de este plan.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setSelected(
                new Set(configurablePlanModules.map((item) => item.key)),
              )
            }
            className="h-9 rounded-xl bg-[var(--color-card)] px-3 text-xs font-circular-bold text-[var(--color-primary)]"
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="h-9 rounded-xl bg-[var(--color-card)] px-3 text-xs font-circular-bold text-[var(--color-muted-foreground)]"
          >
            Limpiar
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {moduleGroups.map((group) => {
          const modules = group.keys.flatMap((key) => {
            const moduleItem = moduleByKey.get(key);
            return moduleItem ? [moduleItem] : [];
          });
          const allSelected = modules.every((moduleItem) =>
            selected.has(moduleItem.key),
          );
          return (
            <section
              key={group.label}
              className="rounded-xl bg-[var(--color-input-bg)] p-3"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-circular-bold text-[var(--color-text)]">
                  {group.label}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setGroup(
                      modules.map((moduleItem) => moduleItem.key),
                      !allSelected,
                    )
                  }
                  className="h-8 rounded-lg bg-[var(--color-card)] px-3 text-xs font-circular-bold text-[var(--color-primary)]"
                >
                  {allSelected ? "Quitar" : "Agregar"}
                </button>
              </div>
              {group.label === "Asistencias" ? (
                <p className="mb-3 rounded-lg bg-[#f59e0b]/10 px-3 py-2 text-xs text-[var(--color-muted-foreground)]">
                  Estos módulos solo estarán disponibles cuando la empresa tenga
                  una suscripción de Asistencias vigente.
                </p>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-2">
                {modules.map((moduleItem) => (
                  <label
                    key={moduleItem.key}
                    className="flex min-h-11 items-center gap-3 rounded-lg bg-[var(--color-card)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(moduleItem.key)}
                      onChange={(event) => {
                        setSelected((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(moduleItem.key);
                          else next.delete(moduleItem.key);
                          return next;
                        });
                      }}
                      className="size-4 accent-[var(--color-primary)]"
                    />
                    <span className="min-w-0 truncate">{moduleItem.label}</span>
                  </label>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-xl bg-[var(--color-primary)] px-5 text-sm font-circular-bold text-white disabled:opacity-60"
        >
          {saving ? "Guardando..." : "Guardar módulos"}
        </button>
      </div>
    </form>
  );
}

function Amount({
  label,
  value,
  strong,
  success,
}: {
  label: string;
  value: number;
  strong?: boolean;
  success?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-[var(--color-muted-foreground)]">{label}</p>
      <p
        className={cn(
          "mt-1 text-sm text-[var(--color-text)]",
          strong && "font-circular-bold",
          success && "font-circular-bold text-[#059669]",
        )}
      >
        {formatCurrency(String(Number.isFinite(value) ? value : 0))}
      </p>
    </div>
  );
}

function isConflict(error: unknown, code: string) {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    (error.body as { code?: string } | null)?.code === code
  );
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "No se pudo completar la solicitud.";
}
