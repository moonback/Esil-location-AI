import { useId, type ReactElement, cloneElement } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ControlProps = { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

/** Label + control + hint/error, wired for screen readers. */
export function Field({
  label,
  error,
  hint,
  className,
  children,
  optional,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  optional?: boolean;
  children: ReactElement<ControlProps>;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {optional && <span className="text-muted-foreground font-normal"> (facultatif)</span>}
      </Label>
      {cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="text-destructive text-sm">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  );
}
