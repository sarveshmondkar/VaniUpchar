import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDebounce } from "@/hooks/useDebounce";

// Shared state for every paginated list screen: page, pageSize, free-text
// search (debounced), and arbitrary extra filters.
export function useListState(initialFilters = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [page, setPage] = useState(() => Number(searchParams.get("page") || 1));
  const [pageSize] = useState(() => Number(searchParams.get("pageSize") || 20));
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [filters, setFilters] = useState(() => {
    const initial = { ...initialFilters };
    Object.keys(initial).forEach((key) => {
      const value = searchParams.get(key);
      if (value !== null) initial[key] = value;
    });
    return initial;
  });

  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    const params = new URLSearchParams();

    if (page > 1) params.set("page", String(page));
    if (pageSize !== 20) params.set("pageSize", String(pageSize));
    if (search) params.set("search", search);

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "" && value !== "all") {
        params.set(key, value);
      }
    });

    setSearchParams(params, { replace: true });
  }, [page, pageSize, search, filters, setSearchParams]);

  const queryParams = useMemo(
    () => ({
      page,
      pageSize,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== "" && v !== "all")),
    }),
    [page, pageSize, debouncedSearch, filters]
  );

  function updateFilter(key, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function updateSearch(value) {
    setPage(1);
    setSearch(value);
  }

  return { page, setPage, pageSize, search, setSearch: updateSearch, filters, setFilter: updateFilter, queryParams };
}
