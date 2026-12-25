# 오프라인 연습 녹음
목표는 기기 저장 후 즉시 재생하고 연결 복구 시 한 번만 서버에 등록하는 것이다. 백엔드는 PostgreSQL 및 로컬 파일, 프론트는 계정별 IndexedDB를 사용한다.
수용 조건은 중복·충돌 업로드, 서울 날짜 집계, 과거 MR 버전 재생, 미평가 null과 오프라인 재실행이다.
API 계약은 [Notion](https://app.notion.com/p/44143ebfd31981f09e93e41de1a6620b)에 기록한다.

## 실행 결과

- Windows PostgreSQL 18에 마이그레이션 및 시드를 두 번 적용했다. 실제 HTTP·DB 테스트로 동일 ID, 충돌 409, 서울 자정 이전 녹음의 날짜 유지, MR 교체 후 버전 고정 재생, null과 0점, WebM/Opus·MP4/AAC Range 206을 확인했다.
- Linux Docker Compose의 nginx, NestJS, PostgreSQL과 프로덕션 서비스 워커를 연결했다. Edge 가상 마이크로 다운로드, 오프라인 재실행 및 녹음, 브라우저 완전 종료, 오프라인 MR 합성 재생, 연결 복구를 순서대로 실행했다. 새 기록 1건, 서버 집계 +1,917ms, score null을 확인했다.
- mock 모드에서 네트워크 API 요청 0회로 목표·음역대 수정, 악기 레슨 완료, 피아노 녹음과 기기 기록 조회를 검증했다.
- 두 앱의 품질 검사 및 빌드와 백엔드 단위·HTTP 테스트가 통과했다. 실제 iPhone·Android의 설치, 이어폰 지연, 통화·잠금, 저장 공간 부족 동작은 [실기기 절차](../../../README.md)에 남겼다.
