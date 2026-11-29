# Git 규칙

이 저장소의 Git 규칙이다. 전역 `~/.codex/docs/GIT.md`가 기본이고, 이 디렉토리의 문서가 같은 항목에서 우선한다. 여기에 없는 항목은 전역 규칙을 따른다.

이 README는 인덱스다. 규칙 본문은 아래 문서에 둔다.

## 문서

| 문서 | 읽는 조건 | 다루는 내용 |
| ---- | --------- | ----------- |
| [`branch.md`](./branch.md) | 브랜치를 만들 때. Issue 작업을 시작하거나 Issue를 닫을 때 | Issue 브랜치와 작업 브랜치 구조, Issue 닫는 방식과 이유 |
| [`commit.md`](./commit.md) | 커밋을 만들거나 커밋 메시지를 쓸 때. 테스트 선행 커밋을 남길 때 | Issue 닫기 키워드 금지, 테스트 선행 증거 |
| [`pullRequest.md`](./pullRequest.md) | PR 제목·본문을 작성하거나 PR을 만들 때 | PR 제목·본문의 언어, 내용 범위, 작성 방식 |
| [`merge.md`](./merge.md) | PR을 merge하거나 merge 방식을 설정할 때 | 작업 브랜치 PR의 merge 방식과 이유 |
| [`issue.md`](./issue.md) | Issue를 만들거나 고칠 때. Issue 사이 관계를 걸 때 | Issue 템플릿·라벨 선택 기준, 제목, 본문 범위, 관계 표현 방식 |
| [`hooks.md`](./hooks.md) | git 훅이나 CI가 판정하는 범위를 바꿀 때. 훅이 커밋이나 push를 거부한 이유를 판단할 때 | 훅 단계별 책임, pre-push가 품질을 맡는 이유, pre-push가 변경 관련 테스트만 돌리는 이유와 승격 기준·한계, CI의 한계, CI의 의존성 취약점 검사와 Dependabot 설정, 훅의 신뢰 범위, 작업 트리를 검사 대상과 맞추는 이유 |
