export const locales = [
  ["en", "English"], ["cs", "Čeština"], ["de", "Deutsch"], ["fr", "Français"],
  ["es", "Español"], ["pt", "Português"], ["it", "Italiano"], ["pl", "Polski"],
  ["uk", "Українська"], ["ru", "Русский"], ["ar", "العربية"], ["hi", "हिन्दी"],
  ["bn", "বাংলা"], ["zh", "简体中文"], ["ja", "日本語"], ["ko", "한국어"],
  ["id", "Bahasa Indonesia"], ["tr", "Türkçe"], ["vi", "Tiếng Việt"], ["nl", "Nederlands"],
] as const;
export type Locale = typeof locales[number][0];
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && locales.some(([code]) => code === value);
}
export function chooseLocale(preference?: string, accepted = ""): Locale {
  if (isLocale(preference)) return preference;
  const choices = accepted.split(",").map((part, index) => {
    const [tag, ...parameters] = part.trim().toLowerCase().split(";");
    const quality = parameters.find(p => p.trim().startsWith("q="));
    const q = quality ? Number(quality.trim().slice(2)) : 1;
    return { code: tag.split("-")[0], q, index };
  }).filter(c => Number.isFinite(c.q) && c.q > 0 && c.q <= 1)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return choices.find(c => isLocale(c.code))?.code as Locale ?? "en";
}
