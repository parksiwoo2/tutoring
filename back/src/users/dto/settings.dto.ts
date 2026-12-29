export class SettingsDto {
  dailyGoalMinutes?: number;
  vocalRange?: { lowestNote: string; highestNote: string } | null;
}
