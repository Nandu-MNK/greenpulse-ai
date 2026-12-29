import en from "./messages/en.json";
import te from "./messages/te.json";
import hi from "./messages/hi.json";
import ta from "./messages/ta.json";
import mr from "./messages/mr.json";
import type { SupportedLang } from "@/lib/domain/types";

export type Messages = typeof en;

const BUNDLES: Record<SupportedLang, Messages> = {
  en,
  te,
  hi,
  ta,
  mr,
};

export function getMessages(lang: SupportedLang): Messages {
  return BUNDLES[lang] ?? en;
}

export function getLocaleDir(_lang: SupportedLang): "ltr" | "rtl" {
  return "ltr";
}
