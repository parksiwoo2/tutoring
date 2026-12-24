# 에이전트 작업 안내

이 저장소는 악기 연주와 보컬 연습을 듣고 피드백을 주는 한국어 PWA를 개발한다. 현재 실행 가능한 범위는 정적 워밍업 화면과 오프라인 재방문이다.

- 작업을 시작할 때 [프로젝트 구조](docs/architecture/overview.md)에서 구현된 기능과 예정된 경계를 확인한다.
- 프론트엔드는 `front/`, NestJS는 `back/`에서 각각 npm을 실행한다. 의존성을 바꾼 앱의 잠금 파일을 함께 갱신한다.
- AI가 앱 코드·설정·의존성을 생성하거나 수정하면 마지막 수정 후 해당 앱에서 `npm.cmd run check`를 실행한다. 공통 검사 절차 변경 시 두 앱에서 실행한다. 실패하거나 실행하지 못한 작업은 미완료로 보고하고, 완료 보고에는 앱별 실행 결과를 남긴다.
- 여러 영역을 바꾸는 작업은 [진행 중인 계획](docs/plans/active/README.md)에 목표와 수용 조건을 적고 [작업 절차](docs/workflows/development.md)를 따른다.
- 변경한 경로를 [검증 명령](docs/validation/commands.md)과 [평가 사례](docs/evals/cases.md)로 검사한다. [완료 기준](docs/validation/done.md)에 따라 결과와 미검증 범위를 기록한다.
- 원본 녹음, 개인별 분석 결과, 모델 API 키를 커밋하거나 서비스 워커 캐시에 넣지 않는다. 모델·저장 정책이 달라지면 [설계 결정](docs/decisions/README.md)을 갱신한다.
