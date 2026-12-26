export class CreateRecordingDto {
  clientRecordingId!: string;
  songId!: string;
  backingTrackVersion!: string;
  mode!: string;
  instrumentName?: string;
  recordedAt!: string;
  durationMs!: string;
  mrStartOffsetMs!: string;
}
