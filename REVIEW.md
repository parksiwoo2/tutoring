# REVIEW.md

이 저장소의 PR을 리뷰할 때 지킬 규칙이에요. PR Review Lite의 Codex 리뷰는 기본 브랜치의 이 파일을 읽고, 규칙을 쓴 지적에 `[R-01]`처럼 ID를 붙여요.
Review rules for this repository. PR Review Lite's Codex review reads this file from the default branch and tags findings with rule IDs such as `[R-01]`.

## 규칙 / Rules

- **R-01** · `back/src/recordings/recordings.service.ts` · 동일 사용자·키의 재시도는 같은 ID를 반환하고 내용 충돌은 409로 처리한다. 동시 요청과 서울 날짜 경계는 `back/test/recordings.e2e-spec.ts`로 검사한다.
- **R-02** · `front/src/device.ts`, `front/src/sync.ts` · 현재 사용자 저장소에 원본과 메타데이터를 먼저 저장한다. 재시작 후 복원과 업로드 중복은 `front/scripts/offline.mjs`로 확인한다.
- **R-03** · `front/src/Recorder.tsx` · 권한 거부, 녹음 취소, 잠금과 화면 이탈 시 획득한 마이크 트랙을 해제한다. Android Chrome 및 iPhone Safari에서 입력 표시를 확인한다.

## 검사 / Checks

- 각 앱에서 `npm run check`와 `npm run build`를 실행한다.
- 테스트용 DB에 마이그레이션·시드 후 back에서 `npm test -- --runInBand`, `npm run test:e2e -- --runInBand`를 실행한다.
- 배포 PWA와 시험 사용자를 준비하고 front에서 `node scripts/offline.mjs`로 복원·재생·재전송을 확인한다.

## 위험 경로 / Risky paths

- 최근 PR에 MEDIUM 이상 경로 없음 / None

## 있었던 일 / History

| PR | 상태 / State | 위험 / Risk | 바뀐 곳 / Files | 의도 / Intent | 물을 것 / Question |
| --- | --- | --- | --- | --- | --- |

## 근거 / Source

PR 0건 / 0 PRs · GitHub MCP · parksiwoo2/tutoring · 기존 PR 0건
