"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { Button, Field, Input } from "@/components/admin/ui";
import { Modal, Toggle } from "@/components/admin/client-ui";
import { saveProduct, setProductActive } from "./actions";

export interface ProductRow {
  id: string;
  name: string;
  category: string | null;
  emoji: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export function ProductFormButton({ product, nextOrder = 0 }: { product?: ProductRow; nextOrder?: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title={product ? `Edit ${product.name}` : "Add product"}
      trigger={
        product ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${product.name}`}>
            <PencilSimpleIcon size={14} /> Edit
          </Button>
        ) : (
          <Button>
            <PlusIcon size={15} weight="bold" /> Add product
          </Button>
        )
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const r = await saveProduct(product?.id ?? null, fd);
            if (r.ok) {
              toast.success(product ? "Product updated" : "Product added");
              setOpen(false);
            } else toast.error(r.error);
          });
        }}
      >
        <Field label="Name" htmlFor="p-name">
          <Input id="p-name" name="name" required maxLength={60} defaultValue={product?.name} placeholder="Pistachio Kunafa" />
        </Field>
        <div className="grid grid-cols-[1fr_7rem_6rem] gap-3">
          <Field label="Category" htmlFor="p-cat">
            <Input id="p-cat" name="category" maxLength={40} defaultValue={product?.category ?? ""} />
          </Field>
          <Field label="Emoji" htmlFor="p-emoji" hint="Fallback tile">
            <Input id="p-emoji" name="emoji" maxLength={8} defaultValue={product?.emoji ?? ""} />
          </Field>
          <Field label="Order" htmlFor="p-order">
            <Input id="p-order" name="sort_order" type="number" min={0} max={999} defaultValue={product?.sort_order ?? nextOrder} />
          </Field>
        </div>
        <Field label="Photo" htmlFor="p-img" hint="JPG, PNG or WebP up to 3 MB. Square or 4:3 works best.">
          <Input id="p-img" name="image" type="file" accept="image/jpeg,image/png,image/webp" className="h-auto py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-[13px] file:font-semibold file:text-brand-deep" />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : product ? "Save changes" : "Add product"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ProductActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Toggle
      label={active ? "Hide from customers" : "Show to customers"}
      checked={active}
      disabled={pending}
      onCheckedChange={(v) =>
        start(async () => {
          const r = await setProductActive(id, v);
          if (r.ok) toast.success(v ? "Shown to customers" : "Hidden from customers");
          else toast.error(r.error);
        })
      }
    />
  );
}
