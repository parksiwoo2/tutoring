# 검증 명령

저장소 루트에서 시작하는 Windows PowerShell 기준이다. 프론트 설정에 사용한 환경은 Node.js 24와 npm 11이다.

### AI 코드 변경 필수 검사

저장소 루트에서 변경한 앱의 명령을 실행한다. 두 앱 또는 공통 검사 절차를 바꿨다면 둘 다 실행한다.

```powershell
npm.cmd --prefix front run check
npm.cmd --prefix back run check
```

각 명령은 파일 쓰기 없이 ESLint와 Prettier를 차례로 검사한다. 새 체크아웃에서는 먼저 해당 앱에서 `npm.cmd ci`를 실행한다. GitHub Actions도 push와 PR마다 두 앱에서 같은 검사를 실행한다.

### 프론트엔드

```powershell
cd front
npm.cmd ci
npm.cmd run dev
```

터미널에 표시된 주소에서 홈 집계와 연습 탭을 확인한다. 실제 API 또는 명시적 mock 설정은 [실행 안내](../../README.md)를 따른다. 개발 서버는 기본적으로 서비스 워커를 등록하지 않는다. 서버를 종료하고 같은 디렉터리에서 배포본을 검사한다.

```powershell
npm.cmd run build
npm.cmd run preview
```

- 빌드는 TypeScript 검사 후 `dist/`에 HTML, JS, CSS, `manifest.webmanifest`, `sw.js`와 아이콘을 생성한다.
- 미리보기 주소를 온라인에서 열고 개발자 도구의 Application에서 서비스 워커 활성화와 매니페스트 아이콘 로딩을 확인한다.
- Network를 Offline으로 바꿔 일반 새로고침한다. 홈과 기기 저장 기록이 열리면 통과다. 반주를 다운로드한 곡은 오프라인에서 녹음한다. 검사 후 Online으로 복원한다.
- 휴대폰 설치 검사는 HTTPS 배포 주소에서 홈 화면에 추가한 뒤 독립 창으로 실행한다. 기종과 브라우저를 결과에 적는다.

### 백엔드 변경 시

별도 터미널에서 저장소 루트를 기준으로 실행한다.

```powershell
cd back
npm.cmd ci
npm.cmd run build
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
```

테스트 DB에 마이그레이션과 시드를 적용한 뒤 실행한다. 녹음 계약 테스트는 PostgreSQL, FFmpeg와 FFprobe를 사용한다.
