# 0011. 성능 목표. Core Web Vitals good 기준

## Status

채택

## Context

성능 목표가 없어서 라우트가 느려져도 회귀로 판정할 수 없다. 이 프로젝트에는 실제 사용자 측정 수집이 없어 CI의 모바일 랩 측정으로 판정해야 하고, 랩은 사용자 입력이 없어 INP를 재지 못하므로 web.dev가 INP의 랩 대용으로 밝힌 TBT를 쓴다는 전제에 기댄다 ([Web Vitals](https://web.dev/articles/vitals), [Lighthouse TBT](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time)) (출처: Issue #199, 사용자 확인).

## Decision

- 모든 라우트는 모바일 랩 측정에서 LCP 2.5초 이하, CLS 0.1 이하, TBT 200ms 이하를 목표로 한다.

- 실제 사용자 측정이 없는 정적 SPA에서 라우트 성능 회귀를 판정할 기준을 정하는 문제를 해결해야 했다.
  Core Web Vitals good 기준을 택하고 더 엄격한 기준, 측정 후 결정은 택하지 않았다.
  공개 기준이라는 출처와 즉시 판정 가능을 얻기 위해서이며, 랩과 실제 사용자 경험의 차이와 INP의 간접 판정을 받아들인다.

## Consequences

| 선택지                        | 얻는 것                                | 잃는 것                                             |
| ----------------------------- | -------------------------------------- | --------------------------------------------------- |
| **Core Web Vitals good 기준** | 공개 기준이라는 출처<br>즉시 판정 가능 | 랩과 실제 사용자 경험의 차이<br>INP의 간접 판정     |
| 더 엄격한 기준                | 더 빠른 사이트 보장                    | 출처 없는 값<br>원본 이미지가 큰 챌린지의 상시 실패 |
| 측정 후 결정                  | 현재 값에 맞춘 목표                    | 측정·판정 작업의 대기                               |
