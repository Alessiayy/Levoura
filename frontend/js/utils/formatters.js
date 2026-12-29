export const money = (value, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
  }).format(Number(value) || 0);
export const compact = (value) => Intl.NumberFormat("en", { notation: "compact" }).format(value);
export const accessLabel = (level) => ["FREE", "ROSE", "BLUSH"][level] || "PREMIUM";
