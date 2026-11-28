export const ALL_CONDITIONS = [
  { name: "Atordoado", color: "bg-white-950 text-purple-400 border-purple-800" },
  { name: "Amedrontado", color: "bg-amber-950 text-amber-300 border-amber-800" },
  { name: "Caído", color: "bg-black-950 text-zinc-400 border-zinc-800" },
  { name: "Cegueira", color: "bg-zinc-800 text-zinc-300 border-zinc-600" },
  { name: "Desprevenido", color: "bg-zinc-800 text-amber-300 border-amber-700" },
  { name: "Enlouquecido", color: "bg-gray-950 text-rose-400 border-rose-800" },
  { name: "Exausto", color: "bg-blue-950 text-zinc-400 border-blue-800" },
  { name: "Inconsciente", color: "bg-zinc-800 text-zinc-400 border-zinc-700" },
  { name: "Lento", color: "bg-slate-950 text-sky-300 border-sky-800" },
  { name: "Morto", color: "bg-black text-zinc-300 border-zinc-700" },
  { name: "Paralisia", color: "bg-blue-950 text-blue-400 border-blue-800" },
  { name: "Perturbado", color: "bg-purple-950 text-rose-400 border-rose-800" },
  { name: "Petrificação", color: "bg-stone-800 text-stone-300 border-stone-600" },
  { name: "Queimando", color: "bg-orange-950 text-orange-400 border-orange-800" },
  { name: "Sangramento", color: "bg-red-950 text-red-400 border-red-800" },
  { name: "Silêncio", color: "bg-indigo-950 text-indigo-400 border-indigo-800" },
  { name: "Sobrecarregado", color: "bg-orange-950 text-orange-300 border-orange-800" },
  { name: "Tontura", color: "bg-yellow-950 text-yellow-400 border-yellow-800" },
  { name: "Veneno", color: "bg-emerald-950 text-emerald-400 border-emerald-800" },
  { name: "Vulnerável", color: "bg-rose-950 text-rose-300 border-rose-800" },
];

const CONDITION_ALIASES = {
  cego: "cegueira",
  paralisado: "paralisia",
  sangrando: "sangramento",
  envenenado: "veneno",
  silenciado: "silencio",
  petrificado: "petrificacao",
  tonto: "tontura",
  desorientado: "tontura",
};

export function normalizeConditionName(name) {
  const normalized = String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return CONDITION_ALIASES[normalized] || normalized;
}

export function getCanonicalConditionName(name) {
  const normalized = normalizeConditionName(name);
  return ALL_CONDITIONS.find((condition) => normalizeConditionName(condition.name) === normalized)?.name || name;
}

export function getConditionColor(name) {
  const normalized = normalizeConditionName(name);
  const match = ALL_CONDITIONS.find((condition) => normalizeConditionName(condition.name) === normalized);
  return match ? match.color : "bg-zinc-800 text-zinc-300 border-zinc-700";
}
