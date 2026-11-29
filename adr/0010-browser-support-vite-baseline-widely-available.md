# 0010. 지원 브라우저. Vite 기본 타깃

## Status

채택

## Context

지원 브라우저가 정해져 있지 않아 빌드는 설정 없이 Vite 기본 타깃(`['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4']`)으로 나가는데, E2E는 Desktop Chrome에서만 돌아 나머지 브라우저의 동작을 확인하지 않는다. 이 결정은 Vite가 기본 타깃을 메이저 버전마다 고정한 날짜의 Baseline Widely Available로 정한다는 전제에 기댄다 ([Vite build.target](https://vite.dev/config/build-options)) (출처: Issue #198, 사용자 확인).

## Decision

- 지원 브라우저는 Vite 기본 타깃(Chrome·Edge 111+, Firefox 114+, Safari·iOS Safari 16.4+)으로 하고, E2E는 Chromium·Firefox·WebKit 엔진에서 돌린다.

- 빌드 타깃과 E2E 범위가 서로 다른 상황에서 보장할 브라우저 범위를 정하는 문제를 해결해야 했다.
  Vite 기본 타깃을 택하고 최신 2개 버전, Chromium 계열만은 택하지 않았다.
  빌드 설정 변경 없음과 iOS Safari까지의 회귀 확인을 얻기 위해서이며, E2E 실행 시간 증가와 Vite 메이저 업그레이드 시 지원 범위 변동을 받아들인다.

## Consequences

| 선택지             | 얻는 것                                           | 잃는 것                                                        |
| ------------------ | ------------------------------------------------- | -------------------------------------------------------------- |
| **Vite 기본 타깃** | 빌드 설정 변경 없음<br>iOS Safari까지의 회귀 확인 | E2E 실행 시간 증가<br>Vite 메이저 업그레이드 시 지원 범위 변동 |
| 최신 2개 버전      | 최신 문법의 자유로운 사용                         | 빌드 타깃 설정 추가<br>업데이트를 미룬 사용자의 화면 깨짐      |
| Chromium 계열만    | 추가 작업 없음                                    | Safari·iOS 회귀 미확인                                         |
