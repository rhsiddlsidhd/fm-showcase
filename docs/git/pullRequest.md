# Pull Request 규칙

## 언어

- 제목은 merge commit 제목이 되므로 커밋 메시지와 같은 규칙으로 영어로 쓴다([ADR 0021](../../adr/0021-git-merge-commit-title-from-english-pr-title.md)).
- 본문은 한국어로 쓴다. 섹션 제목은 템플릿의 영어 그대로 둔다.
- 명령어, 경로, 식별자는 번역하지 않고 그대로 쓴다.

## 내용 범위

PR 본문은 리뷰어가 merge를 판단하는 데 필요한 것만 쓴다.

- `Summary`: 왜 필요한 변경인지와 결과를 쓴다. 변경 파일 목록처럼 diff에서 보이는 내용은 쓰지 않는다.
- `Test plan`: 실제로 실행한 명령과 결과를 쓴다. 요구사항과 테스트의 대응도 쓴다([`test-policy.md`](../testing/test-policy.md#요구사항-출처)). 대응 표기는 [`requirements.md`의 ID 규칙](../spec/requirements.md#id)을 따른다.

## 작성 방식

- 섹션 구조는 `.github/pull_request_template.md`를 따른다.
- 본문에 Issue를 닫는 키워드를 쓰지 않는다. Issue는 [`branch.md`](./branch.md)의 Issue 브랜치로 닫는다.
