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

터미널에 표시된 주소에서 악기와 보컬 워밍업을 확인한다. 개발 서버는 기본적으로 서비스 워커를 등록하지 않는다. 서버를 종료하고 같은 디렉터리에서 배포본을 검사한다.

```powershell
npm.cmd run build
npm.cmd run preview
```

- 빌드는 TypeScript 검사 후 `dist/`에 HTML, JS, CSS, `manifest.webmanifest`, `sw.js`와 아이콘을 생성한다.
- 미리보기 주소를 온라인에서 열고 개발자 도구의 Application에서 서비스 워커 활성화와 매니페스트 아이콘 로딩을 확인한다.
- Network를 Offline으로 바꿔 일반 새로고침한다. 악기·보컬 안내가 모두 보이면 통과다. 검사 후 Online으로 복원한다.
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

기본 컨트롤러 단위 테스트와 HTTP 통합 테스트가 통과해야 한다. 분석 API를 추가할 때 정상 입력과 실패 입력을 동일한 명령으로 검증할 수 있게 한다.
