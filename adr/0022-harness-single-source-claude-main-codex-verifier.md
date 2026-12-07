# 0022. 하네스. 오케스트레이터 원본 한 벌, Claude 주 실행과 Codex 교차 검증

## Status

채택

## Context

구현 오케스트레이터 skill이 Claude Code용 `.claude/skills/`와 Codex용 `.agents/skills/`에 두 벌로 있었고, 작업 단위의 테스트 층 기준이 이미 갈라졌다. Codex 쪽은 OMC 에이전트 본문을 `.codex/agents/*.toml`로 옮겨 유지했다. Codex를 쓰는 목적은 둘이다. Claude 사용량이 소진됐을 때 이어서 실행하는 것과, 구현과 다른 모델 계열이 검증하는 것이다. Claude Code는 `.claude/skills/`만, Codex는 `.agents/skills/`만 읽는다. Windows의 git 심볼릭 링크는 설정에 따라 일반 파일이 된다 (출처: Issue #274, Claude Code skills 문서, Codex skills 문서, 사용자 확인).

## Decision

- 절차의 원본은 `.claude/skills/implement-orchestrator/` 한 벌이다. `.agents/skills/implement-orchestrator/SKILL.md`는 원본을 읽으라는 안내문이다.
- 평소에는 Claude Code가 오케스트레이터이고, 종합 검증만 `codex exec`의 read-only sandbox로 Codex가 맡는다. Codex를 쓸 수 없으면 OMC verifier로 대체한다.
- Claude를 쓸 수 없으면 Codex가 오케스트레이터가 되어 같은 절차와 `_workspace/`로 이어 간다. 역할별 실행 수단과 모델은 `references/roles.md`에만 둔다.
- 하네스 변경 이력은 파일에 두지 않고 skill을 고치는 커밋 본문(`사유:`, `변경:`)에 쓴다.

- 두 벌이 갈라지는 문제와, 사용량 소진 대비·교차 검증을 함께 풀어야 했다.
  원본 한 벌과 안내문을 택하고 두 벌 유지, 심볼릭 링크, Codex 주 실행은 택하지 않았다.
  갈라짐의 구조적 제거와 도구 수준의 verifier 쓰기 차단을 얻기 위해서이며, 대체 모드에서 OMC 지침이 빠지는 것과 평소 검증이 Codex 설치·인증·사용량에 기대는 것을 받아들인다.

## Consequences

| 선택지                          | 얻는 것                                                 | 잃는 것                                       |
| ------------------------------- | ------------------------------------------------------- | --------------------------------------------- |
| **원본 한 벌 + 안내문**         | 갈라질 자리가 없음<br>평소 모드의 교차 검증과 쓰기 차단 | 대체 모드의 OMC 지침<br>대체 모드의 교차 검증 |
| 두 벌 유지                      | 도구별로 다듬은 문구                                    | 고칠 때마다 두 곳<br>이미 생긴 갈라짐         |
| 심볼릭 링크                     | 파일 하나                                               | Windows checkout에서 깨짐                     |
| Codex 주 실행, Claude 교차 검증 | Codex 사용량 중심 운영                                  | OMC 에이전트를 평소에 쓰지 못함               |
