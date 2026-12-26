"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ApiError,
  createResource,
  hardDeleteResource,
  listResource,
  restoreResource,
  softDeleteResource,
  updateResource,
} from "@/lib/api";
import type { FieldDef, ResourceConfig } from "@/lib/resources";
import { PageFrame } from "@/components/layout/PageFrame";
import { Button } from "@/components/ui/Button";
import {
  HelpText,
  Input,
  Label,
  SearchField,
  Select,
} from "@/components/ui/Field";
import {
  Alert,
  EmptyState,
  LoadingBlock,
  StatCard,
  StatusBadge,
} from "@/components/ui/Feedback";
import {
  IconEdit,
  IconPause,
  IconPlus,
  IconRefresh,
  IconTrash,
} from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";

type StatusFilter = "all" | "active" | "inactive";

type Option = { value: string; label: string };

type FormState = Record<string, string>;

function emptyForm(fields: FieldDef[]): FormState {
  const state: FormState = {};
  for (const field of fields.filter((f) => f.form)) {
    if (field.defaultValue !== undefined && field.defaultValue !== null) {
      state[field.key] = String(field.defaultValue);
    } else {
      state[field.key] = "";
    }
  }
  return state;
}

function recordToForm(
  record: Record<string, unknown>,
  fields: FieldDef[],
): FormState {
  const state = emptyForm(fields);
  for (const field of fields.filter((f) => f.form)) {
    const value = record[field.key];
    if (value === null || value === undefined) {
      state[field.key] = "";
    } else if (typeof value === "object") {
      const related = value as { id?: unknown };
      state[field.key] =
        field.type === "select" && related.id != null
          ? String(related.id)
          : JSON.stringify(value, null, 2);
    } else {
      state[field.key] = String(value);
    }
  }
  return state;
}

function formToPayload(
  form: FormState,
  fields: FieldDef[],
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields.filter((f) => f.form)) {
    const raw = form[field.key] ?? "";
    if (field.type === "number") {
      if (raw === "" && !field.required) {
        payload[field.key] = null;
      } else {
        payload[field.key] = Number(raw);
      }
      continue;
    }
    if (field.type === "select") {
      if (raw === "") {
        payload[field.key] = field.allowEmpty || !field.required ? null : raw;
      } else {
        payload[field.key] = Number.isNaN(Number(raw)) ? raw : Number(raw);
      }
      continue;
    }
    if (field.type === "json") {
      payload[field.key] = raw.trim() ? JSON.parse(raw) : {};
      continue;
    }
    if (field.type === "boolean") {
      payload[field.key] = raw === "true";
      continue;
    }
    payload[field.key] = raw;
  }
  return payload;
}

function cellValue(
  record: Record<string, unknown>,
  field: FieldDef,
): ReactNode {
  if (field.key === "is_active") {
    return <StatusBadge active={Boolean(record.is_active)} />;
  }
  if (field.type === "boolean") {
    return <span>{record[field.key] ? "Yes" : "No"}</span>;
  }
  const value = record[field.key];
  if (value === null || value === undefined || value === "") {
    return <span className="text-[var(--ink-subtle)]">—</span>;
  }
  const optionLabel = field.options?.find((option) => option.value === String(value))?.label;
  let display = optionLabel ?? String(value);
  if (typeof value === "object") {
    const related = value as { name?: unknown; code?: unknown; id?: unknown };
    display = String(related.name ?? related.code ?? related.id ?? "—");
  }
  return (
    <span
      className={
        field.mono
          ? "font-mono text-[13px] text-[var(--ink-muted)]"
          : "font-medium"
      }
    >
      {display}
    </span>
  );
}

export function ResourceManager({ config }: { config: ResourceConfig }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [count, setCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(config.fields));
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmHard, setConfirmHard] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [optionsMap, setOptionsMap] = useState<Record<string, Option[]>>({});

  const perPage = 15;
  const totalPages = Math.max(1, Math.ceil(count / perPage));
  const tableFields = config.fields.filter((f) => f.table);
  const formFields = config.fields.filter((f) => f.form);

  const loadStats = async () => {
    try {
      const [active, inactive] = await Promise.all([
        listResource(config.endpoint, { per_page: 1, is_active: true }),
        listResource(config.endpoint, { per_page: 1, is_active: false }),
      ]);
      setActiveCount(active.count);
      setInactiveCount(inactive.count);
    } catch {
      // stats are decorative; ignore failures
    }
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<
        string,
        string | number | boolean | null | undefined
      > = {
        page,
        per_page: perPage,
        search: search || undefined,
      };
      if (status === "active") params.is_active = true;
      if (status === "inactive") params.is_active = false;

      const data = await listResource<Record<string, unknown>>(
        config.endpoint,
        params,
      );
      setRows(data.results);
      setCount(data.count);
      await loadStats();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load records.",
      );
      setRows([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.endpoint, page, search, status]);

  useEffect(() => {
    const selectFields = formFields.filter(
      (f) => f.type === "select" && (f.optionsEndpoint || f.options),
    );
    if (!selectFields.length) return;

    let cancelled = false;
    (async () => {
      const next: Record<string, Option[]> = {};
      await Promise.all(
        selectFields.map(async (field) => {
          if (field.options) {
            next[field.key] = field.options;
            return;
          }
          try {
            const data = await listResource<Record<string, unknown>>(
              field.optionsEndpoint!,
              {
                is_active: true,
                per_page: 100,
              },
            );
            next[field.key] = data.results.map((item) => ({
              value: String(item[field.optionValueKey ?? "id"]),
              label: field.optionLabelKeys?.length
                ? field.optionLabelKeys
                    .map((key) => item[key])
                    .filter((part) => part != null && part !== "")
                    .join(" · ")
                : String(item[field.optionLabelKey ?? "name"]),
            }));
          } catch {
            next[field.key] = [];
          }
        }),
      );
      if (!cancelled) setOptionsMap(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [config.key]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(config.fields));
    setFormError(null);
    setActionError(null);
    setModalOpen(true);
  };

  const openEdit = (record: Record<string, unknown>) => {
    setEditing(record);
    setForm(recordToForm(record, config.fields));
    setFormError(null);
    setActionError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = formToPayload(form, config.fields);
      if (editing) {
        await updateResource(config.endpoint, String(editing.id), payload);
      } else {
        await createResource(config.endpoint, payload);
      }
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Could not save record.",
      );
    } finally {
      setSaving(false);
    }
  };

  const onSoftDelete = async (record: Record<string, unknown>) => {
    setActionError(null);
    try {
      await softDeleteResource(config.endpoint, String(record.id));
      await load();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Could not deactivate record.",
      );
    }
  };

  const onRestore = async (record: Record<string, unknown>) => {
    setActionError(null);
    try {
      await restoreResource(config.endpoint, String(record.id));
      await load();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Could not restore record.",
      );
    }
  };

  const onHardDelete = async () => {
    if (!confirmHard) return;
    setSaving(true);
    setActionError(null);
    try {
      await hardDeleteResource(config.endpoint, String(confirmHard.id));
      setConfirmHard(null);
      await load();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Could not permanently delete.",
      );
    } finally {
      setSaving(false);
    }
  };

  const applySearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const statusTabs: { id: StatusFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "inactive", label: "Inactive" },
  ];

  return (
    <PageFrame
      title={config.title}
      subtitle={config.description}
      breadcrumbs={[
        { label: "Master Data", href: "/dashboard" },
        { label: config.title },
      ]}
      actions={
        <Button type="button" onClick={openCreate}>
          <IconPlus size={16} />
          Add {config.singular}
        </Button>
      }
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total records"
          value={activeCount + inactiveCount}
          hint="Across all statuses"
          tone="brand"
        />
        <StatCard
          label="Active"
          value={activeCount}
          hint="Visible to the product"
          tone="success"
        />
        <StatCard
          label="Inactive"
          value={inactiveCount}
          hint="Soft-deleted / hidden"
          tone="warning"
        />
      </div>

      <div className="surface-panel overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-[var(--border)] bg-gradient-to-b from-slate-50/90 to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <form onSubmit={applySearch} className="flex w-full max-w-lg gap-2">
            <SearchField
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={config.searchPlaceholder}
              aria-label="Search"
              className="flex-1"
            />
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-sunken)]/60 p-1">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatus(tab.id);
                }}
                className={`rounded-[6px] px-3 py-1.5 text-xs font-bold transition-all ${
                  status === tab.id
                    ? "bg-white text-[var(--ink)] shadow-[var(--shadow-sm)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {actionError ? (
          <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
            <Alert>{actionError}</Alert>
          </div>
        ) : null}

        {loading ? (
          <LoadingBlock />
        ) : error ? (
          <div className="p-5">
            <Alert>{error}</Alert>
            <div className="mt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void load()}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={`No ${config.title.toLowerCase()} found`}
            description={
              search || status !== "all"
                ? "Try adjusting your search or status filter."
                : `Create the first ${config.singular.toLowerCase()} to get started.`
            }
            action={
              !search && status === "all" ? (
                <Button type="button" onClick={openCreate}>
                  <IconPlus size={16} />
                  Add {config.singular}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface)]/80">
                  <th className="px-5 py-3.5 text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    ID
                  </th>
                  {tableFields.map((field) => (
                    <th
                      key={field.key}
                      className="px-5 py-3.5 text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase"
                      style={
                        field.minWidth
                          ? { minWidth: field.minWidth }
                          : undefined
                      }
                    >
                      {field.label}
                    </th>
                  ))}
                  <th className="whitespace-nowrap px-5 py-3.5 text-right text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const active = Boolean(row.is_active);
                  return (
                    <tr
                      key={String(row.id)}
                      className={`border-b border-[var(--border)] last:border-b-0 transition-colors hover:bg-[var(--brand-soft)]/40 ${
                        index % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                      }`}
                    >
                      <td
                        className="max-w-[7.5rem] truncate px-5 py-3.5 font-mono text-xs text-[var(--ink-subtle)]"
                        title={String(row.id)}
                      >
                        #{String(row.id).slice(0, 8)}
                      </td>
                      {tableFields.map((field) => (
                        <td
                          key={field.key}
                          className="px-5 py-3.5 text-[var(--ink)]"
                        >
                          {cellValue(row, field)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="flex flex-nowrap items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openEdit(row)}
                            title="Edit"
                          >
                            <IconEdit size={14} />
                            Edit
                          </Button>
                          {active ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void onSoftDelete(row)}
                              title="Deactivate"
                            >
                              <IconPause size={14} />
                              Deactivate
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="success"
                              onClick={() => void onRestore(row)}
                              title="Restore"
                            >
                              <IconRefresh size={14} />
                              Restore
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => setConfirmHard(row)}
                            title="Delete permanently"
                          >
                            <IconTrash size={14} />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && count > 0 ? (
          <div className="flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)]/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--ink-muted)]">
              Showing{" "}
              <span className="font-semibold text-[var(--ink)]">
                {(page - 1) * perPage + 1}–{Math.min(page * perPage, count)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-[var(--ink)]">{count}</span>
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="inline-flex min-w-[5.5rem] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--ink)] shadow-[var(--shadow-sm)]">
                {page} / {totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? `Edit ${config.singular}` : `Add ${config.singular}`}
        description={
          editing
            ? `Update fields for this ${config.singular.toLowerCase()}.`
            : `Fill in the details for the new ${config.singular.toLowerCase()}.`
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={closeModal}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" form="resource-form" disabled={saving}>
              {saving
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : `Create ${config.singular}`}
            </Button>
          </>
        }
      >
        <form id="resource-form" onSubmit={onSubmit} className="space-y-4">
          {formError ? <Alert>{formError}</Alert> : null}
          {formFields.map((field) => (
            <div key={field.key}>
              <Label htmlFor={field.key} required={field.required}>
                {field.label}
              </Label>
              {field.type === "boolean" ? (
                <Select
                  id={field.key}
                  value={form[field.key] === "true" ? "true" : "false"}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                >
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </Select>
              ) : field.type === "select" ? (
                <Select
                  id={field.key}
                  required={field.required && !field.allowEmpty}
                  value={form[field.key] ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                >
                  <option value="">{field.emptyLabel ?? "Select…"}</option>
                  {(optionsMap[field.key] ?? []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id={field.key}
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "url"
                        ? "url"
                        : "text"
                  }
                  required={field.required}
                  value={form[field.key] ?? ""}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  className={field.mono ? "font-mono" : undefined}
                />
              )}
              {field.help ? <HelpText>{field.help}</HelpText> : null}
            </div>
          ))}
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmHard)}
        onClose={() => (saving ? undefined : setConfirmHard(null))}
        title={`Permanently delete ${config.singular.toLowerCase()}?`}
        description="This cannot be undone. Prefer Deactivate if you may need this record later."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmHard(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => void onHardDelete()}
              disabled={saving}
            >
              {saving ? "Deleting…" : "Delete permanently"}
            </Button>
          </>
        }
      >
        <div className="rounded-[var(--radius-md)] border border-[var(--danger)]/15 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          You are about to hard-delete record{" "}
          <span className="font-mono font-bold">
            #{String(confirmHard?.id)}
          </span>
          {confirmHard?.name ? (
            <>
              {" "}
              (<span className="font-semibold">{String(confirmHard.name)}</span>
              )
            </>
          ) : null}
          .
        </div>
      </Modal>
    </PageFrame>
  );
}
