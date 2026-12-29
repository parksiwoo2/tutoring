# Cue 음악 연습실

한국어 보컬·악기 연습 PWA다. 곡 선택 → 반주 녹음 → 다시 듣기 → 기기 저장 → 피드백으로 이어진다. 첫 곡은 직접 생성한 120 BPM, 8초 클릭 트랙이다. [API 계약 · Notion](https://app.notion.com/p/44143ebfd31981f09e93e41de1a6620b)

## 한 번에 실행

Docker Desktop의 Linux 엔진을 시작하고 저장소 루트에서 실행한다.

~~~powershell
docker compose up -d --build
docker compose logs api
~~~

브라우저에서 [연습실](http://localhost:8080)을 연다. PostgreSQL이 준비되면 API가 마이그레이션과 시드를 적용하고 nginx가 PWA와 `/api`를 같은 origin으로 제공한다. 데이터는 `cue-db`와 `cue-audio` 볼륨에 보관한다. `docker compose down`으로 중지한다.

## 각 앱 개발

Node.js 24, npm, PostgreSQL, PATH에서 실행 가능한 FFprobe가 필요하다. 서버 통합 테스트는 FFmpeg도 사용한다. 아래는 Windows PowerShell 기준이다.

~~~powershell
docker compose up -d db
cd back
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run migrate
npm.cmd run seed
npm.cmd run start:dev
~~~

다른 터미널에서 실행한다.

~~~powershell
cd front
npm.cmd ci
npm.cmd run dev
~~~

Vite의 `/api` 프록시는 로컬 3000번 포트로 연결한다. 다른 배포 주소는 빌드 전에 `front/.env.local`의 `VITE_API_BASE_URL`로 지정한다. 서로 다른 origin을 사용할 때는 `back/.env`의 `CORS_ORIGINS`를 쉼표 구분 허용 목록으로 설정한다. `FFPROBE_PATH`, `AUDIO_DIR`, `MR_DIR`도 설정할 수 있다.

백엔드 없이 개발하려면 `front/.env.local`에 `VITE_MOCK_MODE=true`를 넣고 Vite를 다시 시작한다. 모의 사용자는 독립된 IndexedDB를 사용한다. 마이크, 기기 저장, MR 다운로드, 플레이어는 실제 모듈을 사용한다. 일반 빌드에서는 mock이 기본적으로 꺼져 있다.

## 모바일 HTTPS 시험

1. PC와 휴대폰을 같은 Wi-Fi에 연결하고 위 Compose 스택을 실행한다. PC의 LAN IP를 확인한다. 아래 예시의 `192.168.1.20`을 실제 주소로 바꾼다.
2. 개발 PC에 mkcert와 Caddy가 있다면 테스트 인증서를 **저장소 밖의 작업 폴더**에 만든다. 해당 폴더에서 아래 명령을 실행한다.

~~~powershell
mkcert -install
mkcert -cert-file cue.pem -key-file cue-key.pem 192.168.1.20
mkcert -CAROOT
~~~

3. 같은 폴더에 다음 `Caddyfile`을 저장하고 `caddy run --config Caddyfile`을 실행한다. PC 방화벽에서 개인 네트워크의 TCP 8443 접근을 허용한다.

~~~caddyfile
https://192.168.1.20:8443 {
    tls cue.pem cue-key.pem
    reverse_proxy 127.0.0.1:8080
}
~~~

4. 휴대폰에 mkcert CA 폴더의 **공개 인증서 `rootCA.pem`만** 설치해 신뢰한다. iPhone에서는 프로파일 설치 후 설정의 인증서 신뢰 설정에서 해당 루트를 신뢰한다. Android에서는 기기 보안 설정에서 테스트 CA를 설치한다. 개발용 사용자 한 명을 공유하는 환경이므로 신뢰하는 시험 기기에서 사용한다.
5. Chrome 또는 Safari에서 `https://192.168.1.20:8443`을 열고 마이크를 허용한다. Android에서는 앱 설치 버튼이나 브라우저 메뉴를, iPhone에서는 공유 → 홈 화면에 추가를 사용한다. 설치 모드에서는 안내가 숨겨진다. [마이크 보안 컨텍스트](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [iPhone 설치 안내](https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios)

## 검증

각 앱에서 `npm.cmd run check`를 실행한다. 백엔드에서는 테스트용 PostgreSQL DB와 별도 AUDIO_DIR을 설정하고 마이그레이션·시드 후 `npm.cmd test -- --runInBand`, `npm.cmd run test:e2e -- --runInBand`를 실행한다. 테스트는 실제 파일·SQL 트랜잭션·HTTP 응답을 사용한다.

프론트 배포본은 `front/`에서 `npm.cmd run build`, `npm.cmd run preview`로 실행한다. 별도 터미널에서 같은 폴더로 이동해 아래 테스트를 실행한다. 테스트는 가상 마이크로 **현재 시험 사용자에 녹음 한 건**을 등록한다. 실제 데이터와 분리한 개발 사용자로 실행한다.

~~~powershell
$env:PWA_URL='http://127.0.0.1:4173'
node scripts/offline.mjs
~~~

기본 브라우저는 설치된 Edge다. Chrome은 `BROWSER_CHANNEL=chrome`으로 선택한다. 브라우저가 설치된 주소를 계속 사용해야 같은 서비스 워커와 IndexedDB를 재사용한다. 첫 온라인 접속 후 곡에서 오프라인용 다운로드를 눌러야 오프라인 반주를 재생할 수 있다.

**실기기 확인 항목** — Android Chrome과 iPhone Safari 각각에서 탭·홈 화면 설치 앱으로 녹음한다. 마이크 거부 후 재허용, 이어폰·Bluetooth 실제 지연, 전화·잠금 시 확보한 구간, 저장 공간 부족 시 파일 내려받기, 안전 영역 및 설치 후 오프라인 재실행을 확인한다.

## 데이터와 다음 연동 지점

- 서버의 현재 사용자 결정은 `back/src/users/users.service.ts`의 `UsersService.id()`에 있다. 로컬 개발에서는 DEV_USER_ID를 주입하며 NODE_ENV=production에서는 개발 사용자를 거부한다. 실서비스 배포 전 여기에 세션 또는 토큰 인증을 연결한다. 프론트의 X-Expected-User는 계정 변경 감지용이다.
- 녹음 원본은 앱 환경·사용자별 IndexedDB에 먼저 저장한다. 서버 시도별 유일 키와 내용 지문으로 재전송을 처리한다. 개발 서버의 파일 어댑터는 `back/src/recordings/audio-store.ts`의 AudioStore이며 미디어·DB를 함께 백업한다. 서버 시작 시 커밋되지 않은 원본을 정리하고, 동일 키 재전송 시 누락된 파일을 복구한다.
- 마이크 원본은 마이크 채널만 포함한다. 이어폰을 권장한다. 녹음 중 반주 시작 시각을 오디오 출력 시계와 녹음 시작 시계의 차로 기록한다. 이 값은 Bluetooth 기기 자체의 하드웨어 지연 보정값이 아니다.
- MR을 추가할 때 사용 권한이 있는 파일을 MR_DIR 아래 **새 파일명**으로 두고, 한 DB 트랜잭션에서 tracks에 새 버전을 추가하고 songs.current_version을 교체한다. 이전 버전 파일은 과거 녹음 재생에 사용한다.
- 평가는 독립된 evaluations 행이다. 향후 평가기는 녹음 소유자·모드·원본·MR 버전·offset을 읽고 status를 전이한다. 완료 시 score와 feedback을 한 트랜잭션에서 함께 기록한다. 현재 버전은 AI 호출이나 작업 큐를 실행하지 않는다.
