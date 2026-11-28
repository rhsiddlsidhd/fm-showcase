# 0009. git 훅. 변경 관련 테스트의 비교 기준은 origin/main merge-base

## Status

채택

## Context

[0008](0008-git-hooks-changed-tests-in-pre-push.md)의 변경 관련 테스트는 비교 기준을 하나 정해야 하는데, 작업 브랜치의 PR base는 Issue 브랜치이고 push 시점에는 PR이 아직 없을 수 있다. 이 결정은 push가 원격에 없는 커밋을 모두 보내므로 비교 기준은 원격이 이미 가진, CI가 검증한 `main`이어야 한다는 전제에 기댄다 (출처: PR #196, 사용자 확인).

## Decision

- 변경 관련 테스트의 비교 기준은 `refs/remotes/origin/main`과의 merge-base로 고정하고, 훅에는 기준을 계산하는 코드를 두지 않는다.

- push할 때 어떤 커밋 범위를 변경으로 볼지 정하는 문제를 해결해야 했다.
  `origin/main` merge-base를 택하고 push 범위, PR base, 로컬 `main`은 택하지 않았다.
  이전 push 결과와 무관한 같은 범위와 훅의 판정 코드 제거를 얻기 위해서이며, 중첩 브랜치의 추가 테스트 실행과 `origin/main` 부재 시 push 거부를 받아들인다.

## Consequences

| 선택지                       | 얻는 것                                                  | 잃는 것                                                           |
| ---------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| **`origin/main` merge-base** | 이전 push 결과와 무관한 같은 범위<br>훅의 판정 코드 제거 | 중첩 브랜치의 추가 테스트 실행<br>`origin/main` 부재 시 push 거부 |
| push 범위                    | 새로 나가는 커밋만 검사                                  | 첫 push·force push에서 범위 붕괴<br>`--no-verify` 커밋 누락       |
| PR base                      | 실제 merge 대상과 일치                                   | 네트워크·인증 의존<br>첫 push 때 PR 부재                          |
| 로컬 `main`                  | fetch 없이 계산                                          | 사용자마다 다른 기준<br>push 안 된 로컬 커밋 누락                 |
