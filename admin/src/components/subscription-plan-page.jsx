import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const PLAN_ENDPOINT = "/admin/subscription-plans";
const standardPairs = [
  { id: "basic", monthlyKey: "WHOLESALER_MONTHLY", yearlyKey: "WHOLESALER_ANNUAL" },
  { id: "medium", monthlyKey: "WHOLESALER_MEDIUM_MONTHLY", yearlyKey: "WHOLESALER_MEDIUM_YEARLY" },
  { id: "pro", monthlyKey: "WHOLESALER_499", yearlyKey: "WHOLESALER_PRO_YEARLY" },
];
const emptyAnalytics = {
  totalActiveSubscribers: 0,
  monthlyActiveSubscriptions: 0,
  yearlyActiveSubscriptions: 0,
  totalMonthlyRevenue: 0,
  totalYearlyRevenue: 0,
  expiredSubscriptions: 0,
  cancelledSubscriptions: 0,
};

const identifier = (value) => String(value?._id || value?.id || value || "");
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const date = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const periodName = (period) => (period === "YEARLY" ? "Yearly" : "Monthly");
const statusClass = (status) => {
  if (status === "ACTIVE") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "EXPIRED") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "CANCELLED") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
};

function makeDraft(plan) {
  return {
    ...plan,
    price: String(plan.price ?? ""),
    salesLimit: plan.salesLimit == null ? "" : String(plan.salesLimit),
    commissionPercentage: plan.commissionPercentage == null ? "" : String(plan.commissionPercentage),
    features: (plan.features || []).map((feature, index) => ({
      ...feature,
      title: feature.title || "",
      enabled: feature.enabled !== false,
      order: feature.order ?? index,
    })),
  };
}

function makeGroups(plans) {
  const usedKeys = new Set();
  const pairs = standardPairs.flatMap((pair) => {
    const variants = [plans.find((plan) => plan.key === pair.monthlyKey), plans.find((plan) => plan.key === pair.yearlyKey)].filter(Boolean);
    variants.forEach((plan) => usedKeys.add(plan.key));
    return variants.length ? [{ id: pair.id, plans: variants }] : [];
  });
  const custom = plans
    .filter((plan) => !usedKeys.has(plan.key))
    .map((plan) => ({ id: identifier(plan), plans: [plan] }));
  return [...pairs, ...custom].sort((a, b) => {
    const order = (group) => Math.min(...group.plans.map((plan) => Number(plan.order ?? 0)));
    return order(a) - order(b);
  });
}

function Field({ label, children, className = "" }) {
  return <div className={`space-y-1.5 ${className}`}><Label>{label}</Label>{children}</div>;
}

function SummaryCard({ title, value, note, icon: Icon }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
          {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        </div>
        <span className="rounded-lg border bg-slate-50 p-2 text-slate-600"><Icon className="size-4" /></span>
      </CardContent>
    </Card>
  );
}

function PlanVariantEditor({ draft, onChange, onDelete, saving }) {
  const isCustomPlan = draft.key?.startsWith("PLAN_");
  const updateFeature = (index, changes) => onChange({
    ...draft,
    features: draft.features.map((feature, featureIndex) => featureIndex === index ? { ...feature, ...changes } : feature),
  });
  const moveFeature = (index, direction) => {
    const next = [...draft.features];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...draft, features: next });
  };

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{periodName(draft.billingPeriod)} plan</h3>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={Boolean(draft.isActive)} onChange={(event) => onChange({ ...draft, isActive: event.target.checked })} disabled={saving || (!isCustomPlan && draft.isActive)} />
            Available
          </label>
          {isCustomPlan && <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${draft.name}`} onClick={onDelete} disabled={saving}><Trash2 className="size-4 text-destructive" /></Button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Plan name"><Input value={draft.name || ""} onChange={(event) => onChange({ ...draft, name: event.target.value })} disabled={saving} /></Field>
        <Field label="Price (₹)"><Input type="number" min="0" step="0.01" value={draft.price} onChange={(event) => onChange({ ...draft, price: event.target.value })} disabled={saving} /></Field>
        <Field label="Sales limit"><Input type="number" min="0" step="1" placeholder="Unlimited" value={draft.salesLimit} onChange={(event) => onChange({ ...draft, salesLimit: event.target.value })} disabled={saving} /></Field>
        <Field label="Commission display (%)"><Input type="number" min="0" max="100" step="0.01" placeholder="Not set" value={draft.commissionPercentage} onChange={(event) => onChange({ ...draft, commissionPercentage: event.target.value })} disabled={saving} /></Field>
        <Field label="Description"><Input value={draft.description || ""} onChange={(event) => onChange({ ...draft, description: event.target.value })} disabled={saving} /></Field>
        <Field label="Tax note"><Input value={draft.taxNote || ""} onChange={(event) => onChange({ ...draft, taxNote: event.target.value })} disabled={saving} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.recommended)} onChange={(event) => onChange({ ...draft, recommended: event.target.checked })} disabled={saving} />Recommended</label>
      <div className="space-y-2">
        <div className="flex items-center justify-between"><Label>Benefits</Label><Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...draft, features: [...draft.features, { title: "", enabled: true, order: draft.features.length }] })} disabled={saving}><Plus className="mr-1 size-3.5" />Add benefit</Button></div>
        {draft.features.map((feature, index) => (
          <div className="flex items-center gap-2" key={`${feature._id || "benefit"}-${index}`}>
            <input aria-label="Benefit enabled" type="checkbox" checked={Boolean(feature.enabled)} onChange={(event) => updateFeature(index, { enabled: event.target.checked })} disabled={saving} />
            <Input aria-label="Benefit text" value={feature.title} onChange={(event) => updateFeature(index, { title: event.target.value })} disabled={saving} />
            <Button type="button" variant="ghost" size="icon" aria-label="Move benefit up" onClick={() => moveFeature(index, -1)} disabled={saving || index === 0}><ArrowUp className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Move benefit down" onClick={() => moveFeature(index, 1)} disabled={saving || index === draft.features.length - 1}><ArrowDown className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Remove benefit" onClick={() => onChange({ ...draft, features: draft.features.filter((_, featureIndex) => featureIndex !== index) })} disabled={saving}><X className="size-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function SubscriptionPlanPage() {
  const [plans, setPlans] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [analytics, setAnalytics] = useState(emptyAnalytics);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [creating, setCreating] = useState(false);
  const [newPlan, setNewPlan] = useState({ name: "", price: "", billingPeriod: "MONTHLY", description: "", salesLimit: "", commissionPercentage: "" });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [selectedSubscriber, setSelectedSubscriber] = useState(null);
  const [subscriberDetails, setSubscriberDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiGet(PLAN_ENDPOINT);
      setPlans(result.plans || []);
      setSubscribers(result.subscribers || []);
      setPendingPayments(result.pendingApprovals || []);
      setAnalytics({
        ...emptyAnalytics,
        ...result.analytics,
        totalMonthlyRevenue: result.analytics?.totalMonthlySubscriptionRevenue || 0,
        totalYearlyRevenue: result.analytics?.totalYearlySubscriptionRevenue || 0,
      });
    } catch (requestError) {
      setError(requestError.message || "Unable to load subscription data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPlans(); }, [loadPlans]);

  const groups = useMemo(() => makeGroups(plans), [plans]);
  const filteredSubscribers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return subscribers.filter((subscriber) => {
      const name = subscriber.wholesaler?.businessName || subscriber.user?.name || "";
      const matchesSearch = !query || [name, subscriber.user?.name, subscriber.user?.phone, subscriber.user?.mobileNumber, subscriber.user?.email]
        .some((value) => String(value || "").toLowerCase().includes(query));
      const matchesStatus = statusFilter === "ALL" || subscriber.status === statusFilter;
      const matchesPeriod = periodFilter === "ALL" || subscriber.billingPeriod === periodFilter;
      return matchesSearch && matchesStatus && matchesPeriod;
    });
  }, [subscribers, search, statusFilter, periodFilter]);

  const openEditor = (group) => {
    setEditing(group);
    setDrafts(Object.fromEntries(group.plans.map((plan) => [identifier(plan), makeDraft(plan)])));
    setError("");
  };

  const saveGroup = async () => {
    if (!editing) return;
    setSaving(true);
    setError("");
    try {
      for (const plan of editing.plans) {
        const draft = drafts[identifier(plan)];
        const payload = {
          name: draft.name.trim(),
          price: Number(draft.price),
          billingPeriod: draft.billingPeriod,
          description: draft.description || "",
          taxNote: draft.taxNote || "",
          isActive: Boolean(draft.isActive),
          recommended: Boolean(draft.recommended),
          salesLimit: draft.salesLimit === "" ? null : Number(draft.salesLimit),
          commissionPercentage: draft.commissionPercentage === "" ? null : Number(draft.commissionPercentage),
          features: draft.features.map((feature, order) => ({
            title: feature.title.trim(),
            enabled: Boolean(feature.enabled),
            order,
          })).filter((feature) => feature.title),
        };
        if (!payload.name || !Number.isFinite(payload.price) || payload.price < 0) {
          throw new Error("Enter a plan name and a valid non-negative price.");
        }
        const result = await apiPut(`${PLAN_ENDPOINT}/${identifier(plan)}`, payload);
        const saved = result.plan || result;
        setPlans((current) => current.map((item) => identifier(item) === identifier(plan) ? saved : item));
      }
      setEditing(null);
    } catch (requestError) {
      setError(requestError.message || "Unable to save plan changes. Check which plans were saved before retrying.");
    } finally {
      setSaving(false);
    }
  };

  const createPlan = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...newPlan,
        price: Number(newPlan.price),
        salesLimit: newPlan.salesLimit === "" ? null : Number(newPlan.salesLimit),
        commissionPercentage: newPlan.commissionPercentage === "" ? null : Number(newPlan.commissionPercentage),
      };
      const result = await apiPost(PLAN_ENDPOINT, payload);
      const created = result.plan || result;
      setPlans((current) => [...current, created]);
      setNewPlan({ name: "", price: "", billingPeriod: "MONTHLY", description: "", salesLimit: "", commissionPercentage: "" });
      setCreating(false);
    } catch (requestError) {
      setError(requestError.message || "Unable to create the plan.");
    } finally {
      setSaving(false);
    }
  };

  const deletePlan = async (plan) => {
    if (!window.confirm(`Delete ${plan.name}?`)) return;
    setSaving(true);
    setError("");
    try {
      await apiDelete(`${PLAN_ENDPOINT}/${identifier(plan)}`);
      setPlans((current) => current.filter((item) => identifier(item) !== identifier(plan)));
      const remaining = editing?.plans.filter((item) => identifier(item) !== identifier(plan)) || [];
      if (!remaining.length) setEditing(null);
      else {
        setEditing({ ...editing, plans: remaining });
        setDrafts((current) => {
          const next = { ...current };
          delete next[identifier(plan)];
          return next;
        });
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to delete the plan.");
    } finally {
      setSaving(false);
    }
  };

  const moveGroup = async (group, direction) => {
    const ordered = [...groups];
    const currentIndex = ordered.findIndex((item) => item.id === group.id);
    const targetIndex = currentIndex + direction;
    if (targetIndex < 0 || targetIndex >= ordered.length) return;
    [ordered[currentIndex], ordered[targetIndex]] = [ordered[targetIndex], ordered[currentIndex]];
    try {
      const planIds = ordered.flatMap((item) => item.plans.map(identifier));
      const result = await apiPatch(`${PLAN_ENDPOINT}/reorder`, { planIds });
      setPlans(result.plans || plans);
    } catch (requestError) {
      setError(requestError.message || "Unable to reorder plans.");
    }
  };

  const approvePayment = async (paymentId) => {
    setSaving(true);
    setError("");
    try {
      await apiPost(`${PLAN_ENDPOINT}/payments/${paymentId}/approve`, {});
      await loadPlans();
    } catch (requestError) {
      setError(requestError.message || "Unable to approve payment.");
    } finally {
      setSaving(false);
    }
  };

  const openSubscriber = async (subscriber) => {
    const userId = identifier(subscriber.user);
    if (!userId) {
      setDetailsError("Wholesaler account information is unavailable.");
      setSelectedSubscriber(subscriber);
      return;
    }
    setSelectedSubscriber(subscriber);
    setSubscriberDetails(null);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const result = await apiGet(`${PLAN_ENDPOINT}/subscribers/${encodeURIComponent(userId)}`);
      setSubscriberDetails(result.subscriber || result);
    } catch (requestError) {
      setDetailsError(requestError.message || "Unable to load subscriber details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setSelectedSubscriber(null);
    setSubscriberDetails(null);
    setDetailsError("");
  };

  const subscriberName = (subscriber) => subscriber.wholesaler?.businessName || subscriber.user?.name || "Wholesaler";
  const labelValue = (label, value) => value == null || value === "" ? null : (
    <div key={label} className="rounded-lg border bg-white p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-medium">{String(value)}</p>
    </div>
  );

  if (loading) return <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading subscriptions...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight">Subscription Management</h1><p className="mt-1 text-sm text-muted-foreground">Manage plans, subscribers, billing, and payment approvals.</p></div>
        <Button onClick={() => setCreating(true)}><Plus className="mr-2 size-4" />Create plan</Button>
      </div>
      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="space-y-3">
        <div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">Subscription plans</h2><p className="text-sm text-muted-foreground">Current database pricing and included benefits.</p></div><span className="text-xs text-muted-foreground">{plans.length} plans</span></div>
        {groups.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group, index) => {
            const variants = group.plans;
            const titleSource = variants.find((plan) => plan.billingPeriod === "MONTHLY") || variants[0];
            const title = titleSource.name.replace(/\s+(monthly|yearly|annual)$/i, "");
            const features = [...new Map(variants.flatMap((plan) => (plan.features || []).filter((item) => item.enabled !== false).map((item) => [item.title.toLowerCase(), item]))).values()];
            return (
              <Card key={group.id} className="border-slate-200 shadow-sm">
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><CardTitle className="text-base">{title}</CardTitle><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{titleSource.description || "Subscription plan"}</p></div>
                    <Badge variant="outline" className={variants.some((plan) => plan.isActive) ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-500"}>{variants.some((plan) => plan.isActive) ? "Available" : "Inactive"}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {variants.map((plan) => <div key={identifier(plan)} className="rounded-lg border bg-slate-50 p-3"><p className="text-[10.5px] text-muted-foreground">{periodName(plan.billingPeriod)}</p><p className="mt-1 text-lg font-semibold">{money(plan.price)}<span className="ml-1 text-xs font-normal text-muted-foreground">/{plan.billingPeriod === "YEARLY" ? "yr" : "mo"}</span></p></div>)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <p className="text-muted-foreground">Sales limit</p><p className="text-right font-medium">{variants.map((plan) => `${periodName(plan.billingPeriod)}: ${plan.salesLimit ?? "Unlimited"}`).join(" · ")}</p>
                    <p className="text-muted-foreground" title="Display-only metadata; it does not change order settlement.">Commission display</p><p className="text-right font-medium">{variants.map((plan) => `${periodName(plan.billingPeriod)}: ${plan.commissionPercentage == null ? "—" : `${plan.commissionPercentage}%`}`).join(" · ")}</p>
                  </div>
                  <div className="border-t pt-3">
                    <p className="mb-2 text-xs font-medium">Benefits ({features.length})</p>
                    {features.length ? <ul className="space-y-1.5">{features.slice(0, 3).map((feature) => <li key={feature.title} className="flex items-start gap-2 text-xs text-muted-foreground"><Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />{feature.title}</li>)}</ul> : <p className="text-xs text-muted-foreground">No benefits configured.</p>}
                    {features.length > 3 && <p className="mt-1 text-xs text-muted-foreground">+{features.length - 3} more</p>}
                  </div>
                  <div className="flex justify-between border-t pt-3">
                    <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="Move plan group up" onClick={() => moveGroup(group, -1)} disabled={index === 0}><ArrowUp className="size-4" /></Button><Button variant="ghost" size="icon" aria-label="Move plan group down" onClick={() => moveGroup(group, 1)} disabled={index === groups.length - 1}><ArrowDown className="size-4" /></Button></div>
                    <Button size="sm" variant="outline" onClick={() => openEditor(group)}><Pencil className="mr-2 size-3.5" />Edit plan</Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div> : <Card><CardContent className="p-6 text-sm text-muted-foreground">No subscription plans are configured.</CardContent></Card>}
      </section>

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Subscription analytics</h2><p className="text-sm text-muted-foreground">Calculated from current subscription records and configured billing periods.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard title="Active subscribers" value={analytics.totalActiveSubscribers} icon={Users} />
          <SummaryCard title="Monthly active" value={analytics.monthlyActiveSubscriptions} icon={Users} />
          <SummaryCard title="Yearly active" value={analytics.yearlyActiveSubscriptions} icon={Users} />
          <SummaryCard title="Monthly revenue" value={money(analytics.totalMonthlyRevenue)} note="Active monthly subscriptions" icon={Users} />
          <SummaryCard title="Yearly revenue" value={money(analytics.totalYearlyRevenue)} note="Active yearly subscriptions" icon={Users} />
          <SummaryCard title="Expired" value={analytics.expiredSubscriptions} icon={Users} />
          <SummaryCard title="Cancelled" value={analytics.cancelledSubscriptions} icon={Users} />
        </div>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Subscribers</h2><p className="text-sm text-muted-foreground">Search, filter, and review subscription usage and billing details.</p></div>
        <Card className="overflow-hidden border-slate-200 shadow-sm">
          <div className="flex flex-col gap-3 border-b p-4 lg:flex-row">
            <div className="relative min-w-56 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search business, wholesaler, or mobile" className="pl-9" /></div>
            <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-full lg:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All subscriptions</SelectItem><SelectItem value="ACTIVE">Active</SelectItem><SelectItem value="EXPIRED">Expired</SelectItem><SelectItem value="CANCELLED">Cancelled</SelectItem></SelectContent></Select>
            <Select value={periodFilter} onValueChange={setPeriodFilter}><SelectTrigger className="w-full lg:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All billing</SelectItem><SelectItem value="MONTHLY">Monthly plans</SelectItem><SelectItem value="YEARLY">Yearly plans</SelectItem></SelectContent></Select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1500px] text-left text-xs">
              <thead className="bg-slate-50 text-muted-foreground"><tr>{["Wholesaler / Business", "Owner", "Mobile", "Plan", "Billing", "Amount", "Start date", "Expiry / renewal", "Status", "Sales limit", "Sales used", "Remaining", "Commission % (display only)", "Action"].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-3 font-medium">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">
                {filteredSubscribers.map((subscriber) => <tr key={identifier(subscriber.user)} className="hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-medium">{subscriberName(subscriber)}</td>
                  <td className="px-3 py-3">{subscriber.wholesaler?.ownerName || subscriber.user?.name || "—"}</td>
                  <td className="px-3 py-3">{subscriber.user?.phone || subscriber.user?.mobileNumber || "—"}</td>
                  <td className="px-3 py-3">{subscriber.plan?.name || subscriber.planName || subscriber.planId?.name || "—"}</td>
                  <td className="px-3 py-3">{periodName(subscriber.billingPeriod)}</td>
                  <td className="px-3 py-3">{money(subscriber.amount)}</td>
                  <td className="px-3 py-3">{date(subscriber.startedAt)}</td>
                  <td className="px-3 py-3">{date(subscriber.renewalDate)}</td>
                  <td className="px-3 py-3"><Badge variant="outline" className={statusClass(subscriber.status)}>{subscriber.status}</Badge></td>
                  <td className="px-3 py-3">{subscriber.salesLimit ?? "Unlimited"}</td>
                  <td className="px-3 py-3">{subscriber.salesUsed ?? 0}</td>
                  <td className="px-3 py-3">{subscriber.remainingSalesLimit ?? (subscriber.salesLimit == null ? "Unlimited" : 0)}</td>
                  <td className="px-3 py-3">{subscriber.commissionPercentage == null ? "—" : `${subscriber.commissionPercentage}%`}</td>
                  <td className="px-3 py-3"><Button size="sm" variant="outline" onClick={() => openSubscriber(subscriber)}><Eye className="mr-1.5 size-3.5" />View details</Button></td>
                </tr>)}
                {!filteredSubscribers.length && <tr><td colSpan="14" className="px-4 py-10 text-center text-muted-foreground">No subscribers match the selected filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="border-t px-4 py-3 text-xs text-muted-foreground">Showing {filteredSubscribers.length} of {subscribers.length} subscription records</div>
        </Card>
      </section>

      {pendingPayments.length > 0 && <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Payment approvals</h2><p className="text-sm text-muted-foreground">Review offline subscription payment submissions.</p></div>
        <Card className="overflow-x-auto border-slate-200 shadow-sm"><table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted-foreground"><tr>{["Wholesaler", "Plan", "Amount", "Reference", "Submitted", "Action"].map((heading) => <th key={heading} className="px-4 py-3 font-medium">{heading}</th>)}</tr></thead>
          <tbody className="divide-y">{pendingPayments.map((payment) => <tr key={identifier(payment)}><td className="px-4 py-3">{payment.wholesaler?.businessName || payment.user?.name || "—"}</td><td className="px-4 py-3">{payment.planName || "—"}</td><td className="px-4 py-3">{money(payment.amount)}</td><td className="px-4 py-3">{payment.transactionId || payment.reference || payment.razorpayPaymentId || "—"}</td><td className="px-4 py-3">{date(payment.createdAt)}</td><td className="px-4 py-3"><Button size="sm" onClick={() => approvePayment(identifier(payment))} disabled={saving}><Check className="mr-1.5 size-4" />Approve</Button></td></tr>)}</tbody>
        </table></Card>
      </section>}

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && !saving && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Edit subscription plan</DialogTitle><DialogDescription>Save plan changes to the database. Existing payment records are not changed.</DialogDescription></DialogHeader>
          <div className="space-y-4">{editing?.plans.map((plan) => <PlanVariantEditor key={identifier(plan)} draft={drafts[identifier(plan)]} saving={saving} onChange={(draft) => setDrafts((current) => ({ ...current, [identifier(plan)]: draft }))} onDelete={() => deletePlan(plan)} />)}</div>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button><Button onClick={saveGroup} disabled={saving}>{saving ? "Saving..." : "Save changes"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={creating} onOpenChange={(open) => !saving && setCreating(open)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create subscription plan</DialogTitle><DialogDescription>Add a custom monthly or yearly plan.</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={createPlan}>
            <Field label="Plan name"><Input required value={newPlan.name} onChange={(event) => setNewPlan((current) => ({ ...current, name: event.target.value }))} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Price (₹)"><Input required type="number" min="0" step="0.01" value={newPlan.price} onChange={(event) => setNewPlan((current) => ({ ...current, price: event.target.value }))} /></Field>
              <Field label="Billing period"><Select value={newPlan.billingPeriod} onValueChange={(value) => setNewPlan((current) => ({ ...current, billingPeriod: value }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="MONTHLY">Monthly</SelectItem><SelectItem value="YEARLY">Yearly</SelectItem></SelectContent></Select></Field>
              <Field label="Sales limit"><Input type="number" min="0" step="1" value={newPlan.salesLimit} onChange={(event) => setNewPlan((current) => ({ ...current, salesLimit: event.target.value }))} placeholder="Unlimited" /></Field>
              <Field label="Commission display (%)"><Input type="number" min="0" max="100" step="0.01" value={newPlan.commissionPercentage} onChange={(event) => setNewPlan((current) => ({ ...current, commissionPercentage: event.target.value }))} placeholder="Not set" /></Field>
            </div>
            <Field label="Description"><Textarea value={newPlan.description} onChange={(event) => setNewPlan((current) => ({ ...current, description: event.target.value }))} /></Field>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setCreating(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create plan"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedSubscriber)} onOpenChange={(open) => !open && closeDetails()}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader><DialogTitle>{subscriberDetails?.wholesaler?.businessName || subscriberName(selectedSubscriber || {})}</DialogTitle><DialogDescription>Wholesaler profile, current subscription, sales usage, and payment history.</DialogDescription></DialogHeader>
          {detailsLoading && <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading subscriber details...</div>}
          {detailsError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{detailsError}</p>}
          {subscriberDetails && !detailsLoading && <div className="space-y-5">
            <section><h3 className="mb-2 font-semibold">Wholesaler information</h3><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                labelValue("Business name", subscriberDetails.wholesaler?.businessName),
                labelValue("Owner", subscriberDetails.wholesaler?.ownerName || subscriberDetails.user?.name),
                labelValue("Mobile", subscriberDetails.user?.phone || subscriberDetails.user?.mobileNumber),
                labelValue("Email", subscriberDetails.user?.email),
                labelValue("Business type", subscriberDetails.wholesaler?.businessType),
                labelValue("GST number", subscriberDetails.wholesaler?.gstNumber || subscriberDetails.wholesaler?.gstin),
                labelValue("PAN", subscriberDetails.wholesaler?.panNumber || subscriberDetails.wholesaler?.pan),
                labelValue("Registration number", subscriberDetails.wholesaler?.registrationNumber),
                labelValue("Business category", subscriberDetails.wholesaler?.businessCategory),
                labelValue("GST status", subscriberDetails.wholesaler?.gstStatus),
                labelValue("KYC status", subscriberDetails.wholesaler?.kycStatus),
                labelValue("Address", [
                  subscriberDetails.wholesaler?.address?.street,
                  subscriberDetails.wholesaler?.address?.city,
                  subscriberDetails.wholesaler?.address?.state,
                  subscriberDetails.wholesaler?.address?.pincode,
                  subscriberDetails.wholesaler?.address?.country,
                ].filter(Boolean).join(", ")),
              ].filter(Boolean)}
            </div></section>
            <section><h3 className="mb-2 font-semibold">Current subscription</h3><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                labelValue("Plan", subscriberDetails.plan?.name || subscriberDetails.subscription?.planName),
                labelValue("Status", subscriberDetails.subscription?.status),
                labelValue("Billing", periodName(subscriberDetails.subscription?.billingPeriod)),
                labelValue("Amount", money(subscriberDetails.subscription?.amount)),
                labelValue("Start date", date(subscriberDetails.subscription?.startedAt)),
                labelValue("Expiry / renewal", date(subscriberDetails.subscription?.renewalDate)),
                labelValue("Sales used this billing period", subscriberDetails.subscription?.salesUsed ?? 0),
                labelValue("Commission (display only)", subscriberDetails.subscription?.commissionPercentage == null ? "—" : `${subscriberDetails.subscription.commissionPercentage}%`),
              ].filter(Boolean)}
            </div></section>
            <section className="grid gap-3 sm:grid-cols-3">
              <SummaryCard title="Completed orders this term" value={subscriberDetails.sales?.completedOrders ?? 0} note={`Sales value: ${money(subscriberDetails.sales?.completedSalesAmount)}`} icon={Users} />
              <SummaryCard title="Sales limit" value={subscriberDetails.subscription?.salesLimit ?? "Unlimited"} icon={Users} />
              <SummaryCard title="Remaining sales" value={subscriberDetails.subscription?.remainingSalesLimit ?? (subscriberDetails.subscription?.salesLimit == null ? "Unlimited" : 0)} icon={Users} />
            </section>
            <section><h3 className="mb-2 font-semibold">Payment and subscription history</h3><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-slate-50 text-muted-foreground"><tr>{["Date", "Plan", "Billing", "Amount", "Payment status", "Reference"].map((heading) => <th key={heading} className="px-3 py-2.5 font-medium">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">{(subscriberDetails.payments || []).map((payment) => <tr key={identifier(payment)}><td className="px-3 py-2.5">{date(payment.approvedAt || payment.createdAt)}</td><td className="px-3 py-2.5">{payment.plan?.name || payment.planName || "—"}</td><td className="px-3 py-2.5">{periodName(payment.billingPeriod)}</td><td className="px-3 py-2.5">{money(payment.amount)}</td><td className="px-3 py-2.5"><Badge variant="outline" className={statusClass(payment.status)}>{payment.status}</Badge></td><td className="px-3 py-2.5">{payment.transactionId || payment.reference || "—"}</td></tr>)}
                {!subscriberDetails.payments?.length && <tr><td colSpan="6" className="px-3 py-6 text-center text-muted-foreground">No payment history is available.</td></tr>}
              </tbody></table></div></section>
          </div>}
          <DialogFooter><Button variant="outline" onClick={closeDetails}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
