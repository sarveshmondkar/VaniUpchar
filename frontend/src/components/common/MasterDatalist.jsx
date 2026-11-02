import { useMasterOptions } from "@/hooks/useMasterOptions";

// <datalist> of master values: pair with <Input list={id} /> to suggest values while still allowing free text.
export default function MasterDatalist({ id, code }) {
  const { options } = useMasterOptions(code);
  return (
    <datalist id={id}>
      {options.map((o) => (
        <option key={o.id} value={o.value} />
      ))}
    </datalist>
  );
}