"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { useId, useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type Choice = { value: string; label: string };

/** Dropdown yang bisa dicari; hanya bisa memilih dari opsi. */
export function Combobox({
  label,
  choices,
  value,
  onChange,
  placeholder = "Pilih…",
  disabled,
  name,
}: {
  label: string;
  choices: Choice[];
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** bila diisi, nilai ikut terkirim pada <form> */
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const selected = choices.find((c) => c.value === value);
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {name && <input type="hidden" name={name} value={value} />}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          type="button"
          disabled={disabled}
          className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-2 text-left text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          <span className={selected ? "min-w-0 break-words" : "text-muted-foreground"}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 opacity-50" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) min-w-60 max-w-[calc(100vw-2rem)] p-0">
          <Command>
            <CommandInput placeholder={`Cari ${label.toLowerCase()}…`} />
            <CommandList>
              <CommandEmpty>Tidak ditemukan.</CommandEmpty>
              <CommandGroup>
                {choices.map((c) => (
                  <CommandItem
                    key={c.value}
                    value={`${c.label} ##${c.value}`}
                    data-checked={c.value === value}
                    onSelect={() => {
                      onChange?.(c.value);
                      setOpen(false);
                    }}
                  >
                    {c.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
