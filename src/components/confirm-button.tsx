"use client";

export function ConfirmButton({
  message,
  className,
  children,
  ...button
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
} & Pick<React.ComponentProps<"button">, "name" | "value" | "disabled">) {
  return (
    <button
      {...button}
      className={className}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
