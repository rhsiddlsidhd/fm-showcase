# 시스템 경계

앱은 빌드한 정적 파일로 배포한다. 상시 실행되는 서버, 서버 쪽 영속 데이터, 사용자 인증이 없다. 서버 코드는 외부 API를 중계하는 Vercel Functions만 둔다.

## 외부 API

- 키가 필요 없고 CORS를 허용하는 외부 API는 브라우저에서 직접 호출한다.
- 키가 필요하거나 CORS를 막아 둔 외부 API는 Vercel Functions로 중계한다. 별도 서버를 배포하지 않는다([ADR 0001](../../adr/0001-external-api-vercel-functions.md)).
- 브라우저에서 직접 호출하는 외부 API의 주소는 [`vercel.json`](../../vercel.json)의 `Content-Security-Policy` `connect-src`에 더한다. 빠지면 배포 환경의 브라우저가 요청을 막는다. preview 서버도 같은 헤더를 붙여 E2E가 이 누락을 잡는다.
- 브라우저에서 외부 API를 부를 때는 `src/shared/api`의 요청 함수를 쓴다. 이 함수가 [실패 처리 기준](../spec/api-spec.md#실패-처리-기준)의 타임아웃과 재시도를 구현한다. 도메인마다 다시 구현하면 기준과 어긋나도 드러나지 않는다.

## Vercel Functions

- 함수 진입점은 루트의 `api/`에 둔다. Vercel은 이 경로의 파일마다 함수를 만든다.
- `api/`에는 진입점만 둔다. 구현과 그 테스트는 루트 `server/`에 두고 진입점이 다시 내보낸다. `api/`에 둔 파일은 테스트도 함수로 배포된다([Vercel Node.js 런타임](https://vercel.com/docs/functions/runtimes/node-js)).
- 함수는 외부 API를 중계만 한다. 데이터를 저장하거나 인증을 두지 않는다.
- 함수는 정해 둔 외부 API 주소만 호출한다. 요청받은 주소를 그대로 호출하면 누구나 우리 키로 아무 곳이나 부르는 열린 중계가 된다.
- 외부 API 실패는 호출부에 실패 응답으로 전달하고, 응답에 비밀값을 포함하지 않는다.
- 키는 Vercel 환경 변수에 둔다. 이름에 `VITE_` 접두사를 붙이지 않는다. 붙이면 Vite가 값을 빌드 산출물에 넣는다.
- 로컬에서는 Vite 개발 서버(`npm run dev`)가 [`vite/vercel-functions-dev.ts`](../../vite/vercel-functions-dev.ts) 플러그인으로 `/api/<이름>` 요청을 `api/<이름>.ts`에 넘긴다([ADR 0019](../../adr/0019-local-functions-vite-dev-middleware.md)). 함수는 Vercel과 같은 `export default { fetch }` 형태로 쓴다.
- 로컬 키는 `.env.local`에 둔다. 커밋 제외는 [`.gitignore`](../../.gitignore)가 정한다.

## 경계를 넘는 변경

아래 중 하나라도 생기는 변경은 경계를 넘는다.

- 외부 API 중계가 아닌 서버 코드
- 서버 쪽에 데이터를 저장하는 것
- 사용자 인증이나 권한
- 다른 시스템이 호출하는 API나 이벤트

경계를 넘는 변경은 구현 전에 사용자가 결정한다. 결정은 [ADR](../spec/adr.md)로 남기고, 이 문서를 그 결정에 맞게 고친다.

## 비밀값

- 브라우저에서 실행되는 코드에는 비밀값을 두지 않는다. 빌드 산출물은 누구나 내려받아 읽을 수 있다.
- 개발 자동화(`.githooks/`, `.github/scripts/`, `.github/workflows/`)의 비밀값은 GitHub Actions secrets에만 둔다. 개발 자동화는 앱의 경계 밖이다.
