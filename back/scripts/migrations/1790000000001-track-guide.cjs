class TrackGuide1790000000001 {
  async up(runner) {
    await runner.query('ALTER TABLE tracks ADD COLUMN guide_notes jsonb');
  }
  async down(runner) {
    await runner.query('ALTER TABLE tracks DROP COLUMN guide_notes');
  }
}
module.exports = { TrackGuide1790000000001 };
