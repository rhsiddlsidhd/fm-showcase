# Merge 규칙

## 방식

- 작업 브랜치 PR은 merge commit으로 합친다. squash merge와 rebase merge는 쓰지 않는다.

## 이유

이 저장소는 AI가 작업한 과정을 이력으로 남기는 것이 목적이다. 작업 브랜치의 커밋이 기본 브랜치에도 그대로 남아야 한다.

- squash merge는 브랜치의 커밋을 하나로 합친다. 커밋 순서(테스트 커밋 → 구현 커밋)가 사라진다.
- rebase merge는 커밋을 새로 만들어 해시가 바뀐다. PR에서 본 커밋과 기본 브랜치의 커밋이 달라진다.
- merge commit은 원래 커밋과 해시를 그대로 두고, 브랜치가 갈라졌다 합쳐진 모양도 이력에 남긴다.

## 설정

GitHub 저장소 설정에서 merge commit만 허용한다. squash merge와 rebase merge는 끈다.

merge commit의 기본 제목은 `<PR 제목> (#<PR 번호>)`이고 본문은 비운다(`merge_commit_title=PR_TITLE`, `merge_commit_message=BLANK`).
