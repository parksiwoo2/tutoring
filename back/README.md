# Cue 연습실 API

NestJS와 PostgreSQL로 연습 기록, 반주 버전, 사용자별 목표·레슨 완료를 관리한다. 로컬 파일의 검증에는 FFprobe가 필요하다.

- [실행 환경, Compose, 환경변수, 테스트 명령](../README.md)
- [API 명세 및 검증 결과 · Notion](https://app.notion.com/p/44143ebfd31981f09e93e41de1a6620b)
- [테이블 정의](db/001.sql) · [기본 데이터](db/seed.sql) · [녹음 계약 테스트](test/recordings.e2e-spec.ts)

## 스키마 변경

`npm run migrate`는 `scripts/migrations/`의 TypeORM 마이그레이션을 실행하고 PostgreSQL의 `migrations` 테이블에 적용 이력을 남긴다. 새 변경은 해당 폴더에 타임스탬프로 끝나는 클래스 이름과 `up`, `down` 메서드를 가진 `.cjs` 파일로 추가한다.

최초 마이그레이션은 빈 DB에 동결된 `db/001.sql`을 적용한다. 기존 `schema_migrations`에 `001.sql`이 있으면 기존 테이블과 적용 시각을 보존하고 TypeORM 기준점만 등록한다. 이 기준점은 롤백할 수 없다. 기본 곡과 레슨은 별도로 `npm run seed`로 넣는다.
