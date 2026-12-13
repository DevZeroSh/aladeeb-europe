"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { Notice, useCustomer } from "./shared";

type Destination = "checkout" | "wholesale";

export function Auth({ next }: { next?: Destination }) {
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { tr, locale, refresh, t } = useCustomer();
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      await api(create ? "/api/register" : "/api/login", body);
      await refresh();
      if (next) router.replace("/" + locale + "/" + next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="cu-box cu-auth" onSubmit={submit}>
      <h2>{tr(create ? "register" : "login")}</h2>
      {create && (
        <label>
          {tr("name")}
          <input name="name" autoComplete="name" required maxLength={200} />
        </label>
      )}
      <label>
        {tr("email")}
        <input type="email" name="email" autoComplete="email" maxLength={254} required />
      </label>
      <label>
        {tr("password")}
        <input
          name="password"
          type="password"
          autoComplete={create ? "new-password" : "current-password"}
          minLength={create ? 10 : 1}
          maxLength={128}
          required
        />
        {create && (
          <small>
            {t(
              "At least 10 characters",
              "10 أحرف على الأقل",
              "Mindestens 10 Zeichen",
              "Minimaal 10 tekens",
              "10 caractères minimum",
              "En az 10 karakter",
            )}
          </small>
        )}
      </label>
      <Notice error={error} />
      <button className="cu-button" disabled={busy} type="submit">
        {tr(create ? "register" : "login")}
        <ArrowRight size={18} className="cu-arrow" />
      </button>
      <button
        className="cu-text"
        type="button"
        disabled={busy}
        onClick={() => {
          setCreate(!create);
          setError("");
        }}
      >
        {tr(create ? "login" : "register")}
      </button>
    </form>
  );
}
