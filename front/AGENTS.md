# 프론트엔드 작업 지침

`front/`와 그 하위 경로에 적용한다. npm 명령은 `front/`에서 실행한다.

- React 화면은 `src/`, PWA 매니페스트와 서비스 워커 설정은 `vite.config.ts`, 설치 아이콘은 `public/`에서 다룬다. 개발 서버는 `npm.cmd run dev`로 시작한다.
- 의존성을 변경하면 이 앱의 `package-lock.json`을 함께 갱신한다.
- 코드·설정·의존성의 마지막 수정 후 `npm.cmd run check`와 `npm.cmd run build`를 실행한다. 변경한 화면에서 기대 동작을 확인하고, 필수 검사 실패·미실행은 미완료로 보고한다.
- PWA를 변경하면 빌드 후 `npm.cmd run preview`에서 매니페스트와 오프라인 재방문을 확인한다. [PWA 검증 절차](../docs/validation/commands.md#프론트엔드)
- 녹음이나 캐시를 다룰 때는 [데이터 취급 기준](../docs/decisions/README.md)을 적용한다. 마이크 권한 거부·취소·화면 이탈을 검증할 때는 [평가 사례](../docs/evals/cases.md)를 참고한다.
