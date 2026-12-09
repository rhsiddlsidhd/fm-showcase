# Pull Request 규칙

## 언어

- 본문은 한국어로 쓴다. 섹션 제목은 템플릿의 영어 그대로 둔다.
- 명령어, 경로, 식별자는 번역하지 않고 그대로 쓴다.

## 내용 범위

PR 본문은 리뷰어가 merge를 판단하는 데 필요한 것만 쓴다.

- `Summary`: 왜 필요한 변경인지와 결과를 쓴다. 변경 파일 목록처럼 diff에서 보이는 내용은 쓰지 않는다.
- `Test plan`: 이 변경을 검증하려고 직접 한 것과 그 결과를 쓴다. 예: 새 테스트의 RED·GREEN 확인, 범위를 좁힌 테스트 실행, 사람 확인. 요구사항과 테스트의 대응도 쓴다([`test-policy.md`](../testing/test-policy.md#요구사항-출처)). 대응 표기는 [`requirements.md`의 ID 규칙](../spec/requirements.md#id)을 따른다.
  - 훅과 CI가 판정하는 검사는 PR 본문을 채우려고 로컬에서 다시 돌리지 않는다. 그 결과는 pre-push 통과와 CI 결과로 쓰고, CI 결과는 CI가 끝난 뒤 통과한 검사 이름으로 채운다([`hooks.md`](./hooks.md#층별-책임)). 실행 링크는 쓰지 않는다. PR의 checks에 이미 보이고, 다시 실행하면 옛 실행을 가리킨다.
  - 자동화가 적합하지 않아 사람이 확인하는 항목([완료 기준](../testing/test-policy.md#완료-기준))은 체크하지 않은 항목으로 남기고 자동화하지 않는 근거를 쓴다. merge 전에 확인하고 결과를 그 항목에 채운다.

## 작성 방식

- 섹션 구조는 `.github/pull_request_template.md`를 따른다.
- 본문에 Issue를 닫는 키워드를 쓰지 않는다. Issue는 [`branch.md`](./branch.md)의 Issue 브랜치로 닫는다.
