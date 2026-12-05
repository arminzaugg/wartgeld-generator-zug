import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isOfferedLocality, proposeMunicipality } from "@/lib/municipality";
import { FieldError } from "./FieldError";

export type ManualAddressField = "street" | "plz" | "ort";

interface ManualAddressFieldsProps {
  street: string;
  plz: string;
  ort: string;
  /** Form errors; `address` belongs to the street field. */
  errors?: { [key: string]: string };
  onChange: (field: ManualAddressField, value: string) => void;
}

const hintClassName = "text-[13px] leading-[18px] text-muted-foreground";

/** Ids of the texts under a field, for its `aria-describedby`. */
const describedBy = (...ids: (string | false)[]) => ids.filter(Boolean).join(" ") || undefined;

/**
 * The address typed by hand, for when the Swiss Post search is unavailable or does not know it.
 * Only the postcode decides the municipality; a town that is not a locality of that Zug postcode
 * gets a hint, not an error (it may be a spelling the official list lacks).
 */
export const ManualAddressFields = ({ street, plz, ort, errors = {}, onChange }: ManualAddressFieldsProps) => {
  const zugPostcode = /^\d{4}$/.test(plz) && proposeMunicipality(plz, ort).known;
  const townHint = zugPostcode && ort.trim() !== "" && !isOfferedLocality(plz, ort.trim());

  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      {/* The legend reads as the section's field label, like "Adresse" in search mode. */}
      <legend className="mb-2 text-sm font-semibold leading-5">Adresse</legend>
      <div className="flex flex-col gap-2">
        <Label htmlFor="address-input">Strasse und Nr.</Label>
        <Input
          id="address-input"
          value={street}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => onChange("street", e.target.value)}
          aria-invalid={Boolean(errors.address)}
          aria-describedby={describedBy(Boolean(errors.address) && "address-error")}
        />
        <FieldError id="address-error" message={errors.address} />
      </div>
      <div className="grid gap-4 md:grid-cols-[8rem_1fr]">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="address-plz">PLZ</Label>
          <Input
            id="address-plz"
            value={plz}
            maxLength={4}
            inputMode="numeric"
            autoComplete="off"
            onChange={(e) => onChange("plz", e.target.value)}
            aria-invalid={Boolean(errors.plz)}
            aria-describedby={describedBy(Boolean(errors.plz) && "address-plz-error")}
          />
          <FieldError id="address-plz-error" message={errors.plz} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="address-ort">Ort</Label>
          <Input
            id="address-ort"
            value={ort}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => onChange("ort", e.target.value)}
            aria-invalid={Boolean(errors.ort)}
            aria-describedby={describedBy(Boolean(errors.ort) && "address-ort-error", townHint && "address-ort-hint")}
          />
          <FieldError id="address-ort-error" message={errors.ort} />
          {townHint && (
            <p id="address-ort-hint" className={hintClassName}>Ort passt nicht zur PLZ – bitte prüfen</p>
          )}
        </div>
      </div>
    </fieldset>
  );
};
