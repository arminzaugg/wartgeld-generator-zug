import { parseAddressInput } from "@/utils/addressParser";

/**
 * The invoice prints the mother's address as one line, `Street Nr, PLZ Ort`, exactly as a
 * picked Swiss Post suggestion fills it. Manual entry composes the same line from its fields.
 * Without a street the line is empty, so the form still reports the address as missing.
 */
export const composeManualAddress = (street: string, plz: string, ort: string): string => {
  const streetPart = street.trim();
  if (!streetPart) return "";
  const locality = [plz.trim(), ort.trim()].filter(Boolean).join(" ");
  return locality ? `${streetPart}, ${locality}` : streetPart;
};

/** The street part of an address line that ends in its postcode and town; other text is kept whole. */
export const streetOfAddress = (address: string, plz: string, ort: string): string => {
  const suffix = `, ${[plz, ort].filter(Boolean).join(" ")}`;
  if (plz && address.endsWith(suffix)) return address.slice(0, -suffix.length);
  return address;
};

export interface ManualAddressParts {
  street: string;
  plz: string;
  ort: string;
}

/**
 * The manual fields for the address the form holds when she switches to typing it by hand.
 * A picked address keeps its postcode and town; a full address typed into the search
 * ("Dorfstrasse 3, 6319 Allenwinden") is split, so the line never repeats postcode and town.
 */
export const manualFieldsOf = (address: string, plz: string, ort: string): ManualAddressParts => {
  if (plz) return { street: streetOfAddress(address, plz, ort), plz, ort };
  const typed = parseAddressInput(address);
  if (!typed.zipCode) return { street: address.trim(), plz: "", ort: "" };
  const number = typed.houseNumber + typed.addition;
  return { street: number ? `${typed.streetName} ${number}` : typed.streetName, plz: typed.zipCode, ort: typed.city };
};
