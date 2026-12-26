# 백엔드 작업 지침

`back/`와 그 하위 경로에 적용한다. npm 명령은 `back/`에서 실행한다.

- NestJS API는 `src/`에서 수정한다. 단위 테스트는 대상 코드 옆의 `*.spec.ts`, HTTP 통합 테스트는 `test/`에 둔다. 개발 서버는 `npm.cmd run start:dev`로 시작한다.
- 의존성을 변경하면 이 앱의 `package-lock.json`을 함께 갱신한다.
- 코드·설정·의존성의 마지막 수정 후 `npm.cmd run check`를 실행한다. 빌드와 단위·HTTP 통합 테스트는 [백엔드 검증 절차](../docs/validation/commands.md#백엔드-변경-시)를 따른다. 필수 검사 실패·미실행은 미완료로 보고한다.
- 녹음 업로드·모델 호출·결과 저장을 구현할 때는 [데이터 취급 기준](../docs/decisions/README.md)을 적용한다. 분석 API를 바꾸면 정상 입력과 무음·분석 실패를 [평가 사례](../docs/evals/cases.md)에 맞춰 검증한다.
도메인별 Nest 모듈에서 controller는 HTTP, service는 업무 규칙과 트랜잭션, dto는 요청 형식, entities는 기존 PostgreSQL 컬럼 매핑을 담당한다. 스키마 변경은 scripts/migrations/ 아래의 TypeORM 마이그레이션으로 적용한다.
