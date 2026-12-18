"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { signIn, signUp } from "@/lib/auth-client";

import { cn } from "@/lib/utils";

type Mode = "login" | "register";

interface AuthFormProps {
  mode: Mode;
  /** URL relativa a la que volver tras autenticarse. */
  callbackURL: string;
  /** Enlace a la otra página (login ↔ registro). */
  swapHref: string;
}

const COPY: Record<
  Mode,
  {
    title: string;
    subtitle: string;
    submit: string;
    pending: string;
    swapLabel: string;
    swapAction: string;
  }
> = {
  login: {
    title: "Iniciar sesión",
    subtitle: "Accede para guardar tus diagramas en la nube.",
    submit: "Entrar",
    pending: "Entrando…",
    swapLabel: "¿No tienes cuenta?",
    swapAction: "Crea una",
  },
  register: {
    title: "Crear cuenta",
    subtitle: "Tu cuenta se usa para guardar y exportar diagramas.",
    submit: "Crear cuenta",
    pending: "Creando cuenta…",
    swapLabel: "¿Ya tienes cuenta?",
    swapAction: "Entra",
  },
};

const FRIENDLY_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Ya existe una cuenta con ese correo.",
  PASSWORD_TOO_SHORT: "La contraseña es demasiado corta.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
};

const inputClass =
  "w-full rounded-lg border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-faint transition-colors outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

export function AuthForm({ mode, callbackURL, swapHref }: AuthFormProps) {
  const router = useRouter();
  const copy = COPY[mode];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError(null);

    if (mode === "register" && password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const result =
        mode === "login"
          ? await signIn.email({ email, password, callbackURL })
          : await signUp.email({ name, email, password, callbackURL });

      if (result.error) {
        setError(
          FRIENDLY_ERRORS[result.error.code ?? ""] ??
            result.error.message ??
            "No se pudo completar la operación.",
        );
        return;
      }

      router.push(callbackURL);
      router.refresh();
    } catch {
      setError("Ocurrió un error inesperado. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-center text-lg font-semibold text-foreground">
          {copy.title}
        </h1>
        <p className="mt-1 text-center text-xs text-muted">{copy.subtitle}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
        >
          {error}
        </div>
      )}

      {mode === "register" && (
        <label className="flex flex-col gap-1.5 text-xs text-muted">
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            type="text"
            name="name"
            autoComplete="name"
            required
            placeholder="Tu nombre"
            className={inputClass}
          />
        </label>
      )}

      <label className="flex flex-col gap-1.5 text-xs text-muted">
        Correo electrónico
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="tu@correo.com"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5 text-xs text-muted">
        Contraseña
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          name="password"
          autoComplete={
            mode === "login" ? "current-password" : "new-password"
          }
          required
          minLength={mode === "register" ? 8 : undefined}
          placeholder={mode === "register" ? "Mínimo 8 caracteres" : "••••••••"}
          className={inputClass}
        />
      </label>

      <button
        type="submit"
        disabled={loading}
        className={cn(
          "mt-1 flex h-10 items-center justify-center gap-2 rounded-lg bg-accent text-sm font-medium text-white transition-colors",
          "hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          "disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? copy.pending : copy.submit}
      </button>

      <p className="text-center text-xs text-muted">
        {copy.swapLabel}{" "}
        <Link
          href={swapHref}
          className="font-medium text-accent hover:underline"
        >
          {copy.swapAction}
        </Link>
      </p>
    </form>
  );
}
