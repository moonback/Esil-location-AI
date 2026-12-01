"use client";

import { useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/errors";

type Props = {
  action: () => Promise<ActionResult<unknown> | void>;
  children: ReactNode;
  confirm?: { title: string; description: string; label: string };
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  "aria-label"?: string;
};

/** Runs a bound Server Action, with an optional confirmation dialog and toast feedback. */
export function ActionButton({ action, children, confirm, variant, size, className, ...rest }: Props) {
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const result = await action();
      if (!result) return;
      if (!result.ok) toast.error(result.error);
      else if (result.message) toast.success(result.message);
    });

  const button = (
    <Button variant={variant} size={size} className={className} disabled={pending} onClick={confirm ? undefined : run} aria-label={rest["aria-label"]}>
      {children}
    </Button>
  );
  if (!confirm) return button;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={run}>{confirm.label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Select that calls a bound Server Action with the chosen value. */
export function ActionSelect({
  action,
  value,
  options,
  label,
}: {
  action: (value: string) => Promise<ActionResult<unknown>>;
  value: string;
  options: { value: string; label: string }[];
  label: string;
}) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={label}
      disabled={pending}
      defaultValue={value}
      onChange={(e) => {
        const next = e.target.value;
        start(async () => {
          const result = await action(next);
          if (!result.ok) {
            toast.error(result.error);
            e.target.value = value;
          } else if (result.message) toast.success(result.message);
        });
      }}
      className="border-input h-9 rounded-md border bg-white px-2 text-sm"
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
