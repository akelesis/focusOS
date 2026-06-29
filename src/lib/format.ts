export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export function greeting(name: string) {
  const hour = new Date().getHours();
  if (hour < 12) return `Bom dia, ${name}.`;
  if (hour < 18) return `Boa tarde, ${name}.`;
  return `Boa noite, ${name}.`;
}
