import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { StreetLookup } from "@/components/StreetLookup";
import { FieldError } from "./FieldError";
import { ManualAddressFields, type ManualAddressField } from "./ManualAddressFields";

export type AddressMode = "search" | "manual";

interface AddressFieldsProps {
  values: {
    address: string;
    plz: string;
    ort: string;
  };
  errors?: {
    [key: string]: string;
  };
  /** A change from the Swiss Post search. */
  onChange: (street: string, zipCode?: string, city?: string) => void;
  mode?: AddressMode;
  /** The street typed by hand (postcode and town are the form's own values). */
  manualStreet?: string;
  onManualChange?: (field: ManualAddressField, value: string) => void;
  onModeChange?: (mode: AddressMode) => void;
}

const helpClassName = "text-[13px] leading-[18px] text-muted-foreground";
const toggleClassName = "h-auto self-start px-0 py-1 text-[13px] leading-[18px]";

export const AddressFields = ({
  values,
  errors = {},
  onChange,
  mode = "search",
  manualStreet = "",
  onManualChange = () => {},
  onModeChange = () => {},
}: AddressFieldsProps) => {
  if (mode === "manual") {
    return (
      <div className="flex flex-col gap-2">
        <ManualAddressFields street={manualStreet} plz={values.plz} ort={values.ort} errors={errors} onChange={onManualChange} />
        <Button type="button" variant="link" className={toggleClassName} onClick={() => onModeChange("search")}>
          Adresse suchen
        </Button>
      </div>
    );
  }

  // A missing address and a missing or foreign postcode are both problems of this one field.
  const error = errors.address ?? errors.plz;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="address-input">Adresse</Label>
      <StreetLookup
        value={values.address}
        zipCode={values.plz}
        onChange={onChange}
        invalid={Boolean(error)}
        describedBy={error ? "address-error" : "address-help"}
        onManualEntry={() => onModeChange("manual")}
      />
      {error ? (
        <FieldError id="address-error" message={error} />
      ) : (
        <p id="address-help" className={helpClassName}>
          Tippen Sie Strasse und Nummer. PLZ und Ort übernehmen Sie aus der Liste der Post.
        </p>
      )}
      <Button type="button" variant="link" className={toggleClassName} onClick={() => onModeChange("manual")}>
        Adresse manuell eingeben
      </Button>
    </div>
  );
};
