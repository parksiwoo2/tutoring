# 프로젝트 구조

| 위치 | 역할 |
| --- | --- |
| `front/src/App.tsx` | 현재 사용자 확인, 홈·연습·피드백·레슨·기록 탐색과 서버 집계 스냅샷 |
| `front/src/Recorder.tsx`, `Player.tsx` | 마이크 단독 캡처, MR 재생 시점 측정, 원본과 MR 동기 재생 |
| `front/src/device.ts`, `sync.ts` | 사용자별 IndexedDB, 버전별 MR, 기기 저장 후 업로드 및 재시도 |
| `back/src/library.controller.ts`, `recordings.controller.ts` | 서울 날짜 집계·설정, 카탈로그, 업로드 멱등성, 개인 오디오 Range 응답 |
| `back/db/`, `back/media/` | PostgreSQL 마이그레이션·시드와 버전별 클릭 트랙 |
| `compose.yaml` | PostgreSQL, Nest API, nginx 배포용 PWA |

기기 녹음 시도 하나에 clientRecordingId 하나를 부여한다. 기기 저장 완료 후 피드백 화면을 열고 서버 등록을 별도로 시도한다. 평가가 없는 기록도 재생과 연습 집계에 사용한다. [실행·검증 안내](../../README.md) · [API 명세](https://app.notion.com/p/44143ebfd31981f09e93e41de1a6620b)
