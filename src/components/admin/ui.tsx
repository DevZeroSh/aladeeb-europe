import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import type { AdminAction, AdminData, Media } from "@/modules/server/contracts";

export type Language = "en" | "ar";
export type Translate = (en: string, ar: string) => string;
export type Ops = {
  data: AdminData;
  lang: Language;
  t: Translate;
  can: (key: string) => boolean;
  money: (value: number) => string;
  date: (value: string) => string;
  busy: boolean;
  error: string;
  clear: () => void;
  submit: (request: AdminAction) => Promise<boolean>;
  upload: (form: FormData) => Promise<Media | undefined>;
};

export const OpsContext = createContext<Ops | null>(null);
export function useOps() {
  const value = useContext(OpsContext);
  if (!value) throw new Error("Missing operations context");
  return value;
}

export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t, busy, error, clear } = useOps();
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  function dismiss() {
    if (busy) return;
    clear();
    close();
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="dialog-head stack">
        <div className="spread">
          <h2 id={id}>{title}</h2>
          <button
            className="icon"
            type="button"
            disabled={busy}
            aria-label={t("Close", "إغلاق")}
            onClick={dismiss}
          >
            <X size={19} />
          </button>
        </div>
        {error && (
          <p className="note bad" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

export function Save({ children, disabled }: { children?: ReactNode; disabled?: boolean }) {
  const { t, busy } = useOps();
  return (
    <div>
      <button type="submit" className="primary" disabled={busy || disabled}>
        {busy ? t("Saving…", "جارٍ الحفظ…") : children || t("Save changes", "حفظ التغييرات")}
      </button>
    </div>
  );
}

export function Table({
  headers,
  children,
  empty,
}: {
  headers: string[];
  children: ReactNode;
  empty: boolean;
}) {
  const { t } = useOps();
  if (empty) return <p className="empty">{t("No records to display", "لا توجد سجلات لعرضها")}</p>;
  return (
    <div className="data">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Search({ q, setQ }: { q: string; setQ: (q: string) => void }) {
  const { t } = useOps();
  return (
    <label className="wide">
      {t("Search", "بحث")}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
    </label>
  );
}

export function ProductFilter({
  value,
  change,
  optional,
}: {
  value: string;
  change: (id: string) => void;
  optional?: boolean;
}) {
  const { data, t, lang } = useOps();
  return (
    <label>
      {t("Product", "المنتج")}
      <select required={!optional} value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{optional ? t("All", "الكل") : "—"}</option>
        {data.products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.names?.[lang] || p.name} · {p.sku || p.id}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AssetField({
  label,
  value,
  change,
  required,
}: {
  label: string;
  value?: string;
  change: (url: string) => void;
  required?: boolean;
}) {
  const { data, t } = useOps();
  const id = useId();
  return (
    <div className="stack">
      <label>
        {label}
        <input
          dir="ltr"
          list={id}
          value={value || ""}
          required={required}
          onChange={(e) => change(e.target.value)}
          placeholder="/products/…"
        />
        <datalist id={id}>
          {data.media.map((item) => (
            <option key={item.id} value={item.url}>
              {item.alt}
            </option>
          ))}
        </datalist>
      </label>
      {!!data.media.length && (
        <label>
          {t("Choose from media", "اختر من الوسائط")}
          <select value="" onChange={(e) => change(e.target.value)}>
            <option disabled value="">
              —
            </option>
            {data.media.map((item) => (
              <option key={item.id} value={item.url}>
                {item.folder} / {item.alt}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
