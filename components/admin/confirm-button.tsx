"use client";

import { Button } from "@/components/ui/button";

export function ConfirmButton({ question, children, ...props }: { question: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
