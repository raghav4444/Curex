export function isStoreOpenNowIst(operatingHours: Record<string, string>): {
  open: boolean;
  todayHours: string;
} {
  const istNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
  );
  const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
  const dayKey = days[istNow.getDay()] ?? "mon";
  const todayHours = operatingHours[dayKey] ?? "09:00 - 21:00";
  if (todayHours.toLowerCase().includes("closed")) {
    return { open: false, todayHours };
  }
  const match = todayHours.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  if (!match) return { open: true, todayHours };
  const startMins = Number(match[1]) * 60 + Number(match[2]);
  const endMins = Number(match[3]) * 60 + Number(match[4]);
  const curMins = istNow.getHours() * 60 + istNow.getMinutes();
  return { open: curMins >= startMins && curMins <= endMins, todayHours };
}
