"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { HandGrabbingIcon } from "@phosphor-icons/react";
import { Button } from "@/components/admin/ui";
import { acknowledgeAlert } from "./actions";

export function AcknowledgeButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await acknowledgeAlert(id);
          if (r.ok) toast.success("You own this one now");
          else toast.error(r.error);
        })
      }
    >
      <HandGrabbingIcon size={16} /> I&rsquo;m on it
    </Button>
  );
}
