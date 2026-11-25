import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// props:
//  value / label       currently selected id + text shown on the trigger
//  queryKey, fetcher   fetcher(search) -> Promise<{ data: item[] }>
//  renderItem(item)    row content
//  onSelect(item|null) called with the chosen item (null when cleared)
export default function EntityPicker({
  value,
  label,
  onSelect,
  queryKey,
  fetcher,
  renderItem,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  allowClear = false,
  disabled = false,
  id,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 300);

  const { data, isLoading } = useQuery({
    queryKey: [queryKey, debounced],
    queryFn: () => fetcher(debounced),
    enabled: open,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" disabled={disabled} className="w-full justify-between font-normal">
          <span className={cn("truncate", !value && "text-muted-foreground")}>{label || placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-2.5 z-10 h-4 w-4 text-muted-foreground" />
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchPlaceholder} className="pl-8" />
        </div>
        <div className="max-h-64 space-y-0.5 overflow-y-auto scrollbar-thin">
          {allowClear && value ? (
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-muted-foreground hover:bg-secondary"
            >
              <X className="h-3.5 w-3.5" /> Clear selection
            </button>
          ) : null}
          {isLoading ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Searching…</p>
          ) : !data?.data?.length ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">No matches found.</p>
          ) : (
            data.data.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary"
              >
                <span className="min-w-0 flex-1">{renderItem(item)}</span>
                {value === item.id ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
