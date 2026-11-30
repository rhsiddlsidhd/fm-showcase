# 공통 품질 기준선

모든 라우트가 한 번의 빌드와 배포를 공유하므로, 품질 기준은 도메인마다 정하지 않고 여기서 공통으로 정한다. 챌린지 과제에 품질 기준이 없어도 이 기준이 적용된다. 도메인은 예외만 그 이유와 함께 설계안에 쓴다.

기준값은 이 문서와 링크한 문서에 두고, 그 값을 고른 이유와 버린 대안은 링크한 ADR에 둔다.

## 범주별 기준

| 범주 | 기준 | 예외 | 판정 |
| --- | --- | --- | --- |
| 성능 | 모바일 랩 측정에서 LCP 2.5초, CLS 0.1, TBT 200ms 이하([ADR 0011](../../adr/0011-performance-targets-core-web-vitals-good.md)) | 없음 | CI `performance` job (merge를 막지 않음), 리뷰 |
| 성능 (번들) | 각 라우트가 처음 받는 JS는 압축 365 KiB 이하([ADR 0012](../../adr/0012-performance-budget-initial-js-365kib.md)) | 없음 | CI (`npm run check:bundle`) |
| 확장성 | 디렉토리 구조는 FSD를 따른다([아키텍처](../architecture/README.md)) | 슬라이스 20개 초과 시 그룹화는 미결정([아키텍처](../architecture/README.md#미결정)) | 설정 (`steiger.config.js`) |
| 보안 | 브라우저 코드에 비밀값을 두지 않고, 서버 코드는 외부 API 중계만 둔다([시스템 경계](../architecture/boundary.md)) | 없음 | 리뷰 |
| 보안 (응답 헤더) | 모든 라우트의 응답이 콘텐츠 출처 제한, 프레임 삽입 금지, MIME 추측 금지, 리퍼러 정책을 선언한다([`vercel.json`](../../vercel.json)) | 인라인 스타일은 허용한다 | 검증 코드 (E2E, preview 서버) |
| 보안 (의존성) | high 이상의 알려진 취약점이 없다([훅 규칙](../git/hooks.md#의존성-취약점)) | 없음 | CI |
| 신뢰성 | 외부 API 실패는 [실패 처리 기준](api-spec.md#실패-처리-기준)을 따른다 | 도메인 API 명세에 이유와 함께 쓴 경우 | 검증 코드 (`src/shared/api` 테스트) |
| 접근성 | [접근성 규칙](../ui/accessibility.md)을 따른다 | 챌린지 라우트는 명암비 기준을 적용하지 않는다 | 설정 (`eslint.config.js`의 jsx-a11y), 검증 코드 (E2E의 WCAG 2.1 A·AA 자동 검사), 리뷰 |
| 유지보수성 | 타입·린트·포맷·FSD 검사와 전체 테스트를 통과한다([훅 규칙](../git/hooks.md)) | 없음 | CI, 검증 코드 |
| 호환성 | Chrome·Edge 111+, Firefox 114+, Safari·iOS Safari 16.4+([ADR 0010](../../adr/0010-browser-support-vite-baseline-widely-available.md)). 화면 폭은 [반응형 규칙](../ui/responsive.md)을 따른다 | 챌린지 과제가 정한 반응형 기준 | 검증 코드 (E2E, Chromium·Firefox·WebKit) |
| 관측 가능성 | 해당 없음. 프로덕션 오류를 수집하지 않는다([ADR 0013](../../adr/0013-observability-no-production-error-collection.md)) | 없음 | 없음 |

## 판정이 리뷰에 머문 항목

아래 항목은 기준은 있지만 기계가 판정하지 않는다. 리뷰가 확인하고, 판정 수단이 생기면 위 표의 판정 칸을 고친다.

- 성능 목표(LCP, CLS, TBT)는 CI `performance` job이 PR마다 측정하고 목표 대비 결과를 남기지만, merge를 막는 필수 검사는 아니다. 공유 러너의 랩 측정은 실행마다 흔들려서, 결과를 보고 리뷰가 판단한다. 측정 중 외부 API(Open-Meteo)는 E2E fixture를 응답하는 대역이 받는다(`.github/scripts/open-meteo-stub`). 실제 API의 응답 여부에 따라 데이터가 그려지기 전 화면이 LCP로 잡히는 거짓 결과를 막기 위해서다. 빌드 결과는 배포(Vercel)와 같은 HTTP/2와 brotli 압축으로 응답하는 서버가 낸다(`.github/scripts/deploy-like-server`). 측정은 연결 수와 전송 크기로 시간을 계산하므로, 전송 조건이 배포와 다르면 배포보다 느린 값이 나오기 때문이다.
- 접근성 규칙 중 자동 검사가 잡지 못하는 것(포커스 이동, 실제 화면 낭독기 알림)은 리뷰와 개별 E2E가 확인한다. 자동 검사는 각 라우트의 첫 화면만 본다.
- 호환성 E2E는 Playwright가 설치하는 최신 엔진의 데스크톱 기기 설정에서 돈다. 최소 지원 버전(Chrome·Edge 111, Firefox 114, Safari 16.4)과 iOS Safari 동작은 확인하지 않는다.
